# MENGOOMS: trạng thái dự án

Cập nhật: 2026-12-06 (mục chọn nhiều thẻ ở "Việc đã làm"), 2026-12-05 (mục cuối file); phần còn lại 2026-12-03. Nguồn số liệu: lệnh chạy trong phiên bảo trì cùng ngày (đếm file, `node --check`, Grep, chạy thử trong trình duyệt tích hợp).

## Mục tiêu và ràng buộc
- MENGOOMS là bản clone của app gốc (tên cũ Pottery Pal), viết bằng ES modules thuần, không bước build.
- **Ràng buộc cứng:** app chạy nội bộ, không kết nối ra ngoài khi chưa được chủ dự án xác nhận. Backend là bản giả chạy trong trình duyệt (IndexedDB).
- Tính năng nhiều người dùng (Community thật, Studio, đồng bộ cloud) làm sau. Pro/Paywall và link cửa hàng ứng dụng bỏ có chủ ý.

## Vị trí
- Thư mục gốc: `G:\My Drive\MENGOOMS` (đổi từ `gooms.men` ngày 2026-12-02).
- `clone\` mã nguồn app. `scrape\` bản gốc đã lưu (không sửa). `mobile ui\` ảnh app iPhone, không phải bản web.

## Cách chạy và thử
- Chạy: trong `clone\`, lệnh `python -m http.server 8765` (cấu hình có trong `.claude\launch.json`). Mở `http://localhost:8765/`.
- Mỗi cổng hoặc origin có IndexedDB riêng. Database tên `mengooms_clone`. Lần đầu phải Sign Up (backend giả, tài khoản lưu trong trình duyệt).
- Ép nạp lại module trong trình duyệt tích hợp: `fetch(path,{cache:'reload'})` rồi `location.reload()`. Không `import()` kèm `?x=` vì tạo bản module thứ hai.
- View ẩn vẫn nằm trong DOM: truy vấn phải giới hạn trong `#view-<tên>`.
- Dữ liệu thử đặt tên bắt đầu bằng `ZZ`, dọn sau khi thử. Dọn cả `pp_prefs` trong localStorage (Prefs lưu ở đó, xóa database không xóa nó).

## Tiến độ theo màn hình (đơn người dùng)
| Màn | Trạng thái |
|---|---|
| Login, Projects, Project/Collection (chi tiết, tạo, sửa), Next Step, Combine, Convert | Đã làm |
| Glazes (Individual, Combinations, Test Tiles), Glaze detail, Test Tile, Import Test Tiles | Đã làm |
| Clays, Clay Costs, Glaze Components, Edit Stages, Kilns, Settings, Helpful Tips | Đã làm |
| Crop ảnh (Reposition) ở Project và Collection | Đã làm |
| Community | Trang tạm "Coming later" |
| Studio, Studio Updates, Pro/Paywall, sync cloud | Chưa làm, có chủ ý |

Màn mặc định sau đăng nhập: `#projects` (hằng `LANDING` trong `js/core/router.js`). Bản gốc mặc định là `#community`.

## Kết quả kiểm 2026-12-02
- 44 file JS: 0 lỗi cú pháp, 0 lỗi import/export (script quét tĩnh).
- (Cập nhật 2026-12-02 tối) Có thêm đúng 1 chỗ gọi ra ngoài có chủ ý: `js/core/ai.js`, chỉ khi bấm Extract (ADR-006). Dòng dưới là kết quả quét trước khi thêm.
- Gọi ra ngoài: 0 `fetch`, 0 XHR, 0 WebSocket. Chỉ có 2 link ngoài trong `js/ui/shell.js` (App Store, Google Play, mở bằng thao tác của người dùng).
- Console không lỗi khi mở 13 route; 0 tràn ngang ở 375px trên 11 route.
- Luồng dữ liệu (tạo, đọc, mở chi tiết, xóa mềm) cho glaze, clay, project, stage, glaze application, collection, collection item, test tile: chạy đúng, dữ liệu `ZZ` đã dọn.

## Cập nhật 2026-12-03
- Thanh tab dưới cho điện thoại, giá VND hai dạng và giá theo gói, Fill with AI qua Cloudflare Worker (có tìm bằng từ khóa). Chi tiết trong `BAN-GIAO.md` mục "Phiên 2026-12-03" và `CHANGELOG_COMPACT.md`.
- Số file JS: 56, 0 lỗi cú pháp (node --check, 2026-12-03).

## Cập nhật 2026-12-03 (Moon đợt 4)
- Segmented, tab Glazes, ô nhập, menu, alert đã theo Moon (thông số từ gói npm Moon, xem CHANGELOG). Figma vẫn bị giới hạn gói Starter.
- Tab Glazes và bộ Feed/Favorites/Clay Body không còn khớp số đo ảnh gốc (cậu đã chọn theo Moon).
- Moon đợt 5 (cùng ngày): font DM Sans cục bộ (`fonts/`), cỡ chữ và bo góc theo thang Moon ở mọi file CSS, sheet bo 12px. Đã kiểm trên Pages bằng tài khoản thử (xem CHANGELOG). Chip đã theo Moon (cùng ngày, commit a94e081). Alert đã kiểm trong lần xóa thật. Moon không còn việc dở đã biết; chỉ còn xem trên iPhone thật.

## Cập nhật 2026-12-03 (Clay Library: High/Low fire)
- Clay Library có lọc High fire / Low fire, sắp xếp theo nhiệt độ nung, badge trên thẻ. Logic ở `js/data/firing.js` (bảng cone Orton 60 ºC/h, ranh giới 1155 ºC). Chi tiết trong CHANGELOG.
- Giới hạn: đất không ghi FIRING RANGE thì dựa vào PRIMARY CONE, mà form New Clay mặc định Cone 6, nên đất thấp lửa không ghi range sẽ bị xếp High fire.

- (2026-12-03) Edit Clay có mục MATERIAL COST để sửa giá; đổi tên đất giữ liên kết giá. Xem CHANGELOG.

- (2026-12-03) Ô giá, giá bán, tỉ giá đọc được dạng "500.000" và "12,5" (`Money.parse`). Xem CHANGELOG.

- (2026-12-03) Giá men (cả ml/L) và ước lượng lượng men theo cách tráng, quy tắc sửa trong Settings. Chưa làm cho Collection. Xem CHANGELOG.

- (2026-12-03) Trang dự án có MATERIAL COST tách dòng (clay, từng lớp men, tổng, lợi nhuận); ô số nhận dấu phẩy thập phân. Chưa làm cho Collection.

- (2026-12-03) FORM là menu 5 nhóm, 24 dạng; diện tích men tính theo nhóm hình dáng; có ô Glaze area nhập tay. Xem CHANGELOG.

- (2026-12-03) Dropdown (menu và select) từ 7 mục có ô tìm. Chưa thử iPhone thật. Xem CHANGELOG.

- (2026-12-03) Settings > Forms sửa được danh sách form. Lỗi thanh quay lại che tiêu đề trang con trên điện thoại đã sửa (c7cc8a3).
- Số file JS cuối phiên 2026-12-03 (tối): 64, 0 lỗi cú pháp (node --check). Thêm `js/data/piece-cost.js`, `js/ui/shape-fields.js`.

- (2026-12-03) Diện tích men tính theo món rỗng (bản 2, quy tắc của cậu), lượng men mặc định mới, ô độ dày thành, đế, quai ở New/Edit Piece. Xem CHANGELOG.
- (2026-12-03) Kích thước nhập được theo sau nung (Measured: Wet / Fired), quy về ướt theo độ co của đất.
- (2026-12-03) Collection có MATERIAL COST; cân nặng Wet/Fired; số hình học sửa trong Settings. Cần cậu điền "Weight lost wet → fired" nếu cân sau nung.
- (2026-12-03) Hệ số công thức diện tích theo hình dáng sửa được trong Settings > Glaze Usage Rules (mục Glaze area formulas). Có mục "Ví dụ tính từng bước" (tiếng Việt), tính lại theo số đang gõ.
- (2026-12-03) Test Tile và sheet Add Glaze Layer có nút bút chì sửa từng lớp men đã thêm.
- (2026-12-03) Giá men hiện theo ₫/ml hoặc ₫/g; badge giá trên thẻ Glaze Library; bấm thẻ men mở popup Edit Glaze. Chưa thử Save thật khi đăng nhập.
- (2026-12-03) Ngày dd/mm/yyyy; mặc định cm, kg; xếp lại Location và Method (mặc định All Over, Brush); Settings > Firing Costs (giá nung thuê theo D × R × C × hệ số, cộng vào MATERIAL COST). Số file JS: 66, 0 lỗi cú pháp.
- (2026-12-03) Giá nung thuê đủ theo bảng của tiệm: Collection chọn cách nung (lẻ, đủ vỉ cao không đều hoặc đều, nguyên lò nhỏ/lớn), charm theo số lượng, cảnh báo 35 cm và 4 kg; mọi số và bảng giá vỉ sửa ở Settings > Firing Costs. Chưa xem ô FIRING trên Collection thật.
- (2026-12-03) Album ảnh cho men, đất, món: chọn ảnh bìa, ảnh hover (đổi khi rê chuột lên thẻ), bấm ảnh xem album (ADR-009, `js/ui/album.js`). Số file JS: 67, 0 lỗi cú pháp. Chưa thử Save thật khi đăng nhập.

## Cập nhật 2026-12-03 (tối)
**Chốt phiên 2026-12-03 (tối), đã đẩy GitHub tới de2c55d** (70 file JS, 0 lỗi cú pháp). Phiên này: icon Glazes/Clays và icon đầu mục Settings (Phosphor); popup sửa lớp men nhỏ gọn; màu chủ đạo #5a636c, nền trang #f5f5f5, thẻ trắng; nút X xóa ảnh có confirm và Undo, kéo thả thứ tự mọi album, confirm cho mọi chức năng xóa; bỏ ô AI keywords; PWA cho iPhone; sửa đăng nhập Drive, ẩn tạo tài khoản khi máy trống, logo, nút Reload app; About lên đầu Settings; bộ lọc và sort giá cho Clay Library; nút sort cho My Pieces, Glazes (Individual, Combinations, Test Tiles); icon đầu dòng menu + của Glaze Library; trang chi tiết men có album PHOTOS luôn hiện (nút Save photos), giá COST /50 ml, ẩn RESULTS khi có album; nút thao tác thẻ là ba vòng tròn rỗng ở góc trên phải; dán ảnh Ctrl+V vào album. Chi tiết từng dòng: `docs/state/CHANGELOG_COMPACT.md`.
Chưa kiểm trên giao diện thật (cậu thử khi đăng nhập): icon Settings, bộ lọc Clay, sort các tab, kéo thả và X/Undo trên dữ liệu thật, album và Save photos trên trang chi tiết men, dán ảnh Ctrl+V, căn icon menu +, vị trí nút ba vòng tròn, PWA và đăng nhập Drive trên iPhone, Reload app trên iPhone. Cột `sort_order` chưa xác nhận với backend thật (mock nhận mọi cột). Undo chỉ nhớ lần xóa cuối. Kéo thả cảm ứng chưa thử trên máy thật. Album của món đã nhận dán Ctrl+V (2026-12-03), chưa thử khi đăng nhập. Sort Test Tiles ở chế độ Clay Body chỉ đổi trong từng nhóm.

## Cập nhật 2026-12-04
- Đã làm: Duplicate mọi thẻ, dán ảnh mọi chỗ, List/Cards/Feed (Feed ẩn <900px), ảnh nét, Method thẻ icon + 5 method mới, thumbnail chọn men và thẻ glaze, lightbox carousel. Chi tiết ở CHANGELOG_COMPACT.md.
- Chưa kiểm trên giao diện thật. Việc tiếp theo: cậu thử và báo lỗi; quyết nhãn "Feed"/"Large"; thêm nút 1-2-3-4-X cho số lớp nếu muốn.

## Việc tiếp theo (đề xuất, theo thứ tự)
00. (Xong 2026-12-03) Cache busting: script push gắn `?v=<băm>` vào import. Cậu tự kiểm khi đăng nhập: Save album, Edit Glaze, ô FIRING của Collection, phí nung trên dự án.
0. Đọc `../../BAN-GIAO.md` trước (cách tiếp tục sau khi /clear, quy ước GitHub).
1. (Mới, 2026-12-03) Cậu xem trên iPhone thật: font, ô select có mở menu tìm hay bánh xe gốc, bảng MATERIAL COST, trang Forms.
2. (Xong 2026-12-03, c7cc8a3) Thanh "← Settings" che tiêu đề trang con trên điện thoại: bỏ bù 53px thừa trong `css/base.css`. Đã kiểm 7 trang con thật trên localhost ở 375px. Chưa xem trên iPhone thật.
3. (Xong 2026-12-03) MATERIAL COST và ước lượng men cho Collection.
4. (Xong 2026-12-03) Số mặc định Glaze Usage Rules theo bảng của cậu; ô độ dày, quai, Wet/Fired có ở mọi chỗ sửa (New/Edit, sửa trực tiếp trang dự án và Collection).
4b. (Mới) Cậu điền "Weight lost wet → fired" nếu cân sau nung; cân miếng mộc 5×5 cm để chỉnh g/100 cm² cho cách tráng hay dùng.
5. Đã so clays, glazes (tab Test Tiles), projects (xem mục 3h trong `SO-SANH-VOI-BAN-GOC.md`). Còn lại: Community (chỉ là trang tạm), và các màn khác không có ảnh gốc.
6. Thử cảm ứng thật cho Crop (chụm hai ngón) và toast "No enabled materials" (chỉ mới kiểm cú pháp).
7. Làm thật Studio và Community khi cậu quyết định thêm người dùng.
8. Đã gỡ 10 export không ai dùng (2026-12-02). Đã gỡ nốt 26 export chỉ dùng nội bộ ngày 2026-12-03 (giữ `$`, `$$`, `el` ở dom.js). Đã gỡ 3 import thừa (displayPhoto, tileLayers, tilePhotos) ngày 2026-12-02; `Records` ở library.js và `FORMING_METHODS` ở settings.js có dùng nên giữ (ghi chú cũ sai).

## Bẫy đã gặp
- Lỗi console "does not provide an export named …" ngay sau khi sửa code là do cache module cũ, không phải lỗi thật. Nạp lại cứng.
- Đổi tên database IndexedDB làm dữ liệu cũ không hiện (cái cũ `pottery_pal_clone` vẫn nằm trong trình duyệt).
- Server cũ chạy ở đường dẫn trước khi đổi tên thư mục sẽ trả 404; chạy lại ở `clone\`.

## Việc chưa kiểm
- Hiển thị pixel với bản gốc (không mở bản gốc trên mạng). Chỉ có 6 ảnh gốc trong `scrape\screenshots\`.
- (Xong 2026-12-03) Hai chỗ gán `innerHTML` không qua `esc()`: `js/ui/lightbox.js` (`urls[i]`, có thể là chuỗi `https:`/`data:` lấy nguyên từ dữ liệu, có rủi ro thật) và `js/views/clays.js` (ảnh xem trước `blob:`, vốn an toàn). Đã bọc `esc()` cả hai. 7 chỗ `src="${…preview}"` khác là `blob:` nên giữ nguyên. Chưa mở lightbox trong trình duyệt sau khi sửa.
- (2026-12-03) Bảng nhà cung cấp (nhiều link mua, giá theo gói, giá quy đổi) cho đất và men ở New/Edit Clay, New/Edit Glaze (`js/ui/suppliers.js`). Chưa có ở trang men (`glaze-detail`) và Collection; chưa xem giao diện.

## Cập nhật 2026-12-05
- Excel (.xlsx tự viết, không thư viện): Export, Import, mẫu cho My Pieces (món, collection), Glazes Individual, Clays, Test Tiles; import luôn tạo mới, có bảng xem trước và bảng kết quả từng dòng; ô glaze/clay có dropdown từ kho. Mã: `js/core/xlsx.js`, `js/data/excel-io.js`, `js/ui/excel-ui.js`. Chưa thử mở bằng Excel thật.
- Thẻ Test Tile hiện đủ lớp men; form Test Tile: Name lên đầu, thumbnail từng lớp men, nút Duplicate lớp men.
- Đổi tên nhanh trên thẻ (`js/ui/quick-rename.js`) ở My Pieces, Glazes, Combinations, Clays, Test Tiles; đổi tên clay/glaze kéo theo dữ liệu liên quan. Popup Edit Clay/Glaze và trang chi tiết men cũng kéo theo (`js/data/rename-cascade.js`).
- Thumbnail ở mục xem (chi tiết Test Tile, Combination, Added Glazes, Next Step, chi tiết món/collection, Clay Costs): `matThumb`, `glazeThumbSlot`, `fillGlazeThumbs` trong `js/ui/mat-chips.js`.
- Việc tiếp theo: cậu thử giao diện thật trên Pages (nạp lại cứng) và mở file xuất bằng Excel thật; báo lỗi nếu có.
- (2026-12-05) Thẻ Test Tile Feed: một ảnh, hover đổi ảnh, bấm mở album (như Clay/Glaze). Chưa thử giao diện thật.
- (2026-12-05) Thẻ Test Tile hiện đủ mọi lớp men (không gộp lớp trùng); carousel ảnh chi tiết tile có mũi tên; icon method trước dòng chi tiết lớp men (chi tiết/form Test Tile, Added Glazes ở sheet thêm men và Stage). Chưa thử giao diện thật.

- (2026-12-05, đã đẩy GitHub tới 506dab0) Popup sửa nhanh món (bấm thẻ My Pieces; ⋯ có View Details; thêm cân, kích thước, độ dày, quai, Glazes có thumbnail, kéo thả, Duplicate); kéo thả và Duplicate lớp men ở Added Glazes; icon method trước dòng lớp men ở mọi màn; carousel ảnh Test Tile; Est. capacity (dung tích ước tính, hệ số hình dáng là giả định) cạnh Est. fired ở trang món; **nhà cung cấp nung** (Settings › Firing Costs › Provider: mỗi nhà một bộ giá đầy đủ; món, collection và từng item chọn nhà; không chọn thì dùng nhà mặc định); **Single firing** theo món (`single_fire`) và theo nhà, bỏ dòng Bisque firing; **chọn nhiều thẻ** ở My Pieces (+ › Select Multiple, Actions: firing, nhà nung, Add Glaze to all, Combine, Delete). Chưa thử giao diện thật.
- Việc tiếp theo: cậu thử trên Pages (nạp lại cứng): tạo thêm một nhà nung, chọn nhà cho món, bật Single firing, chọn nhiều thẻ rồi Actions. Chưa làm: Single firing riêng từng item của collection, đổi stage hàng loạt, hàng giá vỉ gõ dở bị bỏ khi chuyển nhà.

- (2026-12-06) Sửa hộp "Discard changes?" thừa ở popup sửa nhanh My Pieces sau thao tác men (`overlay.js`, `piece-quick-edit.js`). Chưa thử giao diện thật.

- (2026-12-06) Chọn nhiều thẻ ở My Pieces, Glazes (Individual), Clays, Test Tiles: kéo khung, nhấn giữ trên cảm ứng, tick, thanh Actions ở header (Export selected, Delete, Change stage, firing...), Esc thoát, header dính, chuột phải = ⋯ hoặc Actions (`multi-select.js`, `marquee-select.js`, `select-bar.js`, `context-menu.js`). Đã thử trên Pages (desktop và khung mobile), chưa thử điện thoại thật. Chưa có cho Combinations.

- (2026-12-12) Chọn nhiều thẻ cho Combinations (Hide selected). Chưa thử giao diện thật.
- (2026-12-12) Ungroup Collection (Edit) và Single firing cho collection, từng item. Chưa thử giao diện thật.
- (2026-12-12) Menu ⋯ thẻ My Pieces: Single firing on/off, Ungroup (collection). Chưa thử giao diện thật.
- (2026-12-12) CSS `.row + .row-btn { width: calc(100%% - 14px); }` trong `css/library.css`: sửa nút Reload app và các hàng nút lệch phải 14px trong Settings. Đo trên Pages thấy icon trùng cột chevron; chưa xác nhận trên iPhone (có thể cache cũ).
