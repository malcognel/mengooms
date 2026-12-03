# So sánh clone với bản gốc (2026-12-02, cập nhật 2026-12-03)

**Cách làm:** so tĩnh bằng script, không chạy bản gốc cạnh clone. Nguồn bản gốc: `scrape/src/js/**` và `scrape/design-tokens.md`. Script quét: tiêu đề sheet, nhãn menu, toast, confirm/alert, và chuỗi chữ hiển thị (bỏ qua Community, Studio, Paywall, Sync, Import Test Tiles).
**Giới hạn:** chỉ bắt được chữ khác hoặc thiếu. Không đo được khoảng cách, màu thật trên màn hình, hay hành vi. Một số chuỗi "thiếu" chỉ khác cách viết.

## 1. Khớp (đã kiểm)
| Hạng mục | Kết quả |
|---|---|
| Token màu sáng và tối (`tokens.css` so `design-tokens.md`) | Khớp từng giá trị: nền, bề mặt, accent, terracotta, cobalt, sage, viền, chữ, fill, backdrop |
| Bán kính, bóng, font | Khớp (`--radius` 12, `--radius-sm` 8, `--shadow`, `--shadow-md`, font hệ thống) |
| Route đơn người dùng | Có đủ: projects, project, collection, new/edit project/collection, glazes, glaze, clays, glaze-components, clay-costs, kilns, edit-stages, settings, login |
| Toast gốc | Không thiếu toast nào |
| Helpful Tips | Đủ 11 trang như gốc |

## 2. Khác có chủ ý (nội bộ, một người dùng)
- Community, Studio, Studio Updates: Community chỉ là trang tạm; Studio chưa làm.
- Pro/Paywall, đồng bộ cloud, link đánh giá App Store/Google Play, Privacy/Terms, "Hide Help Button".
- Mặc định sau đăng nhập là `#projects` (bản gốc là `#community`).
- (2026-12-03) Nhãn "Wet Weight" / "WET WEIGHT" đổi thành "Weight" / "WEIGHT" ở form món, trang dự án, Collection, vì cân nặng nhập được kiểu Wet hoặc Fired (hàng "Weighed"). Thêm các ô không có ở bản gốc: Measured, Thickness, quai, Glaze area, MATERIAL COST, mục Piece size and weight và Glaze area formulas trong Glaze Usage Rules.
- (2026-12-03) Ngày hiện dạng dd/mm/yyyy (bản gốc theo ngôn ngữ máy, ví dụ "Dec 3, 2026"). Món mới mặc định cm và kg (bản gốc in và lb), nút chọn đơn vị xếp cm/kg trước. Add Glaze Layer xếp lại Location (All Over, Inside, Outside, Rim, Foot, Top Half, Bottom Half) và Method (Brush, Dip, Spray, Pour, Top Coat, Bottom Coat), mặc định All Over và Brush (bản gốc Outside và Dip). Thêm Settings > Firing Costs và các dòng Bisque firing, Glaze firing trong MATERIAL COST (bản gốc không có).

## 3. Thiếu thật (đơn người dùng), xếp theo ảnh hưởng
| # | Thiếu | Ở bản gốc | Ghi chú |
|---|---|---|---|
| 1 | **Import Test Tiles** (menu + sheet + "Import Complete") | `test-tile-import.js`, `glazes.js` | Tính năng chưa làm |
| 2 | **Reposition photo / crop** (kéo, zoom) | `crop.js`, `project-detail.js`, `collection-detail.js` | Chưa làm |
| 3 | **Kiln Info**: nút giải thích trong sheet giai đoạn nung | `stage-sheets.js:239` | Clone không có |
| 4 | Gợi ý chân mục ở sheet giai đoạn: vị trí đặt trong lò, giá bán, kết quả men, "Backdate placement", "Or type shelf name…", "Placed on shelf" | `stage-sheets.js` | Clone chỉ có vài câu, ngắn hơn |
| 5 | Hộp xác nhận xóa: gốc có thêm trường hợp "ảnh dự án đang làm ảnh đại diện của men", chữ "permanently deleted" | `projects.js:365-373` | Clone dùng một câu chung |
| 6 | "Project not found" khi mở id sai | `project-detail.js:12` | Clone chuyển về `#projects` |
| 7 | Chữ rỗng Clays: "Tap + to add your first clay body" | `library-views.js` | Clone: "Tap + Clay to add your first clay body." |
| 8 | Combine sheet: "Remove original projects", "The original projects will be kept alongside the collection." | `projects.js` | Clone dùng "pieces" |
| 9 | Thông báo lỗi ảnh: "Could not read that image.", "Could not download photo.", "Photo upload failed:" | `images.js` | Clone chưa có |
| 10 | "No enabled materials. Turn some on in Settings › Glaze Components, or use Custom." | `records.js` | Chưa thấy trong clone |

## 3b. Đã sửa chữ (2026-12-02)
Sửa theo chuỗi gốc: #4 (gợi ý chân mục ở sheet giai đoạn, trừ "Backdate placement" vì cần Studio), #5 (hộp xóa, gồm trường hợp ảnh đang làm ảnh men), #6 ("Project not found"), #7, #8, và các chuỗi "Piece" sang "Project" ở: Delete Project, Remove & Create/Convert to Project, Converted to project, hộp Remove Stage, sheet Combine, xóa lớp men. Thử trên trình duyệt: hộp xóa (list và detail), "Project not found", không lỗi mới. Chưa sửa: "Could not download photo." (clone không tải ảnh từ ngoài).

## 3c. Import Test Tiles (đã làm)
`js/views/test-tile-import.js` + mục "Import Test Tiles" trong menu Add của Glazes. Sheet có tìm kiếm, mục Suggested (tên có test/tile/sample/swatch), "Already imported", nút "Import N Test Tiles", hộp "Import Complete". Tile lấy id của món/piece nguồn nên import hai lần không nhân đôi; ảnh được sao chép (tối đa 4). Thử: bộ sưu tập 2 món, 1 piece, tìm kiếm, mở lại thấy "Already imported", không lỗi console. Bỏ có chủ ý: giới hạn gói Free, điều kiện "người dùng cũ" (menu hiện khi có nguồn để import), banner gợi ý ở tab Test Tiles.

## 3d. Crop ảnh (đã làm)
`js/ui/crop.js` + nút Reposition (icon crop, góc trên trái ảnh) ở Project và Collection khi đang Edit. Kéo để dời, cuộn chuột hoặc chụm hai ngón hoặc nút +/- để phóng (1-3), "Done" lưu `crop_offset_x/y` (đơn vị điểm, khung 360) và `crop_scale` vào ảnh. Mở lại trang vẫn áp khung đã lưu. Import Test Tiles cũng sao chép khung. Thử bằng sự kiện giả: kéo, cuộn, nút +, Done, lưu, tải lại. **Chưa thử:** chụm hai ngón thật trên cảm ứng.

## 3e. Kiln Info (đã làm)
Sheet Next Step của project, giai đoạn nung: hàng "Studio" có nút info mở hộp "Kiln Info" với chữ gốc. Thử trên trình duyệt: hộp hiện đúng chữ, không lỗi console. Giống bản gốc, chỉ có ở sheet project (không có ở sheet collection).

## 3f. Thông báo lỗi (đã làm)
`images.js`: "Could not read that image." và "Photo upload failed: …" khi lưu ảnh lỗi. `glaze-detail.js`: toast "No enabled materials. Turn some on in Settings › Glaze Components, or use Custom." khi menu chất liệu trống. Thử: hai lỗi ảnh bằng file giả và lưu giả lỗi, đúng chữ. **Chưa thử** toast chất liệu trống (cần tắt hết chất liệu, chỉ kiểm cú pháp).

## 3g. So màn 375px và desktop với ảnh gốc (2026-12-02)
- **Login 375px** (ảnh gốc 750px, tỉ lệ 2x): khớp kích thước. Nút Apple/Google cao ~51px, ô nhập ~46px, nút Sign In ~45px, lề 40px, tiêu đề cách đỉnh ~224px (gốc 224, clone 222). Khác: dòng chân trang ("Free accounts keep data in this browser only…" ở gốc; clone "Your data syncs to your account on every device you sign in on."), có chủ ý vì bản nội bộ.
- **Settings desktop 1600px:** cột nội dung rộng 760px, khớp ảnh gốc (đo lại từ ảnh).
- **Lỗi tìm ra và đã sửa:** (1) nút menu ở thanh trên và nút thu gọn sidebar có nền xám tròn vì `library.css` ghi đè `.icon-btn` (nay chỉ áp trong `.view`); (2) nhãn "Default Clay/Method" ở Settings bị xuống dòng vì dùng độ rộng nhãn 88px (nay như gốc, không cố định).
- **Tràn ngang ở 375px:** đo 10 màn (projects, glazes, clays, settings, kilns, glaze-components, clay-costs, edit-stages, new-project, community): không màn nào tràn, không nhãn nào bị cắt.
- **Chưa so được:** 5 ảnh desktop còn lại (clays, glazes, projects, community, settings đầy đủ) mới so Settings; không có ảnh 375px của màn nào ngoài login.

## 3h. So 3 ảnh desktop gốc còn lại (2026-12-02)
Cách làm: mở bản clone đang chạy trên GitHub Pages (`https://malcognel.github.io/mengooms/`) ở khung 1600x690, giao diện tối, sidebar thu gọn; đo vị trí bằng `getBoundingClientRect`, quy đổi ảnh gốc (941px) sang 1600px (hệ số 1,7).
- **Clays:** khung nội dung khớp (cột x=274, rộng 1120, tiêu đề, ô tìm, nút "Clay"). Lệch: chữ rỗng có dấu chấm cuối. Đã sửa.
- **Projects:** chữ khớp ("My Pieces", 11 chip lọc cùng thứ tự, "No pieces yet", "Tap + to track your first piece"; đọc từ cây trang). Chưa đo vị trí và kích thước.
- **Glazes, tab Test Tiles:** lệch 3 chỗ, đã sửa: (1) nút Add ở gốc là nút tròn cobalt chỉ có dấu +, clone là nút "+ Add" trắng; (2) tab Individual/Combinations/Test Tiles ở gốc là viên thuốc rộng vừa nội dung (~329px), tab chọn nền cobalt, clone kéo giãn hết cột; (3) bộ Feed/Favorites/Clay Body ở gốc gọn (~231px), clone kéo giãn.
- **Đã kiểm lại trên mã thật** sau khi đẩy lên Pages (commit `fa1859a`): tabs 329px, Feed/Favorites/Clay Body 231px, nút Add 34px, nút là `.gz-add-btn`. Chưa kiểm màu và bo góc từng chi tiết. Community chưa so (là trang tạm).
- **2026-12-03:** tab và Feed/Favorites/Clay Body đổi sang kích thước Moon (cậu chọn), nên không còn khớp 329px và 231px. Số đo mới (đợt 5, font DM Sans): tab 329x48px, Feed/Favorites/Clay Body 271x48px.

## 4. Lệch cách gọi "Piece" và "Project"
Bản gốc dùng cả hai (đếm chuỗi trong 5 file chính: gốc 100 "project" và 26 "piece"; clone 60 và 35). Ví dụ: gốc "Delete Project", "Converted to project", "Remove & Create Project"; clone "Delete Piece?", "Converted to piece", "Remove & Create Piece", "Remove & Convert to Piece". Menu "New Piece", "Filter Pieces", "Edit Piece" khớp. Cần quyết một quy ước hoặc đổi theo từng chuỗi gốc.

## 5. Chưa kiểm
- So hiển thị thật (pixel, khoảng cách) với trang gốc: chưa làm, bản gốc nằm ngoài mạng nội bộ nên không mở.
- Ảnh gốc dùng được chỉ có 6 cái trong `scrape/screenshots/` (1 ảnh 375px: login; 5 ảnh desktop). Thư mục `mobile ui` là ảnh app iPhone, không phải bản web.
- Các chuỗi chỉ sinh động (template ghép) có thể lọt khỏi script.
