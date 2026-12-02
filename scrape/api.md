# API và dữ liệu

Nguồn: `src/js/pp-api.js`, `db.js`, `sync.js`, `identity.js`, `supabase-client.js`, `store.js`. Chưa bắt traffic mạng thật (chưa đăng nhập), nên danh sách dưới là suy từ mã, chưa đối chiếu phản hồi thật.

## Backend
- Supabase (project URL nằm trong `supabase-client.js`). Dùng `supabase-js@2` từ jsDelivr.
- **Khóa trong mã đã bị che** trong bản lưu: `<REDACTED_SUPABASE_ANON_KEY>` và `<REDACTED_REVENUECAT_KEY>` (`js/supabase-client.js`, `js/constants.js`). Đó là khóa công khai nhúng trong client, nhưng tớ không lưu khóa. Cậu tự lấy từ dashboard của mình khi dựng bản clone.
- REST gọi qua `ppRest(path)` → `{SUPABASE_URL}/rest/v1/<path>`, header `apikey`, `Authorization: Bearer <anon>`, `x-app-user-id`, `Prefer: return=representation`. Tên mô tả mã là "port của iOS StudioAPI / CommunityAPI".
- Cảnh báo bảo mật (cho chủ app): danh tính phía server dựa vào header `x-app-user-id` do client tự gửi cùng khóa anon. Cậu nên kiểm tra RLS trên Supabase để không ai giả mạo được user khác.

## Bảng/endpoint nhận ra
| Nhóm | Tên | Nguồn |
|---|---|---|
| Studio | `studios` (lọc `code=eq.`, header `x-studio-code`), `studio_suggestions`, `studio_members`, RPC `search_studios` (p_search, p_lat, p_lng, p_radius_km) | pp-api.js |
| Tài khoản (qua `sb.from`) | `ud_app_identity`, `ud_preferences`, `ud_subscriptions`; `ud_test_tiles` chỉ được đọc khi nhập test tile (test-tile-import.js:196) | identity.js, prefs.js, store.js |
| Community (bảng, qua `ppRest`) | `community_posts`, `community_likes`, `community_saves`, `community_comments`, `community_follows`, `community_profiles` | pp-api.js |
| Community (RPC) | `get_community_feed`, `get_user_profile`, `get_user_posts`, `get_saved_posts` | pp-api.js |
| Studio (bảng) | `studios`, `studio_members`, `studio_suggestions`, `piece_check_ins`, `shelves` | pp-api.js |
| Studio (RPC) | `search_studios`, `get_studio_glazes`, `get_studio_clays`, `get_my_check_in_statuses` | pp-api.js |
| Đồng bộ dữ liệu người dùng | `ud_` + tên store cục bộ (16 store: projects, collections, glazes, studios, clays, stage_entries, test_tiles, photos, defect_observations, glaze_applications, collection_items, glaze_recipe_components, glaze_component_materials, material_costs, persisted_glaze_combos, stage_configurations), upsert theo `id`, xóa mềm bằng `deleted_at` | sync.js dòng 76/104/145, db.js STORES |
| Thanh toán | RevenueCat Web Billing (`store.js`), hiện nút nếu có khóa | store.js |
| Phân tích | PostHog qua proxy `/ingest` trên cùng domain (`array.js`, `surveys.js`) | index.html |

## Lưu cục bộ
`localStorage`: `pp_prefs`, `pp_identity`, `pp_data_owner`, `pp_sidebar_collapsed`, `pp_hidden_combo_ids`, `pp_hidden_check_ins`, `pp_test_tile_*`, banner đã ẩn. **Đã đính chính:** trên web, tài khoản đã đăng nhập luôn ghi dữ liệu lên Supabase (`App.cloud()` = `Auth.isLoggedIn()`, `app.js:6`), kể cả Free. Đã xác nhận bằng runtime: tài khoản Free gửi `POST/PATCH ud_*` thật. Dòng chữ "Free accounts keep data in this browser only" trên `#login` mâu thuẫn với mã (chữ cũ, chưa cập nhật). Chỉ app iOS/Android mới giữ đồng bộ là tính năng Pro.

## Mô hình dữ liệu suy ra (từ `constants.js`)
- Piece/Project: tên, clay body, hình thức tạo hình (Wheel Thrown, Handbuilt, Slip Cast, Coiled, Pinched, Slab Built, Other), studio, cone, loại nung (Oxidation, Reduction, Soda, Raku, Pit, Wood, Other), loại lò (Electric, Gas + các loại trên), ảnh, kích thước, cân nặng, giai đoạn.
- Giai đoạn mặc định (8): Draft, Project, Bisque Kiln, Glazing, Firing Kiln, Complete, Sold, Archived.
- Collection: nhóm các piece.
- Glaze: cone, finish, an toàn thực phẩm, ảnh, cách tráng (Dip, Pour, Brush, Spray, Top Coat, Bottom Coat), vị trí (Inside, Outside, Rim, Foot, All Over, Top Half, Bottom Half), số lớp/lần phủ, tổ hợp lớp (combo) đặt tên.
- Glaze recipe + vật liệu (8 nhóm, có danh sách mặc định; đơn vị g, kg, lb, oz, wt%).
- Clay (loại: Stoneware, Porcelain, Earthenware, Terracotta, Raku, Mid-Fire, Other), chi phí đất, lò nung (Kilns), test tiles.
- Giới hạn Free: tối đa 2 lớp glaze (`FREE_GLAZE_LAYER_LIMIT`).
- Endpoint schema `/rest/v1/` trả 401 với khóa anon ("Only the service_role API key"): không đọc được schema trực tiếp, và không nên dùng khóa service_role.
- Cột thật của từng bảng `ud_*` đã lấy bằng cách đọc 1 hàng của chính tài khoản thử (xem mục dưới). Bảng không có hàng thì chưa biết cột.
- Tên `community_menu` trước đây ghi nhầm là bảng: thực ra là chuỗi nguồn gọi `openCreatePost('community_menu')` (community.js:499). Đã sửa.

## Cột thật của bảng ud_* (đọc từ hàng thật, kiểu theo giá trị; `null` = giá trị rỗng nên chưa rõ kiểu)
Mọi bảng đều có `id`, `user_id`, `created_at`, `updated_at`, `deleted_at` (trừ `ud_app_identity` không có id).

| Bảng | Cột |
|---|---|
| ud_app_identity | user_id, app_user_id, joined_studios (mảng), primary_studio_index (số), community_opted_in (bool), community_display_name, updated_at |
| ud_projects | name, form, clay_body, forming_method, location, weight_pounds, weight_ounces, weight_kg, weight_unit, dim_length, dim_width, dim_height, dim_unit, customer_tag, order_number, notes, studio_name, cone_temp, display_photo_id, final_color, sale_price, is_shared_with_me, is_shared_only |
| ud_glazes | name, brand, code, firing_range, cone_temp, is_food_safe (bool), notes, tags, tags_raw, display_image_path, display_thumbnail_path, display_photo_project_id, featured_result_photo_ids, featured_result_photo_ids_raw |
| ud_studios (là kiln) | name, default_cone_temp, bisque_cone_temp, firing_cone_temp, firing_type, default_kiln_type, is_selected (bool), joined_studio_id |
| ud_clays | name, brand, clay_type, cone_temp, firing_range, color_wet, color_fired, shrinkage, is_food_safe, notes, image_path, thumbnail_path, last_used_at |
| ud_stage_entries | project_id, collection_id, stage, date, location, notes, firing_cone, kiln_type |
| ud_test_tiles | name, layers (mảng), clay_body, cone_temp, atmosphere, rating, is_favorite, notes, tested_at |
| ud_photos | project_id, collection_id, glaze_application_id, stage_entry_id, glaze_result_id, test_tile_id, category, captured_at, notes, crop_offset_x, crop_offset_y, crop_scale, image_path, thumbnail_path |
| ud_glaze_applications | project_id, collection_id, collection_item_id, glaze_id, sequence (số), glaze_location, method, dip_time_seconds, coats, notes, result |

Bảng sau lấy từ hàng thật (tạo thử rồi xóa) hoặc từ hàm dựng bản ghi trong `src/js/records.js`/`views/*.js` (chính là đối tượng được upsert):

| Bảng | Cột | Nguồn |
|---|---|---|
| ud_glaze_component_materials | name, category, is_default, is_enabled, sort_order | request thật |
| ud_material_costs | material_name, cost_per_unit (số), unit (lb/kg), category (mặc định Clay) | hàng thật |
| ud_collections | name, form, clay_body, forming_method, quantity, location, notes, studio_name, cone_temp, weight_pounds/ounces/kg, weight_unit, all_weights_same, dim_length/width/height, dim_unit, all_dimensions_same, is_shared_with_me, is_shared_only, display_photo_item_index | records.js (Pro, chưa chạy thật) |
| ud_collection_items | collection_id, item_index, notes, stage, weight_pounds/ounces/kg, dim_length/width/height, clay_body, forming_method, form, cone_temp, sale_price, image_path, thumbnail_path | records.js |
| ud_glaze_recipe_components | glaze_id, material_name, amount, unit (mặc định g), sequence | records.js |
| ud_persisted_glaze_combos | glaze_names_raw, clay_body, cone_temp, method, dip_time_seconds, notes, is_imported, hero_image_path, hero_thumbnail_path, custom_name | glazes.js:402-412 |
| ud_stage_configurations | base_name, display_name, icon, color_category, sort_order, is_visible, stage_type, is_built_in | library-views.js:335 (Pro) |
| community_profiles (không phải `ud_`) | id, app_user_id, display_name, studio_name, bio, device_token, profile_photo_url, notif_likes, notif_comments, notif_studio_posts, notif_followers, notif_replies, created_at, updated_at | hàng thật [R] |
| community feed (RPC `get_community_feed`) | post_id, app_user_id, caption, project_name, form, clay_body, forming_method, cone_temp, studio_name, firing_type, photo_urls[], glaze_info[{name,brand,coats,notes,method,result,location,sequence,dipTimeSeconds}], created_at, author_display_name, author_profile_photo_url, comment_count, like_count, is_saved, is_liked, post_type, visibility, final_color | phản hồi thật [R] |
| ud_defect_observations | chưa biết: web không có mã ghi bảng này (chỉ được tải về) | db.js |

`ud_subscriptions`: 0 hàng (Free). Các cột nhóm "records.js" là từ mã, chưa đối chiếu hàng thật.

## Đồng bộ: lệnh thật đã quan sát
Hook `fetch` khi mở lại web, ghi hình dạng (không ghi giá trị). Mỗi store có 2 kiểu GET trên `/rest/v1/ud_<store>`:
- Kéo thay đổi: `select`, `user_id`, `updated_at` (lọc theo mốc `updated_at`).
- Kéo toàn bộ: `select`, `user_id`, `deleted_at`, `order`.
Tất cả trả 200 với mảng JSON.

### Thao tác ghi đã bắt (hook `fetch`, ghi hình dạng, không ghi giá trị)
| Hành động | Request | Kết quả |
|---|---|---|
| Thêm component / thêm clay cost | `POST /rest/v1/ud_<store>?on_conflict=<cột>`; header `apikey`, `authorization`, `content-profile`, `content-type`, `prefer`, `x-client-info`; thân = 1 đối tượng bản ghi đầy đủ + `user_id` | 201, thân rỗng |
| Xóa (xóa mềm) | `PATCH /rest/v1/ud_<store>?<bộ lọc>`; thân `{deleted_at: <ISO>}` | 204 |
| Sau khi ghi | GET lại `select&user_id&deleted_at&order` | 200 |
Ghi chú: mỗi lệnh xuất hiện 2 lần trong nhật ký vì tớ gắn hook `fetch` hai lần trên cùng tab; đó là một request, không phải app gọi đôi. Xóa chỉ là xóa mềm: hàng vẫn nằm trên server với `deleted_at`. Hai hàng thử ("ZZ Test Material", "ZZ Test Clay") hiện ở trạng thái đã xóa mềm. Trang Community khi chưa tham gia (xem `ui-walkthrough.md`) không gọi API nào.

## Sửa lại
- `ud_preferences`: mã (`prefs.js`) gọi bảng này nhưng server trả "Could not find the table 'public.ud_preferences' in the schema cache". Web rơi về lưu cục bộ (`pp_prefs`). Tức là cài đặt không đồng bộ qua bảng này trên bản live.

## Cột trả về của các RPC (đo 2026-12-02, chỉ tên cột)
Đo bằng cách gọi đọc từ tài khoản thử. Chi tiết và ghi chú ở [trace-chi-tiet.md](trace-chi-tiet.md) mục 15.
- `rpc/get_community_feed` và `rpc/get_user_posts` (22 cột): post_id, app_user_id, caption, project_name, form, clay_body, forming_method, cone_temp, studio_name, firing_type, photo_urls, glaze_info, created_at, author_display_name, author_profile_photo_url, comment_count, like_count, is_saved, is_liked, post_type, visibility, final_color.
- `rpc/get_user_profile` (11 cột): app_user_id, display_name, studio_name, bio, profile_photo_url, created_at, post_count, follower_count, following_count, is_following, is_own_profile.
- `rpc/search_studios` (10 cột): id, name, code, address, city, state, country, latitude, longitude, distance_km.
- `rpc/get_my_check_in_statuses`: trả mảng rỗng với tài khoản thử, chưa biết cột.

## Cột của RPC studio (đo lại, chỉ tên cột)
- `get_studio_glazes(p_studio_id)` trả 9 cột: id, name, brand, code, firing_range, cone_temp, is_food_safe, tags, notes.
- `get_studio_clays(p_studio_id)` trả 11 cột: id, name, brand, clay_type, firing_range, cone_temp, color_wet, color_fired, shrinkage, is_food_safe, notes.
- Gọi được với id studio mà tài khoản thử chưa tham gia, không lỗi. Xem trace-chi-tiet.md mục 15.
