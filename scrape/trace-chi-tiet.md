# Truy vết cơ chế hoạt động (trace) theo tính năng

Ngày: 2026-12-02. Phạm vi: mã nguồn đã lưu ở `src/js/` (đã diff khớp bản live) cộng với đo trực tiếp trên trang đang chạy bằng tài khoản Free của cậu.

## Cách đọc
- **[S]** đọc từ mã nguồn, ghi `file:dòng`.
- **[R]** đo trên trang live (IndexedDB, localStorage, cookie, service worker) hoặc đã bắt request thật ở các file trước (`api.md`).
- **[I]** suy luận từ mã, chưa chạy thử.
- Mỗi tính năng có bốn phần: Trigger, Luồng xử lý, Mạng và lưu trữ, Trường hợp biên.
- Cuối tài liệu: những gì nằm phía server mà client không thấy.

Đã đọc kỹ từng dòng: `app.js`, `auth.js`, `db.js`, `sync.js`, `router.js`, `data.js`, `records.js`, `images.js`, `store.js`, `identity.js`, `prefs.js`, `track.js`, `paywall.js`, `constants.js`, `pp-api.js`, `login.js`, `piece-form.js` (phần lưu), `projects.js`, `stage-sheets.js` (Next Step), `test-tiles.js` (lưu và xóa), `library-sheets.js` (clay, kiln, glaze), `settings.js` (cuối file), `studio.js` (tham gia studio), `community.js` (like, lưu, đăng bài, tải lên, xóa tài khoản). Các file còn lại chỉ tra bằng tìm kiếm chuỗi, xem mục "Chưa truy vết".

---

## 0. Khởi động ứng dụng (`App.init`, `app.js:10-73`)

**Trigger.** Sự kiện `DOMContentLoaded` (`app.js:173`).

**Luồng xử lý [S].**
1. `TestTileImport.cutoff()` ghi mốc nhập test tile một lần (`app.js:12`).
2. `Layout.init()`, `Track.init()`, `DB.open()` (mở IndexedDB `pottery_pal` v3), `Auth.init()` (lấy session từ supabase-js).
3. Đăng ký `Auth.onChange`: có session thì `claimLocalData` rồi song song `checkPremium`, `Identity.init`, `Prefs.init`; mất session thì `premium=false`, `Store.reset()`, nạp lại `Identity` và `Prefs`; cuối cùng `Router.resolve()` (`app.js:18-29`).
4. Đăng ký 23 route bằng `Router.register` (`app.js:31-53`).
5. Nếu đã đăng nhập: `claimLocalData` và ba lần khởi tạo như trên, rồi `Track.identify()`. Chưa đăng nhập: chỉ `Identity.init` và `Prefs.init` (`app.js:55-59`).
6. `Router.init()`, `Sync.initOfflineHandling()`, đã đăng nhập thì `await Sync.sync()` (`app.js:61-65`).
7. Khi tab hiện lại (`visibilitychange` thành `visible`) và đã đăng nhập: `checkPremium()` và `Sync.sync()` (`app.js:67-72`).

**Mạng và lưu trữ.** Đo thực tế [R] trên máy cậu, không có service worker (`sw=0`). IndexedDB `pottery_pal` v3 có 17 object store (16 bảng dữ liệu cộng `local_blobs`). Các khóa localStorage và cookie nằm ở mục 3.

**Trường hợp biên.** `claimLocalData` xóa sạch dữ liệu cục bộ nếu `pp_data_owner` khác `userId` hiện tại, để hai tài khoản không lẫn nhau (`app.js:88-94`). Mất session giữa chừng: `onChange` gọi `Store.reset()` nhưng không xóa IndexedDB, chỉ lần đăng nhập tài khoản khác mới xóa. [S]

---

## 1. Đăng nhập, đăng ký, đăng xuất

**Trigger.** Ở `#login` (`login.js`) và khối đăng nhập trong `#settings` (`settings.js:182-224`): nút Apple (`btn-apple`), Google (`btn-google`), nút "Sign In/Sign Up" email, phím Enter ở ô mật khẩu, nút "Don't have an account? Sign up" (đổi chế độ). Đăng xuất: nút `btn-sign-out` trong Settings (`settings.js:165`).

**Luồng xử lý [S].**
- Email: kiểm tra client chỉ là "cả hai ô không rỗng", nếu thiếu hiện "Please enter email and password." (`login.js:66-69`). Sau đó `Auth.signInWithEmail` gọi `sb.auth.signInWithPassword`, hoặc `Auth.signUpWithEmail` gọi `sb.auth.signUp` với `emailRedirectTo = origin + '/my/'` (`auth.js:58-72`). Đăng ký xong chỉ hiện toast "Check your email to confirm your account." (`login.js:73`).
- OAuth: `signInWithOAuth({provider:'apple'|'google', redirectTo: origin + '/my/'})` (`auth.js:42-56`). Trình duyệt rời trang, quay lại `/my/` với session.
- Khi session đổi, `Auth.onChange` chạy chuỗi ở mục 0. Router tự chuyển `#login` sang `#community` (`router.js:19-22`).
- Đăng xuất (`App.signOut`, `app.js:77-83`): `await Sync.sync()`, `Auth.signOut()`, `clearLocalAccountData()` (xóa IndexedDB, 5 khóa localStorage, URL blob), `Track.reset()`, chuyển `#login`.

**Mạng và lưu trữ.** Request tới Supabase Auth do thư viện `supabase-js` gọi. Phiên được thư viện lưu trong localStorage khóa `sb-<project>-auth-token` (3179 byte, [R]). Giá trị token không đưa vào tài liệu này.

**Trường hợp biên.**
- Lỗi đăng nhập hiển thị nguyên `e.message` của Supabase vào `#login-error` (`login.js:77-79`, `87-91`). Chuỗi thật do server quyết định, client không viết.
- Không có nút quên mật khẩu, không có kiểm tra định dạng email hay độ dài mật khẩu ở client [S].
- Đăng xuất: `Sync.sync()` nuốt mọi lỗi (`sync.js:52-54`) nên đăng xuất vẫn xóa dữ liệu cục bộ kể cả khi đẩy lên thất bại. Dữ liệu chỉ còn nếu mọi lần `saveData` trước đó đã ghi cloud thành công. [I]
- Chữ "Free accounts keep data in this browser only" ở `login.js:37` lỗi thời: `App.cloud()` bằng `Auth.isLoggedIn()` (`app.js:6-8`).

---

## 2. Router và cổng truy cập (`router.js`)

**Trigger.** `hashchange` và `Router.resolve()` gọi tay (`router.js:63-66`).

**Luồng xử lý [S] (`router.js:13-61`).**
1. Lấy `location.hash` (mặc định `#community`), tách tham số sau dấu `/` đầu tiên.
2. Đã đăng nhập mà vào `#login` thì về `#community`.
3. Chưa đăng nhập và route không bắt đầu bằng `#community` và không thuộc `#login`, `#studio`, `#studio-updates` thì về `#login`.
4. Route lạ thì về `#community` (đã đăng nhập) hoặc `#login`.
5. `ProGates.redirectFor(route)` chạy trước khi hiển thị: `#new-project` quá 20, `#new-collection`, `#edit-stages` bị chặn thì chuyển hướng (`paywall.js:133-139`).
6. Ẩn mọi `.view`, `Layout.show()`, gọi `cleanup()` của view cũ, `scrollTo(0,0)`, `await viewFn.render(param)`, `Track.page(route)`, bật `active` cho menu.

**Trường hợp biên.** Không có `try/catch` quanh `await viewFn.render` (`router.js:49`). View nào ném lỗi khi tải (ví dụ `App.getData` lỗi mạng) thì lỗi thành "unhandled promise rejection" và màn hình dừng ở spinner đã vẽ sẵn, tùy view. [I]

---

## 3. Lớp dữ liệu, lưu trữ cục bộ và đồng bộ

### 3.1 Đọc, ghi, xóa (`app.js:124-162`)
- **Đọc** `App.getData(table)`: đã đăng nhập thì chỉ gọi Supabase `select *` với `user_id = <uid>`, `deleted_at is null`, sắp theo `created_at` giảm dần. **Không đọc IndexedDB** khi đã đăng nhập; IndexedDB chỉ là bản sao cho push/pull (`app.js:125-136`).
- **Ghi** `App.saveData(table, record)`: đặt `updated_at` bằng giờ máy, `DB.put` (IndexedDB) **trước**, rồi nếu đăng nhập thì `upsert` lên `ud_<table>` với `onConflict: 'id'` và gắn `user_id` (`app.js:138-149`). Lỗi cloud thì ném ra, nhưng bản ghi đã nằm trong IndexedDB; `Sync.push` sẽ đẩy lại ở lần đồng bộ sau vì `updated_at` lớn hơn mốc. [I]
- **Xóa** `App.deleteData`: xóa mềm. IndexedDB đặt `deleted_at`; cloud `PATCH {deleted_at}` theo `id` và `user_id` (`app.js:151-162`, `db.js:71-78`). Không có xóa cứng ở client.
- Request thật đã bắt [R]: xem `api.md` mục "Request ghi đã bắt".

### 3.2 Đồng bộ (`sync.js`)
**Trigger.** Mở app, tab hiện lại, sự kiện `online`, nút "Sync Now" (`settings.js:166-174`), sau khi mua Pro (`paywall.js:92`).

**Luồng [S] (`sync.js:29-61`).** Bỏ qua nếu không cloud, offline hoặc không có `userId`. Đang đồng bộ thì đặt cờ `pendingSync` và chạy lại sau. Lần đầu (`pottery_pal_initial_sync_done` chưa là `true`): `initialUpload` đẩy toàn bộ hàng cục bộ. Sau đó `push` (hàng có `updated_at > mốc`, mỗi bảng một upsert), `pull` (`select * where user_id and updated_at > mốc`, 16 bảng theo thứ tự cha trước con), `Images.uploadLocalOnly()`, rồi lưu mốc `pottery_pal_last_synced_at`.

**Giải quyết xung đột.** Hàng kéo về: có `deleted_at` thì xóa mềm cục bộ; chưa có cục bộ thì thêm; có rồi thì chỉ ghi đè nếu `updated_at` của server lớn hơn (so chuỗi ISO) (`sync.js:116-133`). Tức "bản sửa mới nhất thắng", dựa trên **đồng hồ của máy client** (`app.js:139`). [I] Lệch giờ máy có thể làm bản cũ thắng.

**Riêng test tile.** Chỉ gửi các cột trong `Records.TEST_TILE_COLUMNS` và không gửi `deleted_at` để upsert không "sống lại" tile đã xóa (`sync.js:85-92`, `records.js:94`). Kéo toàn bộ một lần, bỏ qua mốc, tới khi thành công (`sync.js:97-113`).

**Trường hợp biên.**
- Lỗi push/pull chỉ `console.error`, không báo người dùng (`sync.js:79`, `109-112`). Nút "Sync Now" luôn báo "Sync complete" vì `sync()` không ném lỗi (`settings.js:170`). [S]
- Lỗi một bảng thì `continue`, các bảng khác vẫn chạy.
- **Đã thử thật [R]: đồng bộ thất bại vẫn tiến mốc.** Tớ tạo một hàng thử trong IndexedDB (`material_costs`), cho mọi request Supabase lỗi, rồi chạy `Sync.sync()`. Hàm chạy hơn 80 giây (82 lần gọi lỗi, do thư viện tự thử lại), không ném lỗi, và **vẫn đặt `pottery_pal_last_synced_at` sang giờ mới**. Hàng thử có `updated_at` cũ hơn mốc mới nên lần đồng bộ sau sẽ **không đẩy nó nữa**. Nguyên nhân từ mã: `push` chỉ `console.error` khi upsert lỗi (`sync.js:79`) và `sync()` gán mốc sau `pull` bất kể kết quả (`sync.js:51`). Khi đăng nhập thì `saveData` đã ghi cloud trực tiếp nên đường chính vẫn an toàn; rủi ro nằm ở dữ liệu chỉ ghi cục bộ (cloud lỗi lúc `saveData`). Tớ đã xóa hàng thử và trả mốc về giá trị cũ; không có dữ liệu nào lên server.

### 3.3 Danh sách khóa lưu trữ trình duyệt
Danh sách [S] khớp với đo [R] trên trang live (không có cookie nào ngoài PostHog).

| Nơi | Khóa | Ghi gì | Nguồn |
|---|---|---|---|
| localStorage | `sb-<project>-auth-token` | session Supabase (do thư viện) | [R] |
| localStorage | `pp_prefs` | cài đặt (clay mặc định, method mặc định, giao diện, ẩn trợ giúp) | `prefs.js:3-32` |
| localStorage | `pp_identity` | `app_user_id`, studio đã tham gia, cờ tham gia Community, tên hiển thị | `identity.js:4-24` |
| localStorage | `pp_data_owner` | uid chủ dữ liệu cục bộ | `app.js:87` |
| localStorage | `pottery_pal_last_synced_at`, `pottery_pal_initial_sync_done`, `pottery_pal_test_tiles_backfilled` | trạng thái đồng bộ | `sync.js:3-5` |
| localStorage | `pp_sidebar_collapsed` | thu gọn menu | `layout.js:3` |
| localStorage | `pp_community_last_seen_activity` | mốc xem hoạt động | `pp-api.js:127-130` |
| localStorage | `pp_app_banner_dismissed` | đã đóng banner tải app | `community.js:732` |
| localStorage | `pp_hidden_combo_ids`, `pp_dismissed_studio_glaze_banner`, `pp_dismissed_studio_clay_banner`, `pp_hidden_check_ins` | ẩn mục, đóng banner | `glazes.js:7-8`, `library-views.js:15`, `studio.js:401` |
| localStorage | `pp_test_tile_view`, `pp_test_tile_layout`, `pp_test_tile_collapsed_clays`, `pp_test_tiles_import_banner_visits`, `pp_test_tiles_import_banner_dismissed`, `pp_test_tile_import_cutoff`, `pp_test_tile_imported_source_ids` | giao diện và nhập test tile | `test-tiles.js:7-15`, `test-tile-import.js:5-6` |
| localStorage | `notif_likes`, `notif_comments`, `notif_replies`, `notif_studio_posts`, `notif_followers` | bật tắt thông báo (ghi ở `Manage Account`) | `community.js:1990-2026` |
| localStorage | `pp_free_month_posts:<uid>` | đếm bài ảnh đã đăng và cờ `earned` cho ưu đãi "1 tháng Pro cho 3 bài ảnh" (ngưỡng `THRESHOLD: 3`); web chỉ đếm, tháng Pro cấp ở app (chú thích mã) | `community.js:2065-2075` |
| localStorage + sessionStorage + cookie | `ph_<key>_posthog*` | PostHog | [R] |
| IndexedDB `pottery_pal` v3 | 16 bảng dữ liệu + `local_blobs` | bản sao dữ liệu; blob ảnh khi chưa có cloud | `db.js:3-30` |

Đo [R] số hàng IndexedDB của tài khoản thử: `clays=2, glaze_applications=2, glaze_component_materials=1, glazes=3, material_costs=1, photos=1, projects=2, stage_entries=3, studios=2, test_tiles=1`; các bảng còn lại 0.

---

## 4. Ảnh (`images.js`)

**Trigger.** Chọn ảnh ở form piece, Next Step, test tile, clay, glaze, ảnh chi tiết piece (`Images.pick`, `images.js:61-70`), kéo thả vào vùng ảnh (`piece-form.js:154-162`).

**Luồng [S].** `fromFile`: kiểm `file.type` bắt đầu bằng `image/`, nếu không ném "Choose an image file (JPEG, PNG or HEIC)." (`images.js:35`); vẽ lên canvas, xuất JPEG tối đa 2400px chất lượng 0,85, và thumbnail theo `thumbMax` (200 hoặc 300px) chất lượng 0,7 (`images.js:34-45`). `Images.save`: nếu `App.cloud()` thì upload `thumb` rồi `full` lên bucket `user-photos` tại `<uid>/<tên>.jpg` với `upsert: true`, trả về đường dẫn; nếu không, lưu blob vào IndexedDB `local_blobs` (`images.js:78-101`). Tên file: `<id>_full.jpg`, `<id>_thumb.jpg`, `item_<id>_display.jpg`, `clay_<id>_display.jpg`, `glaze_<id>_display.jpg`.

**Hiển thị.** `Images.tag` dựng `<img>` với URL công khai `…/storage/v1/object/public/user-photos/<path>` (`images.js:7-10`, `131-134`). Ảnh chỉ nằm trong IndexedDB được điền sau bằng `hydrate` qua `URL.createObjectURL`.

**Trường hợp biên.** Upload lỗi thì ném `"Photo upload failed: …"` và form hiện toast (`images.js:91`, `piece-form.js:521`). Bucket `user-photos` được đọc qua URL **công khai** nên bất kỳ ai có đường dẫn đều xem được ảnh, bất kể đăng nhập. [S] Chưa kiểm tra bucket cho phép liệt kê hay không.

---

## 5. Tạo và sửa Piece, Collection (`piece-form.js`)

**Trigger.** Nút `+ Add` ở `#projects` → menu "New Piece" / "New Collection" (`projects.js:266-270`), hoặc mở thẳng `#new-project`, `#new-collection`, `#edit-project/<id>`, `#edit-collection/<id>`. Lưu: nút `pf-save`.

**Luồng [S].**
1. `render(id)`: hiện spinner, tải song song clay, kiln, glaze, stage (`piece-form.js:14-17`). Sửa thì `App.getData(...).find(id)`. Giai đoạn mặc định là `Project` hoặc giai đoạn hiển thị đầu tiên. Bản mới áp "Default Clay" và "Default Method" từ `Prefs` (`piece-form.js:51-58`).
2. Nút Save bị vô hiệu khi tên rỗng hoặc đang lưu (`piece-form.js:121-124`). Tên tối đa 120 ký tự (`maxlength`).
3. Chọn clay có ghi `last_used_at` và `saveData('clays')` (`piece-form.js:244-255`). Nếu clay và kiln khác cone thì hiện alert "Cone Mismatch" chỉ có nút "Continue Anyway" (`257-265`).
4. Đổi đơn vị cân nặng lb↔kg có quy đổi: `oz = lb*16+oz`, `kg = round(oz*0.0283495*10)/10`; chiều ngược `oz = kg*35.274` (`piece-form.js:312-322`).
5. Collection: số lượng tối thiểu 1; đổi số lượng thì đồng bộ mảng `items` (`piece-form.js:66-69`, `205-206`).
6. `save()` (`piece-form.js:508-524`): chặn bấm đôi, đổi nhãn nút thành "Saving…". Piece mới ghi tuần tự: `projects`, `stage_entries`, ảnh bìa (`Images.save` rồi `photos`), từng `glaze_applications` (`piece-form.js:590-602`). Collection mới ghi `collections`, từng `collection_items` (kèm ảnh item), `stage_entries`, ảnh bìa, glaze (`604-638`). Sửa thì gộp `{...existing, ...baseFields, ...extra}` rồi `saveData` một bảng (`554-558`).
7. Thành công: toast "Piece created"/"Collection created"/"Saved", chuyển tới `#project/<id>` hoặc `#collection/<id>`.

**Mạng.** Mỗi `saveData` là một `POST /rest/v1/ud_<bảng>?on_conflict=id` (xem `api.md`), ghi **tuần tự, không có giao dịch**. Ảnh: `POST /storage/v1/object/user-photos/<uid>/<file>`.

**Trường hợp biên.**
- Lỗi giữa chừng: toast "Could not save: …" (5 giây), nút Save bật lại (`piece-form.js:519-523`). Các bản ghi đã ghi trước đó **vẫn còn** (không rollback). Ví dụ piece đã tạo nhưng chưa có ảnh bìa. [S]
- Giới hạn Free 20 piece và collection kiểm ở router và menu `+`, không kiểm trong `save()` (`paywall.js:119-124`). Chỉ là chặn giao diện; server có chặn không thì chưa biết.
- Tạo kiln ngay trong form ("Create a Kiln", `piece-form.js:229-236`) **không** qua cổng "1 kiln" (xem mục 9).

---

## 6. Danh sách Pieces (`projects.js`)

**Trigger.** Mở `#projects`; gõ ô tìm kiếm `pj-q`; bấm chip giai đoạn; nút bộ lọc `pj-filter`; nút "Next" trên thẻ; menu "⋯" ở thẻ.

**Luồng [S].**
- `render`: spinner, rồi `Data.glazeContext()` (tải song song 11 bảng, **nuốt lỗi từng bảng thành mảng rỗng**, `data.js:3-9`, `76-77`) và `Library.stages()`.
- Lọc phía client, không gọi mạng: `matchesChip` (All = bỏ Archived; In Progress = không thuộc Draft, Complete, Sold, Archived; Shared; hoặc đúng một giai đoạn), `matchesSearch` (so chuỗi không phân biệt hoa thường trên tên, clay, form, vị trí, studio, cone, ghi chú, glaze, các giai đoạn), `matchesFilters` (clay, form, cone, method, studio, tất cả glaze đã chọn) (`projects.js:50-103`). Sắp theo `created_at` giảm dần (`projects.js:47`).
- Menu "⋯": "Start Tracking" / "Shared Only" (sửa cờ `is_shared_only`), "Add Glaze" (chỉ khi giai đoạn loại `glazing`), "Next Step", "Delete" (`projects.js:237-254`).
- **Xóa**: hộp thoại `UI.alert` "Delete this item?" với thông điệp cố định; "Delete" gọi `cascadeDelete` (`projects.js:361-399`). Xóa mềm lần lượt ảnh của glaze application, ảnh piece, stage entries, glaze applications, rồi piece. Từng lệnh xóa bọc `.catch(() => {})` nên **lỗi bị nuốt** (`projects.js:381`). Trong `cascadeDelete` không có lệnh xóa file ảnh ở Storage. [S]
- **Combine into Collection** (Pro): chọn nhiều piece, nút Combine mở `CombineSheet`; chế độ New/Existing; gộp xong, nếu bật "Remove original projects" thì xóa piece gốc (`projects.js:403-532`). Ghi tuần tự nhiều bảng, không giao dịch. Lỗi: toast "Could not combine: …".

**Trường hợp biên.** Rỗng: icon cốc và "No pieces yet / Tap + to track your first piece" (`projects.js:201`). Đang tải: spinner. Lỗi tải: không có trạng thái lỗi riêng; do `Data.load` nuốt lỗi nên màn hình hiện **trạng thái rỗng** như khi chưa có dữ liệu. **Đã thử thật [R]** (ghi đè `fetch` của tab cho mọi request lỗi "Failed to fetch"): `#projects` quay spinner khoảng 7,4 giây (53 lần gọi lỗi, tức thư viện Supabase tự thử lại), rồi hiện "No pieces yet / Tap + to track your first piece". `#glazes` và `#clays` cũng quay spinner hơn 1,8 giây trong cùng phép thử. Trái lại `#community` hiện đúng màn lỗi "Couldn't Load Feed / Failed to fetch / Try Again". Đây là điểm cần tránh khi clone.

---

## 7. Next Step: chuyển giai đoạn (`stage-sheets.js`)

**Trigger.** Nút "Next" trên thẻ, "Next Step" trong menu, `pd-next` ở chi tiết piece.

**Luồng [S] (`stage-sheets.js:151-341`).**
1. Tải thư viện và `stage_entries`, `glaze_applications`, `photos` của piece. Giai đoạn hiện tại = bản ghi mới nhất theo `date`; đích mặc định = giai đoạn hiển thị kế tiếp (`Data.nextStage`).
2. Nội dung sheet đổi theo `stage_type` của giai đoạn đích:
   - `kiln`: chọn kiln (điền sẵn cone bisque hay firing và loại kiln), cone, kiln type, tên kiln, kệ, "Backdate placement" (chỉ khi đã tham gia studio), ảnh.
   - `glazing`: form lớp men; "Add & Next Layer"; quá 2 lớp thì cảnh báo "Free accounts can add up to 2 glaze layers. Upgrade to add more." (`stage-sheets.js:196-204`).
   - `completion`: ảnh thành phẩm (thành ảnh hiển thị), màu cuối, ghi chú kết quả từng lớp men.
   - `sale`: giá bán.
   - `archive`: không có thêm trường. Loại khác: ảnh.
3. `saveAdvanceProject` (`stage-sheets.js:304-341`): luôn ghi `stage_entries`; `kiln` thì thêm check-in studio; ảnh theo loại; `glazing` thì ghi từng `glaze_applications` (số thứ tự tiếp theo) kèm ảnh; `completion` thì ghi ảnh Finished, `display_photo_id`, `result` từng lớp, `final_color`; `sale` thì `sale_price` nếu `> 0`; cuối cùng lưu `projects` nếu có thay đổi.

**Mạng.** Nhiều `POST/upsert ud_*` tuần tự; với giai đoạn kiln khi đã tham gia studio còn `POST /rest/v1/piece_check_ins` (`pp-api.js:92-101`, `stage-sheets.js:297-302`).

**Trường hợp biên.** Check-in lỗi chỉ `console.warn`, không báo người dùng (`stage-sheets.js:301`). Lỗi lưu: toast "Could not save: …" (5 giây), sheet ở lại. Giá bán không hợp lệ hoặc `<= 0` thì bị bỏ qua im lặng.

---

## 8. Glaze, Clay, Test tile

### 8.1 Tạo Clay (`library-sheets.js:73-114`)
**Trigger.** Nút "+" bên ô clay hoặc màn Clays. **Luồng:** nút Save bị khóa tới khi có tên (`library-sheets.js:76-78`). Lưu `clays`; nếu bật "track cost" và giá `> 0` thì thêm `material_costs`. Ảnh qua `Images.save`. **Lỗi:** toast "Could not save clay: …", nút bật lại, sheet ở lại.

### 8.2 Tạo Glaze (`library-sheets.js:283-316`)
Lưu `glazes` (ảnh hiển thị nếu có), rồi từng `glaze_recipe_components`; vật liệu tự gõ chưa có trong danh sách thì thêm `glaze_component_materials` loại Other. Nút "add component" bị khóa tới khi có tên vật liệu và lượng `> 0` (`library-sheets.js:265`). **Lỗi:** toast "Could not save glaze: …".

### 8.3 Kiln (`library-sheets.js:118-167`, `studio.js:38-60`)
Tên rỗng được thay bằng "My Kiln". Kiln mới có `is_selected: true`. Chọn kiln khác thì ghi lại từng kiln cho khớp cờ. Xóa: `UI.confirm` rồi xóa mềm. **Cổng Free** "Free accounts can save one kiln." chỉ nằm ở nút Add của màn Kilns khi đã có ít nhất 1 kiln (`studio.js:39`). Kiln tạo từ form piece, Next Step hay sheet khác không qua cổng này. Đo [R]: `studios=2` trong IndexedDB tài khoản Free. Điều này **giải thích khả dĩ** cho vụ iOS hiện 2 kiln nhưng web giới hạn 1 [I].

### 8.4 Test tile (`test-tiles.js`)
**Trigger.** Tab Test Tiles trong `#glazes`, menu glaze card "Log Test Tile". **Luồng:** tối đa 4 ảnh (`MAX_PHOTOS`, `test-tiles.js:6`, `754-763`); bấm Save mà chưa có ảnh thì toast "Add at least one photo." và không đóng sheet (`769`). `save` ghi `test_tiles` **trước**, rồi xóa mềm ảnh bị gỡ, rồi ghi ảnh mới với `captured_at` cách nhau 1 ms để giữ thứ tự (`787-821`). Gửi sự kiện `test_tile_created`/`test_tile_edited`. Xóa: `UI.confirm("Delete this test tile?", "Its photos are deleted too. This can't be undone.")` rồi xóa mềm ảnh và tile (`521-536`). Chữ "can't be undone" là thông báo của giao diện; dữ liệu thực chỉ bị xóa mềm. **Lỗi:** toast "Could not save: …" / "Could not delete: …".

### 8.5 Chi phí đất (Clay Costs, `library-views.js:291-299`)
Kiểm tra client: tên không rỗng và giá `> 0`, nếu không toast "Enter a clay name and a cost above 0." (`294`). Lưu `material_costs`. **Không có `try/catch`** quanh `saveData` nên nếu mạng lỗi thì `onConfirm` ném lỗi, `UI.sheet` không đóng, nút không báo gì (`ui.js:52-56`). [S+I]

### 8.6 Edit Stages (`library-views.js:319-348`)
Mặc định lấy từ `PP.DEFAULT_STAGES` trong bộ nhớ (id `default-…`). Lần sửa đầu tiên `materialize()` ghi cả 8 giai đoạn lên `ud_stage_configurations` với UUID mới (`library-views.js:332-343`). Free bị chặn ngay ở router (`paywall.js:137`).

---

## 9. Cài đặt và tùy chọn (`prefs.js`, `settings.js`)

**Trigger.** Mỗi nút trong `#settings`: Default Clay, Default Method, Appearance, Hide help icon, Sync Now, Sign Out.

**Luồng [S].** `Prefs.set(patch)`: gộp vào `state`, ghi `pp_prefs`, áp giao diện (`data-theme` = `light`/`dark`, hoặc xóa thuộc tính để theo hệ thống), rồi nếu đăng nhập thì `upsert ud_preferences {user_id, prefs, updated_at}` (`prefs.js:19-29`).

**Trường hợp biên [R+S].** Bảng `ud_preferences` **không tồn tại** trên server (xem `api.md`), nên mỗi lần đổi cài đặt khi đăng nhập `Prefs.set` nhận lỗi và hiện toast "Could not sync settings: …" (`prefs.js:28`); giá trị vẫn được giữ cục bộ. `Prefs.init` chỉ `console.warn` khi đọc lỗi.

---

## 10. Danh tính studio và Studio (`identity.js`, `pp-api.js`, `studio.js`)

**Trigger.** `#studio`: ô tìm theo tên, ô nhập mã studio, nút Join, Leave, Set as Primary, Edit Display Name.

**Luồng [S].**
- `Identity.init`: đọc `pp_identity` hoặc tạo `app_user_id` mới bằng `crypto.randomUUID()`; nếu đăng nhập thì đọc `ud_app_identity` theo `user_id`, có thì ghi đè trạng thái cục bộ, chưa có thì `_push()` (upsert) (`identity.js:26-50`). Lỗi đọc thì dùng danh tính trong trình duyệt và `console.warn`.
- Tìm: `rpc/search_studios` với `p_search`, `p_radius_km: 80` (web không gửi tọa độ); lọc bỏ studio đã tham gia (`studio.js:290-301`). Lỗi thì kết quả rỗng, không báo lỗi.
- Nhập mã: cắt khoảng trắng, hạ chữ thường; mã đã tham gia thì "You've already joined this studio."; `GET studios?code=eq.<mã>&select=id,name,code` kèm header `x-studio-code`; không thấy thì "No studio found with that code."; lỗi mạng thì "Could not connect. Check your internet and try again." (`studio.js:309-331`, `pp-api.js:26-30`).
- Join: tên hiển thị bắt buộc (`nameError`); `POST studio_members {studio_id, app_user_id, display_name, device_token:''}`; rồi cập nhật `Identity.joined_studios` (`studio.js:333-348`, `pp-api.js:43-53`). Lỗi: "Failed to join. Try again."
- Rời studio: `DELETE studio_members?...`; **lỗi bị bỏ qua** như iOS, rồi vẫn xóa khỏi danh sách cục bộ (`pp-api.js:55-63`).

**Mạng.** Mọi request studio và Community dùng khóa anon cho cả `apikey` lẫn `Authorization`, và định danh người dùng bằng header `x-app-user-id` do client tự đặt (`pp-api.js:2-14`).

---

## 11. Community (`pp-api.js`, `community.js`, `community-pages.js`)

### 11.1 Tham gia
**Trigger.** Vào `#community` khi đã đăng nhập mà `community_opted_in` là false. **Luồng:** hộp hồ sơ 2 bước (bước 0 chọn tên hoặc ẩn danh; bước 1 "Join the Community"). `upsertProfile(name)` = `POST community_profiles?on_conflict=app_user_id` với `Prefer: resolution=merge-duplicates`, body `{app_user_id, display_name, studio_name}`; **lỗi bị nuốt** ("iOS ignores errors here"), rồi `Identity.update({community_opted_in:true})` (`community.js:999-1008`, `pp-api.js:134-141`). Hệ quả: nếu server từ chối thì giao diện vẫn báo đã tham gia. [S]

### 11.2 Xem bảng tin
**Trigger.** Tab Global / Following / Explore / Studio / Saved, bộ lọc, cuộn tới cuối, nút làm mới. **Luồng:** `loadList` đánh số `token` để bỏ kết quả cũ; trang 20 bài (`size`); `hasMore = rows.length === size` (`community.js:868-928`). Global: `POST rpc/get_community_feed` với `p_limit`, `p_offset` và các bộ lọc `p_clay_body`, `p_cone_temp`, `p_forming_method`, `p_firing_type`, `p_studio_name`, `p_glaze_names`, `p_search`, `p_final_color`, `p_post_type`. Saved: `rpc/get_saved_posts`. Following: **không có endpoint riêng**; client lấy tối đa 30 người đang theo dõi rồi gọi `get_user_posts` 10 bài cho **từng người**, gộp và sắp lại, rồi cắt trang (`pp-api.js:223-231`). Explore: lấy feed rồi **xáo trộn ngẫu nhiên ở client** (`community.js:890-892`).
**Trường hợp biên.** Đang tải: spinner. Lỗi và chưa có bài: màn lỗi có biểu tượng wifi, tiêu đề, `e.message` ("Request failed (<mã>)") và nút "Try Again" (`community.js:801-802`). Có bài rồi mà trang kế lỗi: ẩn "more" và im lặng (`920`). Rỗng: `CommunityUI.emptyState` theo tab.

### 11.3 Thích, lưu
**Trigger.** Nút tim, nút lưu. **Luồng:** lạc quan: cập nhật giao diện trước, gọi `POST community_likes` (`Prefer: return=minimal,resolution=merge-duplicates`) hoặc `DELETE community_likes?post_id=…&app_user_id=…`; lỗi thì **hoàn tác giao diện, không báo** (`community.js:262-272`, `274-290`). Cần đăng nhập và đã tham gia (`canInteract`).

### 11.4 Đăng bài ảnh (Create a Post) và bài chữ (New Post)
**Trigger.** Nút `+` Community → "Create a Post" hoặc "Write a Post".
**Luồng ảnh [S] (`community.js:1072-1250`).** Bắt buộc có ảnh, ít nhất một lớp men, clay body, màu cuối; thiếu thì danh sách "missing" hiện dưới form và nút Post bị khóa (`1100-1104`). Ảnh nén JPEG tối đa 1600px, 0,75 (`1225`), tối đa `MAX_PHOTOS`. Bấm Post: đóng sheet ngay, giao việc cho `CommunityUpload.start` chạy nền (đổi tên hiển thị nếu cần, rồi `createPost`). `createPost` upload từng ảnh `POST /storage/v1/object/community-photos/<app_user_id>/<postId>/<i>.jpg` (`x-upsert: true`, cache 30 ngày) rồi `POST community_posts` với `post_type:'project'` (`pp-api.js:254-270`).
**Luồng chữ.** Nút Post khóa tới khi có chữ; `POST community_posts` với `post_type:'text'`, ảnh rỗng (`community.js:1050-1068`, `pp-api.js:272-285`).
**Trường hợp biên.** Bài ảnh: banner "Uploading your post..." trong khi tải; thành công thì "Post shared!"; lỗi thì banner/toast "Upload failed: …" (`community.js:331-353`). Bài chữ: lỗi hiện ngay trong form `cm-compose-err`, sheet ở lại. Ảnh đã tải mà `POST community_posts` lỗi thì ảnh **mồ côi** trong bucket (không có dọn). [S]

### 11.5 Xóa bài, bình luận, theo dõi, xóa tài khoản Community
- `deletePost`: xóa 10 đường dẫn ảnh `0.jpg…9.jpg` (lỗi nuốt), rồi `DELETE community_posts?id=eq.<id>` (`pp-api.js:287-290`).
- `addComment`: `POST community_comments {post_id, app_user_id, body, parent_comment_id?}`; `deleteComment` theo `id`. `fetchComments` lấy toàn bộ bình luận một bài, rồi lấy hồ sơ tác giả, dựng cây trả lời một cấp ở client (`pp-api.js:292-322`).
- Theo dõi: `POST community_follows {follower_id, following_id}` / `DELETE`.
- Hoạt động (`fetchActivity`, `pp-api.js:365-400`): không có endpoint; client tự gom tối đa 30 like, 30 bình luận, 30 trả lời, 30 follow bằng 5–7 truy vấn rồi tính chưa đọc so với `pp_community_last_seen_activity`.
- Xóa tài khoản Community: `UI.alert` "Delete Community Account?" → "Delete Everything": xóa ảnh, rồi bình luận, lưu, thích, theo dõi, bài, hồ sơ (từng lệnh nuốt lỗi ở các bảng phụ), rồi `Identity.update({community_opted_in:false})` (`pp-api.js:346-363`, `community.js:2028-2046`). Lỗi toàn bộ chỉ `console.error`, giao diện vẫn đóng như thành công. [S]
- Thông báo đẩy: công tắc trong Manage Account ghi `localStorage` rồi `PATCH community_profiles?app_user_id=eq.<id>` với `notif_*`, lỗi nuốt (`pp-api.js:423-431`). Web **không** nhận push (chú thích trong `community.js:2009`: push gửi tới app iPhone).

---

## 12. Pro, paywall, thanh toán (`store.js`, `paywall.js`)

**Trigger.** `App.requirePro(lý do, nguồn)` khi chạm giới hạn; nút nâng cấp ở Settings.

**Luồng [S].**
- `Store.refresh()`: đọc `ud_subscriptions` (`select status, expires_at, product_id, platform`), nếu cấu hình RevenueCat thì `getCustomerInfo()`; Pro = hàng còn hiệu lực **hoặc** quyền `premium` của RevenueCat (`store.js:50-68`). Hàng hợp lệ: lifetime phải `active`; còn lại `active|cancelled|grace_period` và chưa hết hạn (`22-27`).
- `Paywall.open`: gửi `web_paywall_shown`; chưa đăng nhập thì `UI.confirm("Sign in to upgrade", …)` (`paywall.js:17-23`). Đã đăng nhập: sheet "Pottery Pro", tải gói từ RevenueCat.
- Chọn gói: `Store.purchase(pkg)` mở thanh toán RevenueCat Web Billing (Stripe); thành công thì "You're a Pro!", đóng sau 1,4 giây, `checkPremium`, `Router.resolve`, `Sync.sync` (`paywall.js:79-102`).

**Trường hợp biên.** Đang tải: "Loading prices…". Chưa có khóa hoặc tải giá lỗi hoặc không có gói: hiện nút "Upgrade in the iPhone App/Android App" (`paywall.js:46-67`). Người dùng đóng cửa sổ thanh toán: `purchase` trả `false` (`store.js:124`), không báo gì. Lỗi mua: "Purchase failed: …". Quyền Pro do **server** ghi vào `ud_subscriptions` (iOS `verify-subscription`, Android và web `revenuecat-webhook`, theo chú thích `store.js:3-6`), client chỉ đọc. Đã xác nhận trước đó: không chạy thử mua (`pro-features.md`).

---

## 13. Phân tích (`track.js`)
**Trigger.** Mọi lần đổi route (`Track.page`), nhấp vào liên kết App Store hay Google Play, sự kiện nghiệp vụ. **Luồng:** `posthog.capture(...)` nếu PostHog đã nạp; `identify` bằng uid viết hoa kèm tên hiển thị; đăng ký `is_premium`. Tên sự kiện đã thấy trong chuỗi mã: `web_paywall_shown`, `web_paywall_load_failed`, `web_purchase_started`, `web_purchase_completed`, `web_upgrade_prompt_shown`, `web_app_store_clicked`, `web_play_store_clicked`, `community_create_post_opened/cancelled/published`, `test_tile_created/edited/deleted/view_changed/layout_changed`. Gửi qua proxy `/ingest` (xem `tech-stack.md`). Cookie PostHog là cookie duy nhất [R].

---

## 13b. Các view đọc bổ sung (chi tiết piece, collection, glaze, studio, Community)

### Chi tiết Piece (`project-detail.js`)
- **Trigger.** Vào `#project/<id>`; nút Edit/Done, Next Step, thêm giai đoạn, thêm glaze, thêm ảnh, Share, Delete Project (chỉ hiện ở chế độ sửa).
- **Luồng [S].** Tải ngữ cảnh, giai đoạn, clay, kiln, chi phí (`project-detail.js:19-27`). Không có piece thì "Project not found" (`:11-13`). Chế độ sửa dùng bản nháp `draft` trong bộ nhớ; chỉ nút Done mới `saveEdits` (`:276-289`): ghi `projects`, rồi từng `stage_entries` đổi ngày, vị trí, ghi chú. Đổi đơn vị cân nặng quy đổi lb↔kg, chiều dài in↔cm (nhân hoặc chia 2,54, làm tròn 1 chữ số) (`:415-436`). Ước tính tính ngay ở client: giá vốn = giá đất mỗi đơn vị × số lb (quy đổi kg×0,453592); lãi = giá bán − giá vốn; kích thước sau nung = kích thước × (1 − co ngót %) (`:59-64`, `:134-138`).
- **Xóa giai đoạn** trong chế độ sửa: alert "Remove Stage?" (về giai đoạn trước); xóa mềm entry; nếu là giai đoạn bán thì đặt `sale_price` về null (`:438-459`). Xóa piece: alert cố định "Are you sure you want to delete this project? This action cannot be undone." (`:460-462`).
- **Giới hạn.** 3 ảnh mỗi piece chỉ kiểm ở `addPhotos` (`:292`); form tạo và Next Step không qua cổng này.
- **Biên.** Lưu lỗi: toast "Could not save: …", ở lại chế độ sửa (`:315`). Ảnh lỗi: toast `e.message`. Thêm ảnh khi đang sửa giữ nguyên bản nháp (`:297-301`).

### Chi tiết Collection (`collection-detail.js`)
- Cấu trúc giống Piece. Nút +/− số lượng ở chế độ sửa: thêm tạo `collection_items` mới (`:370-372`); bớt xóa mềm item cuối cùng và các glaze application của nó (`:381-384`). Số lượng tối thiểu 1 (nút `−` bị khóa khi chỉ còn 1 item, `:84`).
- "Remove from Collection?" chuyển một item thành Piece riêng: tạo `projects`, `stage_entries` ghi chú "Separated from collection: <tên>", sao chép ảnh, glaze application, rồi xóa mềm item, đánh lại `item_index` và cập nhật `quantity`; toast "Converted to project" (`:446-475`). Chuỗi nhiều bước ghi tuần tự, không giao dịch.
- Giới hạn 3 ảnh: "Free accounts can add up to 3 photos per collection." (`:276`).

### Chi tiết Glaze (`glaze-detail.js`)
- **Trigger.** `#glaze/<id>`. Không có glaze: "Glaze not found" (`:14-17`).
- **Luồng [S].** Nút Done lưu `glazes` rồi từng ô lượng công thức đã đổi (`:235-251`). **Không có `try/catch`** ở Done: lỗi mạng thì ném lỗi, nút không đổi trạng thái, không toast. Tag: gõ rồi Enter hoặc nút +; chuẩn hóa chữ thường, bỏ trùng, lưu dạng chuỗi `tags_raw` ngăn cách dấu phẩy (`:255-263`). Công thức: đổi đơn vị hiển thị g/kg/lb/oz/wt% hoàn toàn ở client (`toGrams`: g=1, kg=1000, lb=453,592, oz=28,3495; `wt%` = phần trăm tổng gram; `:30-42`). Kết quả: tối đa 3 ảnh "nổi bật" (`featured_result_photo_ids_raw`, cắt còn 3 cuối, `:290-299`). Analytics: biểu đồ cột phân bố thời gian nhúng và phương pháp, tính từ glaze application (`:173-193`).
- **Ảnh glaze** ("Glaze Photo" sheet): tải ảnh mới (`Images.save('glaze', …)`), chọn từ ảnh kết quả (tải lại ảnh từ URL công khai rồi tải lên bản sao, `:443-457`), hoặc trỏ tới ảnh một piece (`display_photo_project_id`).
- **Thêm nguyên liệu.** Nút thêm khóa tới khi có tên và lượng `> 0`; lấy `sequence` kế tiếp bằng cách **đọc lại toàn bộ** `glaze_recipe_components` rồi lọc theo glaze (`:387-388`); thêm vật liệu mới vào danh sách nếu chưa có (`:390-394`). Không bọc `try/catch`.
- **Xóa component**: nút trừ xóa mềm ngay (không hỏi); "Clear All Components?" có hỏi (`:281-286`).

### Thư viện Glaze (`glazes.js`)
- Mở mặc định ở tab Test Tiles (`:5`). Tìm kiếm và lọc hoàn toàn ở client (`:35-78`). **Combinations** do client tính từ các lớp men có thứ tự (`Data.combinations`, `data.js:121-159`); "Hide" chỉ ghi `pp_hidden_combo_ids` vào localStorage (không đồng bộ giữa thiết bị); đặt tên combo ghi `persisted_glaze_combos` (`:403-415`).
- **Xóa glaze**: alert "Delete Glaze?". Xác nhận thì với mọi glaze application dùng nó **đặt `glaze_id = null`** (không xóa application), xóa mềm các component, rồi xóa mềm glaze (`glazes.js:289-304`). Thông báo nói "remove it from all projects" nhưng dữ liệu glaze application vẫn giữ, chỉ mất liên kết.
- Banner "Download Studio Glazes" chỉ hiện khi đã tham gia studio và chưa đóng.

### Nhập Test Tile (`test-tile-import.js`)
- Chỉ dành cho "người dùng cũ": có piece hoặc collection tạo **trước** mốc `pp_test_tile_import_cutoff` (giờ lần đầu trình duyệt này chạy bản có test tile) (`:21-25`).
- Mỗi item trong collection thành một tile, mỗi piece thành một tile; id của tile = id nguồn nên nhập hai lần không trùng (`:1-3`). Chỉ đọc nguồn, không ghi nguồn. Item không có ảnh và không có glaze thì bỏ qua (`:129-130`). Tên chứa "test", "tile", "sample", "swatch" được gợi ý lên đầu (`:46-49`).
- Quá hạn 100 tile Free: thanh dưới báo "Free accounts hold 100 test tiles, so the first N will be imported."; còn 0 chỗ thì nút thành "Upgrade to Import" và mở paywall (`:333-353`). Lỗi: toast "Could not import: …" (`:365-372`). Xong: alert "Import Complete".

### Studio: tải thư viện và Studio Updates (`studio.js:364-467`)
- **Tải thư viện studio**: `rpc/get_studio_glazes` hoặc `get_studio_clays`; rỗng thì alert "<studio> hasn't added any <loại> to their library yet."; chỉ thêm mục **chưa có tên trùng** (không phân biệt hoa thường), ghi tuần tự từng mục bằng `saveData`; lỗi thì alert "Failed to download …. Check your connection and try again." (`:366-395`). Cone ngoài danh sách thành "Cone 6", loại đất ngoài danh sách thành "Stoneware".
- **Studio Updates**: `rpc/get_my_check_in_statuses`; lỗi thì danh sách rỗng, không báo lỗi (`:415-417`). "Clear All" và "Delete" chỉ ẩn trong localStorage `pp_hidden_check_ins`, không xóa trên server (`:455-463`). Trạng thái hiển thị: Waiting / Firing / Complete theo `load_status`.

### Community: trang bài, hồ sơ, theo dõi, hoạt động (`community-pages.js`)
- Trang bài `#community-post/<id>`: `fetchPost` thử lần lượt tới 3 cách (tra chủ bài rồi lấy 50 bài của họ; hoặc `get_community_feed` với `p_post_id`; hoặc 100 bài của chính mình) (`pp-api.js:402-421`). Không tìm được: "Couldn't load post / The post may have been deleted or there was a connection issue." (`community-pages.js:111`).
- Thích hoặc lưu lỗi: toast "Could not update like." / "Could not update bookmark." (khác danh sách feed: ở feed thì hoàn tác im lặng). Xóa bài lỗi: "Could not delete post."; xóa bình luận lỗi: "Could not delete comment."; gửi bình luận lỗi: "Could not post comment." (`:219`, `:233`, `:249`, `:355`, `:398`).
- Hồ sơ `#community-profile/<id>`: không có hồ sơ thì "Profile Not Found / This potter hasn't set up a public profile yet." (`:483`). Theo dõi lỗi thì hoàn tác (`:550-551`). Danh sách bài hồ sơ lỗi: giữ nguyên, không báo (`:595`).
- Hoạt động: lỗi thì dùng `cachedActivity` (`:689-690`); bấm một mục mà bài không tải được: alert "Couldn't load post" (`:722-725`).

### Chi phí đất, vật liệu, giai đoạn (`library-views.js`)
- Xóa clay: `UI.confirm('Delete "<tên>"?', 'This removes the clay from your library. Pieces that use it keep their clay body name.')` rồi xóa mềm (`:134-135`). Xóa vật liệu: "It will no longer appear in the ingredient list. Existing recipes keep it." (`:215-216`). Thêm vật liệu trùng tên: toast "That material is already in your list." (`:232`). Xóa giai đoạn có alert xác nhận (`:413-416`). Tải clay và chi phí đều có `.catch(() => [])` (`:24`, `:250`).

### Trợ giúp (`helpful-tips.js`)
Không có request mạng, không dùng localStorage; chỉ là nội dung tĩnh trong sheet "Helpful Tips" (tìm không thấy `fetch`, `sb.`, `ppRest`, `localStorage`). [S]

---

## 14. Những điểm cần lưu ý khi clone (rút ra từ trace)
| # | Quan sát | Bằng chứng | Gợi ý cho bản clone |
|---|---|---|---|
| 1 | Lỗi mạng khi tải danh sách biến thành "rỗng" | `data.js:6` | Phân biệt trạng thái lỗi với rỗng, có nút Thử lại |
| 2 | Router không bắt lỗi khi `render` | `router.js:49` | Bọc `try/catch`, hiện màn lỗi chung |
| 3 | Ghi nhiều bảng tuần tự, không giao dịch, không rollback | `piece-form.js:590-638`, `projects.js:467-532` | Dùng RPC hoặc giao dịch phía server cho tạo piece và gộp |
| 4 | Xóa lan truyền ở client, lỗi bị nuốt, không xóa file ảnh | `projects.js:380-399` | Xóa mềm và dọn Storage bằng tác vụ phía server |
| 5 | Xung đột đồng bộ dựa đồng hồ máy | `app.js:139`, `sync.js:128-130` | Dùng thời gian server (trigger) cho `updated_at` |
| 6 | Lỗi đồng bộ im lặng, "Sync complete" luôn hiện | `sync.js:52-54`, `settings.js:170` | Trả trạng thái thật |
| 7 | Giới hạn Free chỉ chặn ở giao diện | `paywall.js`, `studio.js:39` | Không còn liên quan vì bản clone miễn phí |
| 8 | Định danh Community bằng header client tự đặt với khóa anon | `pp-api.js:2-14` | Dùng `auth.uid()` và RLS thật |
| 9 | Chi phí đất lưu không bắt lỗi | `library-views.js:297` | Bọc `try/catch` |
| 10 | Bảng `ud_preferences` thiếu làm toast lỗi mỗi lần đổi cài đặt | `prefs.js:28`, `api.md` | Tạo bảng hoặc bỏ đồng bộ |
| 11 | Ảnh `user-photos` đọc công khai theo đường dẫn | `images.js:7-10` | Dùng bucket riêng tư và URL có chữ ký |
| 12 | Đồng bộ lỗi toàn bộ vẫn đặt mốc `last_synced_at` mới, hàng chưa đẩy bị bỏ sót [R] | thử thật, `sync.js:51`, `79` | Chỉ tiến mốc khi push và pull đều thành công; hàng đợi ghi riêng |
| 13 | Khi mất mạng, thư viện Supabase tự thử lại nên màn hình quay spinner khoảng 7 giây trước khi hiện "rỗng" [R] | thử thật (53 lần gọi lỗi cho một lần tải `#projects`) | Đặt hạn chót, hiện lỗi và nút Thử lại |
| 14 | `rpc/search_studios` trả cột `code` cho mọi người gọi [R], trong khi mã đó dùng để tham gia studio (`lookupStudio`) | cột đo thật, `pp-api.js:26-30` | Quyết định mã studio có phải bí mật không; nếu có thì đừng trả ra tìm kiếm |
| 15 | Nút Done của chi tiết glaze và thêm nguyên liệu không bắt lỗi | `glaze-detail.js:235-251`, `382-398` | Bọc `try/catch`, báo toast |
| 16 | Xóa glaze chỉ gỡ liên kết (`glaze_id = null`), lịch sử lớp men còn mà không có tên men | `glazes.js:298` | Giữ tên men trong glaze application hoặc cảnh báo rõ |
| 17 | "Hide", "Clear All", "Delete" ở Combinations và Studio Updates chỉ ẩn ở localStorage, không đồng bộ thiết bị | `glazes.js:280`, `studio.js:455-463` | Lưu lên tài khoản nếu muốn đồng nhất |
| 18 | `StageSheets.addStage` không có `try/catch`; `UI.sheet` giữ sheet mở khi `onConfirm` ném lỗi nhưng không báo gì | `stage-sheets.js:479-484`, `ui.js` | Bọc `try/catch` và toast, như các sheet khác |
| 19 | Giới hạn 2 lớp men ở "Add & Next" chỉ đóng sheet, không báo lý do | `stage-sheets.js:395` | Hiện thông báo khi đóng |
| 20 | Xóa lớp men: xóa mềm ảnh rồi mới xóa mềm lớp, tuần tự, lỗi giữa chừng để lại ảnh mồ côi hoặc lớp còn | `stage-sheets.js:436-441` | Làm một RPC hoặc thứ tự ngược lại |
| 21 | Hàm chuyển giai đoạn của collection ghi nhiều hàng tuần tự (stage entry, từng item, ảnh, lớp men), lỗi giữa chừng để trạng thái nửa vời | `stage-sheets.js:586-615` | Giao dịch phía server |
| 22 | Nhập test tile ghi tile trước, ảnh sau; ảnh lỗi bị bỏ qua (`console.warn`) nhưng tile vẫn được đánh dấu đã nhập | `test-tile-import.js:211-237` | Báo số ảnh bị bỏ |
| 23 | Free month of Pro: web chỉ đếm số bài ảnh trong `localStorage` (`pp_free_month_posts:<uid>`), không cấp gì; xóa dữ liệu trình duyệt thì đếm lại | `community.js:2065-2093` | Nếu cần thưởng thật, đếm ở server |
| 24 | Mã lỗi HTTP 401/403/409 mô phỏng đều hiện đúng `message` của server qua `saveData` (ném lỗi, hàng cục bộ vẫn giữ); không có xử lý riêng theo mã (không làm mới token, không giải quyết xung đột) [R mô phỏng] | thử thật, mục 17 | Xử lý 401 (đăng nhập lại) và 409 (xung đột) riêng |

---

## 15. Phần xử lý nằm phía server (client không thấy)
Các mục sau chỉ biết tên hoặc hiệu ứng, **không có mã**:
- **Chính sách RLS** của mọi bảng `ud_*`, `community_*`, `studio_*`, `shelves`, `piece_check_ins`. Client gửi `user_id` hoặc `x-app-user-id` nhưng việc server có kiểm tra hay không thì chưa biết. Không thể xác minh bằng khóa anon mà không thử ghi dữ liệu của người khác, việc tớ không làm.
- **Thân các RPC**: `get_community_feed`, `get_saved_posts`, `get_user_posts`, `get_user_profile`, `search_studios`, `get_my_check_in_statuses`, `get_studio_glazes`, `get_studio_clays` (tên và tham số có trong `pp-api.js`; định nghĩa SQL thì không). **Đã đo [R] danh sách cột trả về** (chỉ tên cột, không ghi giá trị; chỉ đọc):
  - `get_community_feed` và `get_user_posts` (22 cột): `post_id, app_user_id, caption, project_name, form, clay_body, forming_method, cone_temp, studio_name, firing_type, photo_urls, glaze_info, created_at, author_display_name, author_profile_photo_url, comment_count, like_count, is_saved, is_liked, post_type, visibility, final_color`.
  - `get_user_profile` (11 cột): `app_user_id, display_name, studio_name, bio, profile_photo_url, created_at, post_count, follower_count, following_count, is_following, is_own_profile`.
  - `search_studios` (10 cột): `id, name, code, address, city, state, country, latitude, longitude, distance_km`. Cuộc gọi thử với từ khóa `a` trả 6 studio.
  - `get_my_check_in_statuses`: tài khoản thử trả mảng rỗng nên **chưa biết cột**. Mã client đọc các trường `check_in_id, project_name, firing_type, checked_in_at, load_status, output_shelf_name` (`studio.js:424-447`).
  - `get_studio_glazes` (9 cột) [R]: `id, name, brand, code, firing_range, cone_temp, is_food_safe, tags, notes`. `get_studio_clays` (11 cột) [R]: `id, name, brand, clay_type, firing_range, cone_temp, color_wet, color_fired, shrinkage, is_food_safe, notes`. Gọi bằng tham số `p_studio_id` với id lấy từ `search_studios` (studio đầu tiên): trả 25 glaze và 13 clay, **không có lỗi dù tài khoản thử chưa tham gia studio đó** nên server không kiểm tra tư cách thành viên ở hai RPC này (hoặc thư viện studio là công khai). Chỉ ghi tên cột, không ghi giá trị.
  - Các cột `is_liked`, `is_saved`, `is_following`, `is_own_profile` phụ thuộc người gọi, nên server đang suy ra danh tính từ header `x-app-user-id` mà client gửi. Đây là bằng chứng gián tiếp, chưa phải xác nhận về cách kiểm tra.
- **Supabase Auth**: gửi mail xác nhận, chính sách mật khẩu, nội dung thông báo lỗi, cấu hình nhà cung cấp Apple/Google.
- **Hàm cạnh**: `verify-subscription` (iOS) và `revenuecat-webhook` (Android, web) ghi `ud_subscriptions`, theo chú thích trong `store.js:3-6`; mã không thấy.
- **Thông báo đẩy**: web chỉ ghi cờ `notif_*` vào `community_profiles`; gửi push do server (và chỉ tới iPhone).
- **Trigger, ràng buộc, chỉ mục, giới hạn tần suất, thời hạn xóa vĩnh viễn** các hàng `deleted_at`, và cách bucket `user-photos` và `community-photos` cấp quyền ghi (client upload bằng khóa anon).
- **Thuộc tính cột**: kiểu dữ liệu, giá trị mặc định, cột chưa thấy của `ud_defect_observations` (không có mã ghi).
- **Kiểm duyệt nội dung Community** (nếu có).

## 16. Chưa truy vết kỹ (chỉ tra chuỗi, chưa đọc từng dòng)
Đã đọc bổ sung ở mục 13b: `project-detail.js`, `glaze-detail.js`, `glazes.js` (đủ), `collection-detail.js` (đọc đầu file và tra mọi lời gọi ghi, xóa, cảnh báo), `test-tile-import.js` (đầu và phần giao diện, không đọc `run`), `studio.js` (tải thư viện, Studio Updates), `community-pages.js`, `library-views.js`, `helpful-tips.js` (tra mạng và lưu trữ, không đọc từng dòng).

**Đã đọc nốt ở lượt này (xem mục 17):** `crop.js`, `layout.js`, `ui.js` từ dòng 150, `stage-sheets.js` (đủ), `test-tiles.js` dòng 55-285, `test-tile-import.js` dòng 125-315 (gồm `run`), `studio.js` dòng 1-300 (Kilns, Studio Connection), `community.js` (dòng 1-88, 300-385, 1075-1225, 1355-1455, 1725-1850, 2050-2132: tạo bài, bộ lọc, chia sẻ piece, free month), `community-pages.js` trình xem ảnh, `library-views.js` dòng 1-140 (Clays).

**Vẫn chưa đọc từng dòng (còn lại thật):** `community.js` dòng 88-300 (CommunityUI phụ trợ) và 384-1075 (feed, explore, segments, search), 1225-1355, 1455-1725, 1850-2050 (hộp thoại tạo bài phần sau, onboarding, chia sẻ collection, quản lý tài khoản); `test-tiles.js` dòng 285-514 (thẻ, chi tiết tile); `studio.js` dòng 300-364; `library-views.js` dòng 140-451 (Glaze Components, Costs, Edit Stages đã xem ở mục 8). Các phần này chỉ được tra chuỗi mạng/lưu trữ ở các mục trước.

**Đã thử thật ở phiên này [R]** (chỉ trên tab của cậu, không ghi gì lên server, đã khôi phục trạng thái): (1) mọi request Supabase và `fetch` lỗi: kết quả ở mục 6 và 3.2; (2) `saveData` khi cloud lỗi ném `TypeError: Failed to fetch` và **bản ghi vẫn nằm trong IndexedDB** (xác nhận thứ tự ghi cục bộ trước, `app.js:138-149`); (3) bốn RPC đọc để lấy danh sách cột (mục 15). Hàng thử đã xóa khỏi IndexedDB, mốc đồng bộ và `fetch` đã trả về nguyên trạng.

**Cố ý không làm:** thử vượt RLS (ghi hoặc xóa dữ liệu của người dùng khác bằng header giả), gọi webhook, hay mua Pro. Những việc đó có tác động thật hoặc nằm ngoài quyền của tài khoản thử. Vì vậy chính sách RLS, thân RPC, trigger và hàm cạnh vẫn **chưa biết**; cách duy nhất để biết chắc là xem cấu hình trong bảng điều khiển Supabase của cậu.

**Thử thêm ở lượt này [R]:** sự kiện `online` gọi `Sync.sync` đúng 1 lần (bọc hàm, đã khôi phục); 401/403/409 mô phỏng (đã vá `fetch` trả `Response` giả cho ghi `ud_*`, **không có request thật nào tới server**, đã khôi phục), hai RPC studio (mục 15). Ba hàng thử ở IndexedDB `clays` đã xóa, còn lại 2 hàng như ban đầu.

**Vẫn chưa thử:** chế độ Offline thật của trình duyệt (tab không cho đổi; đã thay bằng chặn `fetch`), mã trạng thái thật từ server (chỉ mô phỏng), cột của `get_my_check_in_statuses` (tài khoản thử rỗng).

## 17. Bổ sung từ đọc nốt (lượt này)
**Crop (`crop.js`)**: `REF=360`; offset lưu theo điểm iOS, nhân `size/REF`; `crop_scale` kẹp 1-3; offset kẹp ±`REF*0.4*scale`; kéo bằng pointer, 2 ngón để zoom, cuộn chuột zoom ×1.06/×0.94, nút ±0.2. Lưu qua `onSave` chỉ khi có đổi, làm tròn offset 0.1, scale 0.01.

**Layout (`layout.js`)**: thu gọn sidebar lưu `pp_sidebar_collapsed` ('1'/'0'); dưới 900px chuyển thành ngăn kéo; Escape đóng ngăn kéo; đổi cỡ màn hình đóng ngăn kéo.

**UI (`ui.js` 150+)**: `UI.confirm` bọc `UI.alert` (Cancel + nút xác nhận, mặc định "OK"); `timeAgo` (just now, m, h, d, w, rồi ngày "Mon D"); Escape toàn cục đóng menu, rồi hộp thoại (bấm Cancel), rồi sheet trên cùng.

**Stage sheets**: Add Glaze thêm stage "Glazing" khi lớp đầu và giai đoạn hiện tại sớm hơn; giới hạn Free 2 lớp tính cả lớp dùng chung và lớp từng item của collection; Next Step collection chỉ chuyển item đứng sau giai đoạn đích, hỗ trợ giá bán từng item, lớp men áp cho cả collection hoặc từng item (xem mục 14 hàng 18-21).

**Studio Connection (`studio.js`)**: tìm theo tên (debounce 300 ms, từ 2 ký tự, loại studio đã tham gia) hoặc theo mã (`lookup`); bắt buộc nhập tên mới được Join (`Please enter your name to join`); "Suggest it be added" gọi `suggestStudio` và **nuốt lỗi** rồi vẫn hiện "Thanks! We'll review your suggestion."; menu studio: Set as Primary, Edit Display Name, Download Glaze/Clay Library, Leave Studio (không hỏi xác nhận). Kilns: cổng Free 1 kiln ở nút Add; xóa kiln hỏi xác nhận; chọn kiln ghi lại từng hàng đổi `is_selected`.

**Community**: Chưa đăng nhập xem được Global/Explore; thao tác ghi gọi `canInteract` hỏi "Sign in to …"; đăng nhập rồi chưa opt-in thì mở onboarding (`ensureOptIn`). Tạo bài cần: ≥1 ảnh (tối đa 4), ≥1 lớp men, clay body, màu cuối; cone mặc định "Cone 6" (đổi theo kiln chọn). Chia sẻ piece cần clay body, ≥1 glaze application, ≥1 ảnh chọn, màu cuối; lưu `final_color` về piece nếu khác. Bộ lọc feed: clay, cone, phương pháp tạo hình, loại nung, nhiều glaze, màu cuối; áp bằng `CommunityView.S.filters` rồi `filtersChanged()`. Trình xem ảnh: Escape/trái/phải, vuốt >50px, bấm ảnh để zoom. Upload bài chạy nền với banner uploading/success/error. Free month: đếm trong `localStorage`, đủ 3 bài ảnh thì hiện thông báo (mục 14 hàng 23).

**Test tile (`test-tiles.js`)**: gom theo clay A-Z, "No clay body" cuối; lọc clay, glaze, cone, atmosphere, rating tối thiểu; type-ahead tối đa 8 (tiền tố trước); banner nhập hiện tối đa `BANNER_MAX_VISITS` lần. `TestTileImport.run`: bỏ id đã nhập hoặc đã có ở local/server (kể cả xóa mềm, truy vấn `ud_test_tiles` theo lô 100), tạo tile rồi sao chép ảnh cách nhau 1 ms, tối đa 4 ảnh, dừng ở `limit` (Free còn lại `FREE_LIMIT - số tile`).

**Clays (`library-views.js`)**: tìm theo tên/brand/loại; hiện giá từ `material_costs` cùng tên; banner tải clay studio chỉ khi đã tham gia studio (`pp_dismissed_studio_clay_banner`); Edit Clay bật nút Save chỉ khi có tên; xóa clay không xóa piece đang dùng.
