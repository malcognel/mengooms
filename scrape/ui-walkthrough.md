# Duyệt thật bằng tài khoản Free (Chrome, giao diện tối)

Ngày: 2026-12-02. Tài khoản trống. Dữ liệu thử "ZZ-TEST scan piece" đã tạo rồi xóa. Không đăng Community, không bấm mua. Mọi thông tin tài khoản cá nhân (email, tên) không ghi ở đây.

## Layout chung
- Sidebar trái thu gọn thành cột icon: avatar "P", nút menu, Community, Projects, Glazes, Clays; dưới: App Store, Google Play, Settings.
- Nội dung căn giữa, cột hẹp khoảng 745px. Tiêu đề trang, nút hành động bên phải (Add, Save).
- Giao diện tối theo hệ thống (nền ~#1C1917).

## Từng màn (text lấy từ DOM)
| Route | Nội dung |
|---|---|
| `#projects` "My Pieces" | Nút Add (menu New Piece / New Collection), ô tìm "Search by name, glaze, clay, studio...", nút Filters, chip lọc: All, In Progress, Shared, Draft, Project, Bisque Kiln, Glazing, Firing Kiln, Complete, Sold, Archived. Trống: "No pieces yet / Tap + to track your first piece" |
| `#glazes` "Glaze Library" | Chuyển chế độ: Individual, Combinations, Test Tiles, Feed, Favorites, Clay Body. Ô tìm "Search test tiles...". Trống: "No test tiles yet. Photograph your test tiles to see how each glaze and combination fires on every clay body. Tap + at the top to add your first." |
| `#clays` "Clay Library" | Ô tìm "Search clays…". Trống: "No clays yet / Tap + to add your first clay body" |
| `#new-project` "New Piece" | Vùng ảnh (Library, Camera, kéo thả), Name (e.g. Ramen Bowl), Form (Bowl, Vase…), Clay Body (Stoneware… + nút +), Method (chọn, mặc định Wheel Thrown), Location (Studio shelf 3…), Kiln (Create a Kiln), Wet Weight (lb/kg; lb + oz), Dimensions (in/cm; L, W, H), Starting Stage (8 giai đoạn), Notes. **Save bị tắt đến khi có Name**; bấm Save → "Saving…" → chuyển sang `#project/<uuid>` |
| `#project/<id>` | Quay lại My Pieces, Share, Edit; ảnh (Library/Camera); tên, ngày, nhãn giai đoạn, nút "Next Step"; mục ABOUT (Form, Clay Body, Method, Location, Wet Weight, Dimensions), TIMELINE (giai đoạn + ngày, nút Add stage), GLAZES ("No glazes applied yet", nút Add glaze), NOTES. Chế độ Edit: nút Edit thành Done, mọi trường sửa trực tiếp, mục PHOTOS ("Tap a photo to set it as the display picture."), nút đỏ **Delete Project** → hộp xác nhận "Are you sure you want to delete this project? This action cannot be undone." (Cancel / Delete) |
| Sheet **Add Glaze** | Tiêu đề, Cancel, "Add & Next", Add. "Create Your First Glaze". Where: Inside, Outside (mặc định), Rim, Foot, All Over, Top Half, Bottom Half. Method: Dip (mặc định), Pour, Brush, Spray, Top Coat, Bottom Coat. Hold Time (3 sec, nút − và +; chỉ cho Dip/Pour). Ô Glaze notes, ô "Result (after firing)". RESULT PHOTO: Add from Library, Take Photo. Chú thích "You can add the result later after the piece comes out of the kiln." |
| Sheet **Add Stage** | Stage (dropdown 8 giai đoạn, mặc định Project), Date (date picker), Location, Notes; Cancel / Add |
| `#kilns` "My Kilns" | "Your kiln data stays private". "Add your kilns and cone temps to auto-fill projects. This data is private and never shared." Trống: "No Kilns / Add your first kiln to set default cone temps and firing type." |
| `#glaze-components` | 8 nhóm vật liệu, mỗi vật liệu có nhãn Default và công tắc bật/tắt. "Only enabled materials appear when you add ingredients to a glaze recipe... Synced with the iPhone app." Nhóm: Boron Sources (Frit 3134, 3124, 3110, 3195, Gerstley Borate); Silica & Alumina (Silica 200 mesh, EPK, Tile 6 Kaolin, Kaolin other, Calcined Alumina); Feldspars (G200-EU, Nepheline Syenite, Cornwall Stone, Custer, Minspar 200); Alkaline Earth Fluxes (Whiting, Talc, Dolomite, Wollastonite, Barium Carbonate, Strontium Carbonate, Zinc Oxide); Binders & Suspenders (Bentonite, Veegum-T, CMC Gum); Colorants & Opacifiers (Titanium Dioxide, Zircopax, Tin Oxide, 3 loại Iron Oxide, Copper Carbonate/Oxide, Cobalt Carbonate/Oxide, Manganese Dioxide, Chrome Oxide, Nickel Oxide, Rutile, Mason Stain); Other (Bone Ash, Spodumene, Petalite, Wood Ash) |
| `#clay-costs` | "Cost"; trống: "No Clay Costs / Add your clay costs to track cost per piece." |
| `#studio` "Studio Connection" | Tab "Search by Name" / "Enter Code", ô "Search studio name...", mục "JOIN A STUDIO" |
| `#studio-updates` | Trống: "No studio updates. When you check pieces into a studio kiln, their status will appear here." |
| `#community-follows` | Trống: "No Followers. When people follow this potter, they'll appear here." |
| `#community-activity` | Tiêu đề "Activity", trống |
| `#settings` | Upgrade to Pottery Pro; STUDIO (Studio Connection); WORKFLOW (Edit Stages, "8 of 8 stages visible", nhãn PRO); DEFAULTS (Default Clay, Default Method, My Kilns); MATERIALS TRACKING (Clay Library, Glaze Components, Clay Costs); STATS (Projects, Glazes, Kilns, Clays đếm số); ABOUT (Version 4.1.0, Privacy Policy, Terms of Service); APPEARANCE (System / Light / Dark); ACCOUNT (Email, Name, Sign Out); CLOUD SYNC (Status, Sync Now); ô tick "ẩn gợi ý" (`set-hide-help`) |

## Hành vi quan sát
- Cổng Pro làm paywall hiện ngay khi vào `#new-collection` hoặc `#edit-stages` (xem `pro-features.md`).
- Trang `#new-collection` khi bị chặn sẽ quay về `#projects`.
- Ảnh chụp đã lưu: nằm trong thư mục tool-results của phiên, chưa copy vào `scrape/`.

## Chưa duyệt ở lượt đầu (các mục này đã được duyệt ở hai phần "Bổ sung" bên dưới, trừ những gì ghi ở "Còn thiếu")
Combinations, Test Tiles, Feed, Favorites, Clay Body; sheet tạo glaze; thêm Kiln/Clay; Next Step; Share. Còn chưa làm: Clay cost, bộ lọc (Filters), nhập mã studio thật, đăng Community.

---

# Bổ sung: dùng thử có dữ liệu (đã xóa sạch sau khi duyệt)

Dữ liệu thử đã tạo: 1 kiln, 1 clay, 1 glaze (đều tiền tố `ZZ-TEST`). Sau đó xóa cả ba, kiểm tra lại: Kilns, Clays, Glazes, Projects đều về trạng thái trống.

## Kiln (`#kilns`, nút + góc phải)
- Sheet "New Kiln": Cancel / Save; Kiln Name (ô trống, focus sẵn); CONE TEMPS: Bisque Cone (mặc định Cone 06), Firing Cone (mặc định Cone 6); FIRING: Firing Type (mặc định Oxidation, dropdown), Kiln Type (chữ "Electric").
- Sau khi lưu: thẻ kiln có nhãn **Active**, dòng phụ "Bisque Cone 06 · Firing Cone 6 · Oxidation", nút menu ⇕ bên phải; menu chỉ có **Delete** (đỏ) → hộp xác nhận `Delete "<tên>"?` (Cancel / Delete).
- Lưu có độ trễ khoảng 1-2 giây trước khi sheet đóng.

## Clay (`#clays`, nút "+ Clay")
- Sheet "New Clay": NAME (e.g. Standard 266), BRAND (Standard, Laguna…), FIRING RANGE (Cone 4–6), CLAY TYPE (Stoneware/Porcelain/Earthenware/Terracotta/Raku/Mid-Fire/Other), PRIMARY CONE (Cone 022…12, mặc định Cone 6), COLOR (WET) (Dark Brown), COLOR (FIRED) (Speckled Tan), SHRINKAGE (12%), MATERIAL COST (công tắc "Track cost for this clay" kèm ô giá/đơn vị), FOOD SAFE (công tắc), PHOTO (Library/Camera), NOTES. Id trường: nc-name, nc-brand, nc-range, nc-type, nc-cone, nc-wet, nc-fired, nc-shrink, nc-track.
- Thẻ clay trong danh sách: icon, tên, loại, nhãn cone. Bấm thẻ mở sheet sửa, cuối sheet có nút đỏ **Delete Clay** → xác nhận `Delete "<tên>"?` "This removes the clay from your library. Pieces that use it keep their clay body name."

## Glaze (`#glazes`)
- Nút + (tròn xanh) → menu: **Log Test Tile**, **Log Individual Glaze**. Cạnh nút + có nút đổi cách hiển thị (lưới/danh sách).
- Tab chính: Individual / Combinations / Test Tiles; trong Test Tiles có tab con Feed / Favorites / Clay Body. Có nút Filters (phễu).
- Sheet "New Glaze": NAME (e.g. Malcolm Davis Shino), BRAND (Amaco, Coyote…), GLAZE CODE (Optional), FIRING RANGE (Cone 06–6), PRIMARY CONE (mặc định Cone 6), FOOD SAFE (công tắc, mặc định "Not Food Safe"), TAGS (ô nhập + nút +, ví dụ runny, matte, speckled), **RECIPE** (thu gọn được; "No recipe components yet. Tap below to add."; nút "Add Ingredient" mở dòng: chọn "Select material…" hoặc nút "Custom", ô số lượng `ng-amt`, đơn vị g/kg/lb/oz/wt%), PHOTO, NOTES.
- Thẻ glaze trong danh sách: ảnh, tên, nhãn **Matches Studio** (khi cone khớp kiln), nhãn "0 uses", menu ⇕ với **Open** / **Delete** (hộp "Delete Glaze?": "Are you sure you want to delete "<tên>"? This cannot be undone."; nếu đang dùng thì cảnh báo xóa khỏi mọi project và combo).
- Màn chi tiết `#glaze/<id>`: Edit, tên, cone, nhãn (Cone 6, Not Food Safe, tên kiln), RECIPE (xổ ra), RESULTS ("Add Result Photo"), TEST TILES ("No test tiles use this glaze yet. Add one from Glazes › Test Tiles."), NOTES, USAGE HISTORY ("This glaze hasn't been used on any pieces yet."). Chế độ Edit thêm danh sách cone và các trường, nhưng không có nút xóa; xóa chỉ ở menu của thẻ.

## Test Tile (`Log Test Tile`)
- Sheet "New Test Tile": PHOTOS* (0/4, bắt buộc; "The feed shows the first two photos. All of them show when the tile is opened."), GLAZE LAYERS (+ Add Glaze; "No glazes added yet"), CLAY BODY (Select… + nút +), FIRING: Kiln (tự điền "ZZ-TEST kiln · Cone 6"), Cone, Atmosphere (Oxidation…), Fired (ngày), RATING (5 sao), NAME (Optional, e.g. Ivy over Smoke), NOTES (Thickness, breaking, how it moved…). Chú: "Add at least one photo to save." → **Save bị khóa nếu chưa có ảnh**. Chưa tạo test tile vì cần tải ảnh lên.

## Còn thiếu (sau Bổ sung 1; phần lớn đã làm ở Bổ sung 2)
Xem "Còn thiếu" ở cuối file để biết danh sách cập nhật.

---

# Bổ sung 2: các phần trước chưa làm được (đã làm, rồi xóa sạch)

Dữ liệu thử: 1 kiln, 1 clay, 2 glaze (A, B), 1 piece, 1 test tile (ảnh 400x400 tự sinh bằng canvas). Đã xóa hết; kiểm tra lại Kilns, Clays, Glazes, Test Tiles, Projects đều trống.
Lưu ý: mã web ghi "soft delete" (đặt `deleted_at`, không xóa hẳn, `views/test-tiles.js` dòng 531), nên trên Supabase của tài khoản vẫn có thể còn các dòng đã đánh dấu xóa.

## Thêm glaze vào piece (`#project/<id>` → nút + ở mục GLAZES)
- Sheet "Add Glaze": nút trái Cancel (sau lần thêm đầu thành **Skip**), "Add & Next", "Add". Dòng **Glaze** là dropdown tùy biến (không phải `<select>`) liệt kê glaze trong thư viện; nút "Add New Glaze" tạo nhanh.
- Chọn Dip/Pour → ô **Hold Time** (3 sec, nút − và +). Chọn Brush/Spray/Top Coat/Bottom Coat → ô **Coats** (số lớp, mặc định 1). Các chip Where/Method, ô Glaze notes, ô Result (after firing), RESULT PHOTO.
- "Add & Next" lưu lớp và hiện thông báo xanh: "Added: <tên> / Layer 1 saved. Add another layer below or tap Skip to finish." rồi nhập lớp kế tiếp.
- Hiệu ứng phụ quan sát được: thêm glaze lần đầu **tự chuyển giai đoạn của piece sang Glazing** (timeline thêm dòng "Glazing" cùng ngày) và **tự điền Kiln** của piece theo kiln trong tài khoản.
- Mục GLAZES trên piece hiển thị thẻ: "#1 <tên> / Dec 2 / Dip · 3 sec · Outside", "#2 <tên> / Dec 2 / Brush · 1 coat · Outside".

## Combinations (`#glazes` → tab Combinations)
- Tự phát hiện: piece có 2 lớp men tạo ngay một thẻ "ZZ-TEST glaze A → ZZ-TEST glaze B", dòng "1 project", hai nhãn "#1 …", "#2 …", ô ảnh dạng icon lớp, nút ✕ ẩn thẻ (lưu `pp_hidden_combo_ids`). Ô tìm "Search combinations…".

## Test Tiles
- Bấm vùng "Add Photo" mở menu nhỏ: **Photo Library**, **Take Photo**. Ảnh vào thì ô đếm thành 1/4, Save sáng lên. Mỗi ảnh có chấm tròn ở góc (chọn/xóa).
- **Add Glaze Layer** (sheet con trong test tile): GLAZE (dropdown), APPLICATION (Location + Method), TIMING (Hold Time), NOTES ("Application notes…"); Cancel / Add & Next / Add. Lớp hiện trong tile dưới dạng thẻ có số 1 và nút ✕, dòng phụ "Dip · 3 sec · Outside".
- Lưu xong: thông báo nổi "Test tile added".
- Tab **Feed**: thẻ vuông lớn, ảnh chiếm nền, tiêu đề tự đặt "<glaze> · 3s dip", nhãn "Cone 6".
- Tab **Favorites** trống: "No favorites yet / Tap the heart on a test tile to save it here."
- Tab **Clay Body**: nhóm theo đất, nhóm không đất tên "No clay body", kèm số lượng.
- Chi tiết tile (sheet "Test Tile"): Close, nút tim (yêu thích), menu ⋯ (**Edit**, **Delete**); ảnh lớn, tiêu đề, GLAZE LAYERS, Cone, Atmosphere (Oxidation), Fired (ngày). Xóa → "Delete this test tile? Its photos are deleted too. This can't be undone." (nút "Delete Test Tile").

## Next Step (nút trên piece)
Sheet "Next Step": Cancel / **Move**; tên piece và chuyển giai đoạn "Glazing > Firing Kiln"; MOVE TO STAGE (Move to: Firing Kiln); FIRING DETAILS: Studio (icon thông tin), Kiln (chọn), Cone, Kiln Type (Not set), chú thích "Cone and kiln type are saved with this firing and shown on the project detail."; KILN PLACEMENT (Kiln name…, Shelf / tray number…, "Record where this piece is placed in the kiln."); PLACEMENT PHOTO (Add from Library / Take Photo); DETAILS. Tớ chỉ mở rồi Cancel, không bấm Move.

## Share (nút trên piece)
- Bấm Share → menu có một mục **Share to Community**.
- Lần đầu: hộp "Set Up Your Profile" (2 bước, chấm tiến trình): ô **Display Name**, lựa chọn "Stay anonymous as "A potter"", ghi chú "You can always change this later in your profile settings.", nút Continue. Tớ **dừng và Cancel ở đây** vì bước này tạo hồ sơ công khai. Chưa xem form soạn bài và nút đăng.

## Studio
- `#studio`: tab "Search by Name" / "Enter Code". Gõ "pottery" ra 2 kết quả (thẻ có tên, mũi tên). Tab Enter Code: ô "Enter studio code" + nút "Look Up". Tớ không bấm vào studio nào, không tham gia.
- Mạng: mỗi lần gõ gọi `POST https://<project>.supabase.co/rest/v1/rpc/search_studios` → HTTP 200 (xác nhận bằng read_network_requests). Header và thân yêu cầu không xem được qua công cụ này.

## Community khi đã đăng nhập nhưng chưa tham gia
`ud_app_identity.community_opted_in = false`, chưa có tên hiển thị. `#community` hiện màn chặn: biểu tượng, "Pottery Community", mô tả, 4 dấu tick ("Browse posts from potters everywhere", "Share your finished pieces and glaze combos", "Bookmark results you want to try", "Your local data stays private"), nút **Get Started** (`screenshots/desktop-community-loggedin.jpg`). Màn này không gọi API.

## Mobile 375px (chưa đăng nhập, trình duyệt thứ hai)
Sidebar thành thanh trên (nút menu + chữ Pottery Pal). Đăng nhập và Community đều xếp một cột, nút bo tròn lớn (`screenshots/mobile-375-login.jpg`). Theme theo hệ thống (bản này sáng, tài khoản thử tối).

## Tham gia Community và form đăng bài (đã chạy thử, không đăng gì)
Cậu đồng ý tạo hồ sơ. Luồng: Get Started → hộp "Set Up Your Profile" (bước 1/2: ô Display Name hoặc chọn "Stay anonymous as "A potter""; Continue) → "You're All Set!" (bước 2/2, hiện "You'll appear as A potter") → nút **Join the Community**. Tớ chọn ẩn danh. Sau đó `#community` có 4 nút góc phải: hồ sơ, chuông (hoạt động), **+**, biểu tượng lưới (chưa bấm, chưa rõ chức năng), làm mới.
Nút **+** mở menu 3 mục:
- **Create a Post** (form bài piece): PHOTOS* (0/4; nút Camera, Library), PIECE NAME (tùy chọn), GLAZE LAYERS* (nút Add Glaze Layer), CLAY BODY* (ô "Stoneware…" + nút +), FIRING (Kiln: "Create a Kiln"; Cone mặc định Cone 6), (mục chọn màu cuối chỉ suy từ dòng nhắc "Choose a final color", chưa nhìn thấy ô nhập), FORM (tùy chọn, ví dụ Mug), FORMING METHOD (select, mặc định None), CAPTION ("Tell others about this piece…"), POST TO (3 nút: Both / Community / Studio; Both = "Visible to everyone and shown in your studio feed"), DISPLAY NAME (tùy chọn, mặc định "A potter"), khung nhắc điều kiện chưa đủ ("Add at least one photo / glaze layer / clay body / Choose a final color"), PREVIEW (hiện tên, chip Cone). Nút Post bị khóa tới khi đủ 4 điều kiện.
- **Share a Project or Collection**: chọn từ piece/collection có sẵn.
- **Write a Post**: hộp "New Post": ô "WHAT'S ON YOUR MIND?", ghi chú "Share a thought, question, or tip with your studio or the wider community.", Post to (Both/…), "Visible to everyone and shown in your studio feed", nút Post.
Tớ đã Cancel cả hai form. Không đăng bài nào.

## Bài đăng và hồ sơ người khác (chỉ xem; chưa thích/lưu/bình luận/theo dõi)
- `#community-post/<id>`: thanh trên (Back, tiêu đề bài, nút tim, nút bookmark); hàng tác giả (avatar, tên, thời gian, mũi tên mở hồ sơ); ảnh lớn; chip (màu, đất, hình thức, cone, lớp men có số thứ tự); số tim/bình luận; thanh dưới cố định: ô "Add a comment…" + nút gửi.
- `#community-profile/<id>`: Back, tên, avatar tròn, 3 số (Posts, Followers, Following), nút **Follow**, dòng "Joined <tháng năm>", hai tab (lưới / danh sách), lưới ảnh 3 cột kèm số tim và bình luận.
- Không lưu ảnh chụp hai màn này (ảnh và tên của người khác).
- Thích, lưu, bình luận, theo dõi: không bấm vì là hành động công khai lên bài người khác.

## Request ghi (đã bắt)
Xem `api.md` mục "Thao tác ghi đã bắt". Thêm component và clay cost đều POST upsert; xóa là PATCH `deleted_at`.

## Clay Costs (`#clay-costs`) và Glaze Components (`#glaze-components`)
- Glaze Components: ô tìm, danh sách vật liệu theo nhóm (Boron Sources, Silica & Alumina, …) có công tắc bật/tắt; nút "+ Component" mở "Add Component" (Name, Category mặc định Other). Mục tự thêm có nhãn Custom và nút thùng rác → hộp "Delete …? It will no longer appear in the ingredient list. Existing recipes keep it."
- Clay Costs: rỗng thì "No Clay Costs"; "+ Cost" mở "Add Clay Cost" (chọn clay từ thư viện hoặc gõ tên, Cost $ per lb/kg). Mở một dòng: "Edit Clay Cost" kèm "Delete Cost".

## Còn thiếu
Mã studio thật, tính năng Pro đã mở khóa (collection, sửa giai đoạn: cột đã có từ mã nhưng chưa chạy), ảnh mobile cho các màn sau đăng nhập (Chrome của tài khoản thử không đổi được viewport; trình duyệt thứ hai chưa đăng nhập), cột của `ud_defect_observations`.
