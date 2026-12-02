# Bản đồ tính năng và luồng dữ liệu

Chú giải bằng chứng:
- **[R]** REA xác nhận: đã thấy chạy thật trên trang live (request/response bắt bằng hook `fetch`, DOM, màn hình).
- **[S]** từ mã nguồn đã lưu (khớp bản live) nhưng chưa chạy thật: endpoint và payload đọc từ mã, phản hồi chưa thấy.
- **[I]** suy luận.

Hình dạng dữ liệu bên dưới chỉ ghi tên trường và kiểu, không ghi giá trị của ai.

## A. Lớp dữ liệu chung (mọi tính năng quản lý piece/men/đất đều dùng)
Mọi bản ghi người dùng nằm ở bảng `ud_<store>`: 16 bảng dữ liệu (cột ở `api.md`) cùng `ud_app_identity`, `ud_subscriptions` (và `ud_preferences`, không tồn tại trên server). Header chung của supabase-js: `apikey`, `authorization`, `x-client-info`, `accept-profile` (GET) / `content-profile` + `content-type` + `prefer` (ghi) [R].

| Thao tác | Request | Payload | Trả về | Bằng chứng |
|---|---|---|---|---|
| Đọc danh sách | `GET /rest/v1/ud_<store>?select=*&user_id=eq.<uid>&deleted_at=is.null&order=…` | (không) | mảng bản ghi | [R] (tên tham số) |
| Kéo thay đổi khi sync | `GET /rest/v1/ud_<store>?select=…&user_id=eq.<uid>&updated_at=gt.<mốc>` | (không) | mảng | [R] |
| Tạo/sửa | `POST /rest/v1/ud_<store>?on_conflict=id` (`Prefer` có merge-duplicates) | 1 đối tượng bản ghi đầy đủ + `user_id` (id uuid do client sinh, `created_at`, `updated_at`, `deleted_at:null`) | 201, thân rỗng | [R] (glaze component, clay cost) |
| Xóa | `PATCH /rest/v1/ud_<store>?id=eq.<id>` | `{deleted_at: <ISO>}` | 204 | [R] |
| Đẩy lô khi sync | `upsert(rows, {onConflict:'id'})` | mảng bản ghi | – | [S] |
| Danh tính | `ud_app_identity` select/`upsert({user_id,…}, onConflict:user_id)` | `joined_studios, primary_studio_index, community_opted_in, community_display_name, app_user_id` | 1 hàng | [R] đọc; [S] ghi |
| Cài đặt | `ud_preferences` | `{prefs}` | **lỗi: bảng không tồn tại** | [R] (server báo) |
| Ảnh | Storage bucket `user-photos`, đường dẫn `<uid>/<kind>_<id>_full|thumb.jpg`, `upload(..., {upsert:true, contentType:'image/jpeg'})` | blob JPEG | `{imagePath, thumbnailPath}` | [S] |
Ảnh cục bộ (chưa đăng nhập) chỉ ở IndexedDB; web đã đăng nhập luôn dùng cloud [S].

## B. Tính năng theo màn hình
Cột "Dữ liệu" tham chiếu hàng thao tác ở mục A khi chỉ dùng lớp chung.

| # | Tính năng (giao diện) | Endpoint | Payload / dữ liệu | Bằng chứng |
|---|---|---|---|---|
| 1 | Đăng nhập Apple / Google | `sb.auth.signInWithOAuth({provider, options:{redirectTo: origin+'/my/'}})` | provider | [S] (không bấm) |
| 2 | Đăng nhập / đăng ký email | `signInWithPassword({email,password})`, `signUp({email,password,options:{emailRedirectTo}})` | email, mật khẩu | [S] |
| 3 | Đăng xuất | `sb.auth.signOut()` sau `Sync.sync()` | – | [S] |
| 4 | Phiên đăng nhập | `sb.auth.getSession()` + `onAuthStateChange` | – | [S]; phiên hoạt động [R] |
| 5 | Danh sách piece, tìm kiếm, lọc theo giai đoạn (`All, In Progress, Shared, Draft, … Archived`) | lớp chung `ud_projects`, `ud_stage_entries`, `ud_photos`, `ud_glaze_applications` | lọc ở client | [R] giao diện; [S] logic |
| 6 | Tạo/sửa piece (`#new-project`) | POST `ud_projects` | cột xem `api.md` (name, form, clay_body, forming_method, location, weight_*, dim_*, studio_name, cone_temp, …) | [R] đã tạo thử; [S] |
| 7 | Chi tiết piece, ảnh (Take Photo / Photo Library, tối đa 3 Free) | `ud_photos` + Storage | `project_id, category, captured_at, image_path, thumbnail_path, crop_*` | [R]+[S] |
| 8 | Giai đoạn kế (Next Step) | POST `ud_stage_entries` | `project_id, stage, date, location, notes, firing_cone, kiln_type` | [R] mở sheet; [S] ghi |
| 9 | Thêm lớp men cho piece (Add Glaze Layer) | POST `ud_glaze_applications` | `project_id, glaze_id, sequence, glaze_location, method, dip_time_seconds, coats, notes, result` | [R] đã chạy; [S] |
| 10 | Combinations (tự nhóm từ ≥2 lớp men, đặt tên) | tính ở client; đặt tên → POST `ud_persisted_glaze_combos` | `glaze_names_raw, custom_name, clay_body, cone_temp, method, dip_time_seconds, notes, is_imported, hero_*` | [R] tự sinh; [S] ghi tên |
| 11 | Thư viện glaze, tạo/sửa/xóa, yêu thích | `ud_glazes` | `name, brand, code, firing_range, cone_temp, is_food_safe, notes, tags, display_*` | [R]+[S] |
| 12 | Công thức glaze (Add Ingredient, Clear All) | `ud_glaze_recipe_components` | `glaze_id, material_name, amount, unit, sequence` | [S] (chưa chạy) |
| 13 | Glaze Components (bật/tắt, thêm Custom, xóa) | `ud_glaze_component_materials` | `name, category, is_default, is_enabled, sort_order` | [R] POST 201 + PATCH 204 |
| 14 | Clay library | `ud_clays` | `name, brand, clay_type, cone_temp, firing_range, color_wet, color_fired, shrinkage, is_food_safe, notes, image_path…` | [R]+[S] |
| 15 | Clay Costs | `ud_material_costs` | `material_name, cost_per_unit, unit, category` | [R] POST 201 |
| 16 | Kilns (Free: 1) | `ud_studios` (bảng dùng cho kiln) | `name, default_cone_temp, bisque_cone_temp, firing_cone_temp, firing_type, default_kiln_type, is_selected` | [R]+[S] |
| 17 | Test tiles (ảnh, layers, lọc, import) | `ud_test_tiles` + `ud_photos`(`test_tile_id`); import kiểm tra trùng `select id … in(<≤100 id>)` | `name, layers[], clay_body, cone_temp, atmosphere, rating, is_favorite, notes, tested_at` | [R] đã tạo; [S] import |
| 18 | Collection (khóa Pro), items | `ud_collections`, `ud_collection_items` | cột xem `api.md` | [S] (paywall chặn) |
| 19 | Combine pieces thành collection (khóa Pro) | `ud_collections` + `ud_collection_items` | – | [S] |
| 20 | Giai đoạn tùy chỉnh (khóa Pro) | `ud_stage_configurations` | `base_name, display_name, icon, color_category, sort_order, is_visible, stage_type, is_built_in` | [S] (paywall chặn: [R]) |
| 21 | Paywall / trạng thái Pro | `GET ud_subscriptions?select=status,expires_at,product_id,platform&user_id=eq.` ; RevenueCat `getOfferings()` rồi `purchase` | gói monthly/lifetime | [S]; `ud_subscriptions` 0 hàng [R] |
| 22 | Settings: Account, Stats, Cloud Sync (nút Sync → `Sync.sync()` rồi toast "Sync complete"), Defaults, Materials, Workflow, About | lớp chung | – | [R] giao diện; [S] |
| 23 | Tìm studio theo tên/vị trí | `POST /rest/v1/rpc/search_studios` | `{p_radius_km, p_search?, p_lat?, p_lng?}` | [R] 200 (đã gọi); body [S] |
| 24 | Tra studio bằng mã | `GET studios?code=eq.<code>&select=id,name,code` + header `x-studio-code` | – | [S] |
| 25 | Gợi ý studio mới | `POST studio_suggestions` | `{name, app_user_id, device_token}` | [S] |
| 26 | Tham gia / rời / đổi tên hiển thị studio | `POST studio_members` `{studio_id, app_user_id, display_name, device_token}`; `DELETE studio_members?app_user_id=eq.&studio_id=eq.`; `PATCH studio_members?… {display_name}` | – | [S] (không tham gia) |
| 27 | Studio: thư viện glaze/clay, kệ, check-in piece | `rpc/get_studio_glazes {p_studio_id}`, `rpc/get_studio_clays`, `GET shelves?studio_id=eq.&select=id,name,label`, `POST piece_check_ins {studio_id,app_user_id,project_name,firing_type,checked_in_at,shelf_id?}`, `rpc/get_my_check_in_statuses {}` | – | [S] |
| 28 | Community: feed (tab Global / Following / Explore / Studio / Saved), lọc, tìm | `POST rpc/get_community_feed` `{p_limit,p_offset,p_clay_body?,p_cone_temp?,p_forming_method?,p_firing_type?,p_studio_name?,p_glaze_names?,p_search?,p_final_color?,p_post_type?,p_post_id?}` | trả mảng: `post_id, app_user_id, caption, project_name, form, clay_body, forming_method, cone_temp, studio_name, firing_type, photo_urls[], glaze_info[{name,brand,coats,notes,method,result,location,sequence,dipTimeSeconds}], created_at, author_display_name, author_profile_photo_url, comment_count, like_count, is_saved, is_liked, post_type, visibility, final_color` | [R] 200 + hình dạng trả về |
| 29 | Saved posts | `POST rpc/get_saved_posts {p_limit,p_offset}` | mảng cùng dạng feed | [R] 200 (rỗng) |
| 30 | Tham gia Community / hồ sơ (nút Join luôn gọi `upsertProfile(name)`, ẩn danh thì `name=''`) | `POST community_profiles?on_conflict=app_user_id` (`Prefer: return=representation,resolution=merge-duplicates`) `{app_user_id, display_name, studio_name, bio?, profile_photo_url?}`; rồi `ud_app_identity.upsert({community_opted_in:true})` | – | [R] cờ `community_opted_in` true và đọc lại được 1 hàng `community_profiles` của tài khoản thử (display_name rỗng); cột: `id, app_user_id, display_name, studio_name, bio, device_token, profile_photo_url, notif_likes, notif_comments, notif_studio_posts, notif_followers, notif_replies, created_at, updated_at`; request POST chưa bắt trực tiếp |
| 31 | Chi tiết bài | `fetchPost`: `GET community_posts?id=eq.<id>&select=app_user_id` → `rpc/get_user_posts` của tác giả (50 bài) → nếu không thấy thì `rpc/get_community_feed {p_post_id}`; bình luận `GET community_comments?post_id=eq.&select=*&order=created_at.asc` | – | [R] màn hình; [S] chuỗi gọi (`pp-api.js:402`) |
| 32 | Hồ sơ người khác | `rpc/get_user_profile {p_app_user_id}`, `rpc/get_user_posts {p_app_user_id,p_limit,p_offset}`; đếm follow `GET community_follows?following_id=eq.&select=follower_id` | hiện Posts/Followers/Following | [R] màn hình; [S] gọi (GET follows 200 chỉ thấy ở `#community-follows`) |
| 33 | Follow / Unfollow | `POST community_follows` (`Prefer: return=minimal,resolution=merge-duplicates`) `{follower_id, following_id}`; `DELETE community_follows?follower_id=eq.&following_id=eq.` | – | [S] (không bấm) |
| 34 | Hoạt động (chuông) | `GET community_posts?app_user_id=eq.&select=id,project_name`, `community_likes?post_id=in.(…)&app_user_id=neq.&order=created_at.desc&limit=30`, `community_comments`, `community_follows` | – | [R] gọi `community_follows`, `community_posts`, `community_comments` (200, rỗng); [S] phần likes |
| 35 | Đăng bài dự án | upload `community-photos/<uid>/<postId>/<i>.jpg` rồi `POST community_posts` `{id,app_user_id,caption,project_name,form,clay_body,forming_method,cone_temp,studio_name,firing_type,photo_urls,glaze_info,post_type:'project',visibility,final_color}` | – | [R] form mở, ràng buộc (ảnh, 1 lớp men, clay, màu cuối); [S] request. Không đăng |
| 36 | Đăng bài chữ | `POST community_posts` `{…, post_type:'text', photo_urls:[], glaze_info:[]}` | – | [R] form; [S] request |
| 37 | Thích / bỏ thích | `POST community_likes {post_id,app_user_id}`; `DELETE …?post_id=eq.&app_user_id=eq.` | – | [S] (không bấm) |
| 38 | Lưu / bỏ lưu | `POST community_saves {post_id,app_user_id}`; `DELETE …` | – | [S] |
| 39 | Bình luận / trả lời / xóa | `POST community_comments {post_id,app_user_id,body,parent_comment_id?}`; `DELETE community_comments?id=eq.` | – | [S] (không bình luận) |
| 40 | Xóa bài (kèm 10 ảnh) | `DELETE community_posts?id=eq.`; Storage delete | – | [S] |
| 41 | Manage Account (xóa dữ liệu Community của mình) | `DELETE` lần lượt comments, saves, likes, follows (2 chiều), posts, profiles theo `app_user_id` | – | [S] |
| 42 | Helpful Tips, banner tải app, thu gọn sidebar, theme | `localStorage`/tĩnh; sự kiện PostHog `web_helpful_tips_viewed`, `web_app_banner_*` | – | [R] banner/sidebar; [S] |
| 43 | Analytics | PostHog `/ingest` | `Track.event(name, props)` | [R] `posthog.config.api_host`; [S] tên sự kiện |

Danh tính phía server của mọi bảng `community_*`/`studio_*` là header `x-app-user-id: <Identity.appUserId>` do client gửi cùng khóa anon [S]. Bảng `ud_*` lọc `user_id` bằng JWT của Supabase Auth ở phía client [S]; chưa kiểm tra RLS thực tế.

## C. Phân loại độ chắc chắn
- **REA xác nhận (request/response hoặc hành vi thấy thật):** CRUD `ud_*` (POST 201, PATCH 204, GET 200) với glaze component và clay cost; đọc 16 bảng khi sync; `rpc/get_community_feed` và `rpc/get_saved_posts` (200, kèm hình dạng trả về của feed); `community_follows/posts/comments` GET; `rpc/search_studios` 200; `ud_preferences` lỗi bảng không tồn tại; `/rest/v1/` từ chối khóa anon; mở và đóng các sheet Add Clay Cost, Add Component, Create a Post, New Post; quy trình tham gia Community (cờ `community_opted_in` true); đăng nhập có sẵn; paywall chặn `#new-collection`, `#edit-stages`.
- **Từ mã, chưa chạy thật [S]:** mọi tương tác ghi của Community (đăng, thích, lưu, bình luận, follow, xóa), toàn bộ luồng studio ngoài tìm kiếm, upload Storage, OAuth/email auth, RevenueCat, import test tile, collection/stage config (Pro).
- **Suy đoán [I]:** tên và kiểu cột của bảng chưa có hàng (`ud_defect_observations`); schema trả về của `get_user_profile`, `get_user_posts`, `search_studios`; chính sách RLS; hành vi tính năng Pro sau khi mở khóa; giá thật Monthly/Lifetime.
