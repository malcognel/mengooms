# MENGOOMS: bàn giao (đọc file này trước khi làm gì)

Cập nhật: 2026-12-12. Dùng khi cậu đã /clear và muốn tiếp tục sửa clone.

## Dự án là gì
- MENGOOMS: bản clone web của app gốc (tên cũ Pottery Pal), ES modules thuần, không bước build.
- Chạy nội bộ: backend giả trong trình duyệt (IndexedDB, database `mengooms_clone`). Không kết nối ra ngoài khi chưa được chủ dự án xác nhận.

## Vị trí
| Nơi | Đường dẫn hoặc link |
|---|---|
| Bản làm việc (nguồn sự thật) | `G:\My Drive\MENGOOMS\clone\` |
| Bản gốc đã lưu (không sửa) | `G:\My Drive\MENGOOMS\scrape\` |
| Ảnh app iPhone (không phải web) | `G:\My Drive\MENGOOMS\mobile ui\` |
| GitHub | https://github.com/malcognel/mengooms (nhánh `main`) |
| Trang đang chạy (GitHub Pages) | https://malcognel.github.io/mengooms/ |

Trên GitHub, nội dung `clone\` nằm ở gốc repo; `scrape/` và `mobile ui/` nằm cạnh. Repo có thêm `.nojekyll`. Hai thứ chỉ có ở Drive: `.claude/launch.json` và `.claude/skills/`.

## Skill
- `tiep-tuc-mengooms`: bắt đầu phiên mới, tiếp tục sửa.
- `ket-thuc-mengooms`: chốt phiên trước khi /clear (kiểm, ghi tài liệu, đẩy GitHub, kiểm Pages). Gõ "/ket-thuc-mengooms".
- `bao-tri-mengooms`: rà soát, nén, dọn.

## Đọc theo thứ tự
1. File này.
2. `docs/state/PROJECT_STATE.md`: tiến độ, việc tiếp theo, bẫy.
3. `SO-SANH-VOI-BAN-GOC.md`: bảng lệch so với bản gốc (mục 3h là lần so mới nhất).
4. `docs/state/CHANGELOG_COMPACT.md`, `DECISIONS.md`, `ARCHITECTURE_MAP.md` khi cần.

## Quy tắc cậu đã đặt (giữ nguyên)
- Không kết nối ra ngoài, không gửi dữ liệu đi khi chưa hỏi. Pro/Paywall và Community/Studio thật làm sau.
- Sửa file có sẵn: sao lưu trước vào `docs/archive/backup-<việc>-<ngày>/`, ghi vào `CHANGELOG_COMPACT.md`.
- Không xóa file; nếu cần thì chuyển vào Thùng rác sau khi cậu đồng ý.
- **Quyền đẩy lên GitHub (cậu cho ngày 2026-12-02):** sau mỗi lần sửa file ở `clone\`, tớ tự chạy `tools\dong-bo-github.ps1` để đẩy lên `malcognel/mengooms` (nhánh `main`), không hỏi lại. Chỉ áp dụng cho repo này. Không đẩy gì khác ra ngoài. Máy có `git`, không có `gh`, và đã đăng nhập GitHub sẵn (push chạy không hỏi mật khẩu).
- **Ngoại lệ duy nhất (ADR-006, 2026-12-02):** nút Fill with AI gửi link, ảnh, ghi chú lên dịch vụ AI (Google Gemini, hoặc OpenAI) qua `server/ai-proxy.mjs`, chỉ khi bấm Extract. Chưa chạy thử thật. Xem `server/README.md`. Chỉ ở New Clay, New Glaze, New Test Tile; mở rộng phải hỏi cậu.
- Số liệu phải lấy từ lệnh hoặc file vừa đọc, không đoán.
- **Audit chéo (cậu yêu cầu 2026-12-03):** xong mỗi đợt sửa và đã tự kiểm, mời subagent `caveman:cavecrew-reviewer` (chỉ đọc, cục bộ) audit các file đã sửa trước khi ghi tài liệu và push. Sửa lỗi thật, bỏ ý kiến sai kèm lý do, báo cậu. Chi tiết ở `../CLAUDE.md`. Bỏ qua khi chỉ sửa chữ hoặc tài liệu.

## Cách xem và thử
- **Cách đang dùng được:** mở trang Pages ở trình duyệt tích hợp. Chỉ phản ánh mã đã đẩy lên GitHub, không có sửa mới ở Drive.
- **Thử mã ở Drive:** cậu tự chạy server, vì lệnh khởi động server từ phiên Claude từng bị hệ thống chặn:
  ```powershell
  python -m http.server 8765 --directory "G:\My Drive\MENGOOMS\clone"
  ```
  rồi mở `http://localhost:8765/`. Lần đầu phải Sign Up (tài khoản lưu trong trình duyệt).
- Mẹo đo giao diện: khung 1600x690, giao diện tối, sidebar thu gọn thì khớp ảnh gốc `scrape/screenshots/` (ảnh 941px, hệ số 1,7). Đo bằng `getBoundingClientRect`. Truy vấn view trong `#view-<tên>`.
- Cache module làm lỗi giả "does not provide an export": nạp lại cứng.

## Việc dở và việc nên làm tiếp
**2026-12-12 (menu ⋯ thẻ có Ungroup và Single firing, chưa thử giao diện thật):** `rowMenu` trong `js/views/projects.js`. Ungroup chạy qua `ungroupCollectionById` (collection-detail.js). Còn dở: Single firing chọn nhiều (bulk) chưa xóa cài riêng của item.
**2026-12-12 (Ungroup + Single firing cho collection, chưa thử giao diện thật):** `js/views/collection-detail.js`. Edit › "Ungroup Collection" tách hết món thành project lẻ (ảnh, men, nhà nung, Single firing được copy; ảnh, ghi chú, stage của collection không copy). Single firing: công tắc cho cả collection (trong MATERIAL COST) và từng item. Đã audit chéo. Ungroup chỉ có ở trang chi tiết, chưa có ở menu ⋯ thẻ. Cậu thử: collection thử, bật Single firing, xem phí nung; Ungroup một collection nháp.
**2026-12-12 (chọn nhiều cho Combinations, chưa thử giao diện thật):** `js/views/glazes.js` (`comboSelect`), `js/ui/multi-select.js` (`extraItems`). Actions chỉ có "Hide selected". Đã audit chéo. Còn chưa có chọn nhiều ở Kilns/Admin/Backups. Cậu thử: tab Combinations, + › Select Multiple, chọn vài thẻ, Actions › Hide selected.
**2026-12-12 (căn nút Reload app, chưa xác nhận trên iPhone):** `css/library.css` thêm `.row + .row-btn { width: calc(100% - 14px); }` vì `.row + .row` có `margin-left:14px` còn `.row-btn` rộng 100% nên tràn phải. Đo trên Pages (khung 375) icon nút trùng cột chevron của các hàng link. Nếu cậu vẫn thấy lệch: xóa cache/đóng hẳn PWA rồi tải lại, hoặc gửi ảnh mới.
**2026-12-06 (chọn nhiều thẻ, đã thử trên Pages bằng trình duyệt tích hợp, chưa thử điện thoại thật):** `js/ui/marquee-select.js`, `multi-select.js`, `select-bar.js`, `context-menu.js`. Áp dụng cho My Pieces, Glazes (Individual), Clays, Test Tiles.
- Chọn: kéo khung bằng chuột (Ctrl/Cmd/Shift để thêm), hoặc nhấn giữ ~0,45 giây trên cảm ứng rồi chạm các thẻ khác. Nút tick ở góc thẻ.
- Thanh "N selected / All / Actions" nằm ở góc phải header, header dính khi cuộn. Actions: Export selected (.xlsx), Delete; My Pieces còn Single firing, Bisque + glaze, Provider, Change stage, Add Glaze to all, Combine.
- Esc: hủy kéo, thoát chế độ chọn (sự kiện `app:escape` phát từ `overlay.js` khi không còn menu, hộp thoại, sheet).
- Chuột phải trên thẻ: mở menu ⋯ của thẻ; đang chọn thì mở Actions tại con trỏ (`context-menu.js`, gọi `initContextMenu()` trong `main.js`).
- Lưu ý kỹ thuật: import trần (side-effect) không được gắn `?v=` khi đẩy, nên module phải import có tên.
- Thao tác hàng loạt (Delete, đổi stage, firing) hiện toast tiến độ "Deleting 5/22…" vì chạy tuần tự (22 mục ~10 giây). Đã thử 20 mục: 20 lần ghi đủ.
- Chưa có: chọn trong Combinations, Single firing theo từng mục trong collection, chuột phải ở Kilns/Admin/Backups chưa thử. Chưa tái hiện được báo cáo "chọn 20 mà chỉ 4 thành công" (thử 22 mục thì ghi đủ 22).
- Chưa thử trên máy thật: Delete và đổi stage hàng loạt trên dữ liệu thật, nhấn giữ trên iPhone/Android.
**2026-12-06 (nút "Open full page" lên đầu popup Edit Piece/Collection và Edit Glaze, chưa thử giao diện thật):** Edit Clay không có nút này. Không audit chéo (chỉ đổi vị trí).
**2026-12-06 (sửa hộp "Discard changes?" thừa ở popup sửa nhanh My Pieces, chưa thử giao diện thật):** `openSheet` có `isDirty/editCount/setDirty`; `afterGlazeChange` trong `piece-quick-edit.js` giữ cờ dirty qua lần vẽ lại. Đã audit chéo. Cậu thử: thêm/xóa lớp men trong popup rồi bấm ra ngoài, phải đóng thẳng. Còn lại: Single firing riêng item collection, đổi stage hàng loạt.
**2026-12-05 (popup sửa nhanh My Pieces v2, chưa thử giao diện thật):** bấm thẻ mở popup có cân nặng, kích thước, độ dày/quai, danh sách men (sửa, nhân bản, xóa, kéo thả, thêm); `js/views/piece-quick-edit.js`. Collection chỉ có trường chung. Menu ⋯ có View Details. Đã sửa `convertWeight`. Biết: đóng popup sau khi thao tác men có thể hiện hộp "Discard changes?" thừa. Cậu thử và báo.
**2026-12-05 (popup sửa nhanh My Pieces, chưa thử giao diện thật):** bấm thẻ mở popup Edit Piece/Collection (`quickEdit` trong `js/views/projects.js`), trang chi tiết qua nút Open full page. Chip men trên thẻ hiện đủ mọi lớp. Đã audit chéo. Cậu thử: bấm thẻ, sửa, Save; bấm Enter khi focus nút Next.
**2026-12-05 (kéo thả lớp men + Done, chưa thử giao diện thật):** kéo thả đổi thứ tự lớp men ở Added Glazes (Add Glaze) và mục GLAZES (chi tiết món, collection); sheet Add Glaze có nút Done sau khi import test tile. Cần thử: lưới nhiều cột khi kéo (thẻ có thể nhảy ở biên), cảm ứng Android (giữ 350ms). Đã audit chéo.
**2026-12-05 (sau cùng, chưa thử giao diện thật):** chip thẻ Test Tile đủ mọi lớp men; icon method (`methodPrefix` trong `js/ui/method-icons.js`) trước dòng chi tiết lớp men ở chi tiết tile, form tile, Added Glazes (sheet thêm men, Stage). Đã đẩy GitHub. Cậu thử: nạp lại cứng Pages, xem tile nhiều lớp và icon 14px có căn đẹp không.
**2026-12-05 (carousel chi tiết Test Tile, chưa thử giao diện thật):** ảnh trong sheet chi tiết có mũi tên, không còn thanh cuộn. `js/views/test-tiles.js`, `css/library.css`. Đã audit chéo.
**2026-12-05 (thẻ Test Tile, chưa thử giao diện thật):** ảnh thẻ Feed không chia đôi nữa: một ảnh, rê chuột đổi ảnh thứ hai, bấm ảnh mở album. `js/views/test-tiles.js`, `css/library.css`. Đã audit chéo.
**2026-12-05 (sau Excel, chưa thử giao diện thật):** (1) Đổi tên nhanh: bấm vào tên trên thẻ (My Pieces, Glazes, Combinations, Clays, Test Tiles) thì sửa tại chỗ, `js/ui/quick-rename.js`; đổi tên clay/glaze kéo theo món, tile, combination, giá. (2) Thumbnail ở mục xem: chi tiết Test Tile, sheet Combination, Added Glazes, Next Step, chi tiết món/collection, Clay Costs. (3) Form Test Tile: nút Duplicate lớp men. Ô Excel có dropdown glaze/clay từ kho. Đã audit chéo.

**2026-12-05 Excel (chưa thử giao diện thật):** nút Excel (icon tray) ở đầu My Pieces, Glaze Library (tab Individual và Test Tiles), Clays: Export, Import, tải mẫu. Mẫu một dòng một mục, lớp men và công thức viết ngang trên dòng; chỉ Collections có Code để nối sheet Items. Mã: `js/core/xlsx.js`, `js/data/excel-io.js`, `js/ui/excel-ui.js`. Cần thử: mở file xuất bằng Excel thật, nhập file lưu từ Excel thật, bảng xem trước và kết quả trên giao diện. Chưa làm: tầng men theo từng món trong collection, ảnh, nhà cung cấp, Combinations, date1904, các trường hình học men/độ co.

**2026-12-05 (chưa thử giao diện thật):** tên bản sao Duplicate là "X (1)", "X (2)"; chip đất và men có ảnh nhỏ ở thẻ Test Tile (Feed) và thẻ Projects (hàng chip mới: đất, men, cone). List của Test Tile vẫn chữ thuần. Ảnh chip lấy từ ảnh đất/men (ảnh chính, rồi album, rồi ảnh món/tile cho men).
**Xác nhận bỏ thay đổi (2026-12-04, chưa thử giao diện thật):** bấm ra ngoài hoặc Esc khi sheet đã có thay đổi thì hỏi "Discard changes?" (`openSheet`, `confirmDiscard`). Sheet lọc, chỉnh ảnh, 2FA không hỏi. Có thể hỏi nhầm ở sheet vẽ lại sau khi cậu bấm; báo tớ sheet nào để tắt.
**Trình sửa ảnh (2026-12-04, bước 1 xong, chưa thử giao diện thật):** `js/ui/photo-editor.js`, mở khi chọn hoặc dán một ảnh ở mọi mục ảnh. Bước 2 xong (2026-12-04, chưa thử giao diện thật): menu Edit photo trên ảnh đã có (album men/đất, thư viện ảnh món/collection khi Edit, ảnh mục collection, test tile, form tạo món, stage). Ảnh sửa lưu ra file mới, không ghi đè. Ảnh test tile đã lưu sửa là lưu ngay, Cancel form không hoàn lại. Có Restore original (cột `original_image_path`, `original_thumbnail_path` trên `photos` và `collection_items`, chưa xác nhận với backend thật). Chưa làm: sửa ảnh trong Cards/List không vào Edit, ảnh bìa Reposition vẫn là chức năng riêng.
**Bổ sung 2026-12-04 (sau chốt):** nhãn Large thay Feed ở Projects/Glazes/Clays; xóa clay xóa luôn giá; dán Ctrl+V vào mục đang mở của collection; số lớp men nút 1-2-3-4-X; sửa lệch chỉ số lightbox. Đã audit, chưa thử trên giao diện thật. Nút 1-2-3-4-X suy từ app iPhone, chưa đối chiếu ảnh.
**Chốt phiên 2026-12-04, đã đẩy GitHub tới 9e84526** (72 file JS, 0 lỗi cú pháp). Phiên này (từ 2026-12-03 sau cùng): Duplicate ở mọi thẻ (món, collection, men, lò, đất, test tile); dán ảnh Ctrl+V vào mọi chỗ có ảnh; kiểu xem List/Cards/Feed ở My Pieces, Glaze Library (4 tab), Clay Library, Feed hai cột trên máy tính và ẩn trên điện thoại (<900px); ảnh thẻ và ảnh hover nét; ⋯ menu cho thẻ Clay và Test Tile; ô Method thành thẻ icon (3 thẻ đầu + More/Less) với 5 method mới Sponge, Splatter, Stipple, Trail, Bubble (`js/ui/method-icons.js`; g/100 cm² mặc định 1.0/0.5/1.0/0.5/1.0 là số giả định); thumbnail men trong danh sách chọn men và thẻ glaze của món; trình xem ảnh thành carousel vuốt ngang. Mọi đợt đã qua audit chéo (reviewer) trừ phần Duplicate ban đầu và Feed 2 cột.
Chưa kiểm trên giao diện thật (không đăng nhập được trên Pages): tất cả các mục trên, nhất là vuốt carousel trên iPhone/Android, thẻ Method, thumbnail trong menu chọn men. Chờ cậu quyết: đổi nhãn kiểu xem "Feed" thành "Large" (trùng chữ với bộ lọc Feed ở Test Tiles); xóa clay có xóa dòng chi phí đi kèm không; dán ảnh riêng từng mục trong collection (chưa làm). Đã sửa 2026-12-04: ảnh lỗi làm lệch chỉ số trong lightbox (chưa thử trong trình duyệt). Việc tồn: ảnh cũ chưa có bản gốc vẫn mờ; ô "Number of layers/coats" dạng nút 1-2-3-4-X như bản gốc chưa làm.

**2026-12-03 (sau cùng):** thêm Duplicate vào menu ba chấm (món, collection, men, lò nung). Chưa thử khi đăng nhập. Chưa có cho Clays, Test Tiles, Combinations (thẻ chưa có menu ba chấm), cần cậu quyết. Push chạy bằng `-ExecutionPolicy Bypass` vì máy chặn script (cậu cho phép ngày 2026-12-03).

**Chốt phiên 2026-12-03 (tối), đã đẩy GitHub tới de2c55d** (70 file JS, 0 lỗi cú pháp). Phiên này: icon Glazes/Clays và icon đầu mục Settings (Phosphor); popup sửa lớp men nhỏ gọn; màu chủ đạo #5a636c, nền trang #f5f5f5, thẻ trắng; nút X xóa ảnh có confirm và Undo, kéo thả thứ tự mọi album, confirm cho mọi chức năng xóa; bỏ ô AI keywords; PWA cho iPhone; sửa đăng nhập Drive, ẩn tạo tài khoản khi máy trống, logo, nút Reload app; About lên đầu Settings; bộ lọc và sort giá cho Clay Library; nút sort cho My Pieces, Glazes (Individual, Combinations, Test Tiles); icon đầu dòng menu + của Glaze Library; trang chi tiết men có album PHOTOS luôn hiện (nút Save photos), giá COST /50 ml, ẩn RESULTS khi có album; nút thao tác thẻ là ba vòng tròn rỗng ở góc trên phải; dán ảnh Ctrl+V vào album. Chi tiết từng dòng: `docs/state/CHANGELOG_COMPACT.md`.
Chưa kiểm trên giao diện thật (cậu thử khi đăng nhập): icon Settings, bộ lọc Clay, sort các tab, kéo thả và X/Undo trên dữ liệu thật, album và Save photos trên trang chi tiết men, dán ảnh Ctrl+V, căn icon menu +, vị trí nút ba vòng tròn, PWA và đăng nhập Drive trên iPhone, Reload app trên iPhone. Cột `sort_order` chưa xác nhận với backend thật (mock nhận mọi cột). Undo chỉ nhớ lần xóa cuối. Kéo thả cảm ứng chưa thử trên máy thật. Album của món: dán Ctrl+V đã thêm ngày 2026-12-03 (chưa thử khi đăng nhập; đã push GitHub). Audit chéo bỏ 3 ý: `clipboardData.items` (files đã đủ ảnh chụp và copy ảnh), nit listener tích lũy (chỉ ở bindAlbum cũ, tự gỡ), sheet cuối cùng ở bindAlbum cũ (không phải code mới). Sort Test Tiles ở chế độ Clay Body chỉ đổi trong từng nhóm.

**Chốt phiên 2026-12-03 (khuya), đã đẩy GitHub hết** (67 file JS, 0 lỗi cú pháp). Phiên này: bọc `esc()` URL ảnh; giá men theo ₫/g, ₫/ml, badge giá vàng nhạt tính /50 ml; popup Edit Glaze; ngày dd/mm/yyyy; mặc định cm, kg; xếp lại Location, Method; Settings > Firing Costs (nung lẻ, vỉ, nguyên lò, charm, 4 kg); album ảnh cho men, đất, món (bìa, hover, xem album). Chi tiết từng việc ở các đoạn dưới và CHANGELOG.
Còn dở hoặc chưa kiểm (phiên này):
- Chưa thử khi đăng nhập: Save album ảnh, nút Save của Edit Glaze, ô FIRING trong Collection, dòng phí nung trên trang dự án. Hệ thống chặn Claude tạo tài khoản thử; cậu nói sẽ tự kiểm.
- Sự cố trang trắng sau lần push album (cậu gặp ở Chrome trên Pages): lỗi "The requested module '../ui/album.js' does not provide an export named 'albumHover'" do trình duyệt giữ `album.js` cũ (Pages cache 10 phút), mã trên GitHub không lỗi. Cách xử lý: chuột phải nút tải lại khi DevTools mở, chọn "Empty cache and hard reload". Chưa xác nhận cậu đã hết trắng.
- **Cache busting (xong 2026-12-03, chờ kiểm trên Pages sau push):** `tools/dong-bo-github.ps1` gắn `?v=<băm nội dung>` vào import, script, link, @import ở bản đẩy lên GitHub (Drive giữ nguyên). Lần đầu sau push, trình duyệt tải lại cả bộ.
- **Dọn export (xong 2026-12-03):** gỡ `export` khỏi 26 tên chỉ dùng nội bộ (giữ `$`, `$$`, `el` ở dom.js). `node --check` 67 file 0 lỗi, quét import 0 thiếu. Chưa mở app trong trình duyệt.
- **Chờ cậu quyết (chưa làm):** gỡ `wrangler-account.json` khỏi lịch sử commit 5b840bb cần force push, ghi lại lịch sử repo public.

**Album ảnh (2026-12-03, ADR-009):** men, đất, món có nhiều ảnh; trong Edit Clay, New Clay, New Glaze, Edit Glaze và mục PHOTOS khi Edit trang món: bấm ảnh để chọn Cover, Hover. Thẻ ở Clays, Glazes, My Pieces đổi sang ảnh hover khi rê chuột (chưa chọn thì ảnh kế tiếp sau ảnh bìa), bấm ảnh mở album. Đã thử giao diện trên localhost, chưa đăng nhập nên chưa thử Save thật. Cậu thử: Edit một men, thêm 2–3 ảnh, chọn bìa và hover, Save, rê chuột lên thẻ.

**Cùng phiên (sau):** ngày dd/mm/yyyy; món mới mặc định cm, kg; Add Glaze Layer xếp lại Location và Method, mặc định All Over, Brush; Settings > Firing Costs (giá nung thuê, mặc định theo bảng giá tiệm cậu gửi: hệ số 65 cho mỗi lần nung mộc và men, tối thiểu 20.000 ₫, dưới 5 cm tính 4 cm, charm 7.000 ₫, +15% nguyên liệu ngoài), cộng vào MATERIAL COST. Đã kiểm trên localhost bằng module, chưa đăng nhập. Cậu cần: vào Settings > Firing Costs chỉnh số (đặt hệ số Bisque 0 nếu tự nung mộc), xem dòng phí nung trên một dự án thật. Làm nốt cùng ngày: Collection có ô FIRING trong MATERIAL COST để chọn Per piece, Full shelf (mixed / same height), Whole small / large kiln (kèm "I load the kiln myself"); charm 20–50 cái 6.000 ₫, trên 50 cái giá vỉ + 70.000 ₫; cảnh báo quá 35 cm, 4 kg; bảng giá vỉ và giá lò sửa ở Settings > Firing Costs. Đã kiểm bằng module trên localhost; chưa xem ô FIRING trên Collection thật (cần đăng nhập).

**Phiên 2026-12-03 (khuya):** bọc `esc()` cho URL ảnh trong `js/ui/lightbox.js` và `js/views/clays.js` (mục "Việc chưa kiểm" cũ của `PROJECT_STATE.md`). Kiểm bằng `node --check` (64 file, 0 lỗi) và chạy thử hàm `esc` bằng node. Chưa mở lightbox trong trình duyệt. Đã đẩy GitHub (commit 578ebd0); Pages đã có mã mới (tải `lightbox.js` và `clays.js` từ Pages, thấy `esc(...)`). 
**Cùng phiên (giá men theo g/ml, đã đẩy GitHub cf7eede, tài liệu ở commit sau):** giá men hiện theo ₫/ml hoặc ₫/g (trang men, dòng men trong MATERIAL COST); thẻ men ở Glaze Library có badge giá; bấm thẻ men mở popup Edit Glaze như Clay (nút "Open full page" sang trang men, menu ⋯ có Edit). Đã thử popup trên Pages bằng men giả, chưa đăng nhập. Dòng MATERIAL COST đã kiểm trên localhost bằng dữ liệu giả (men ml: "× 528,5 ₫/ml" ra 22.370 ₫; men g: "× 240 ₫/g" ra 2.977 ₫). Badge giá men cậu đã thấy hiện đúng; sau đó badge giá (đất và men) đổi sang vàng nhạt, badge men và dòng giá trong popup Edit Glaze tính cho 50 ml hoặc 50 g. Chưa thử (cậu nói sẽ tự kiểm): bấm Save lưu thật trong Edit Glaze. Cách thử: mở Glazes, bấm một men có giá, đổi giá, Save, xem badge.
Việc tớ làm được tiếp: dọn 16 export chỉ dùng nội bộ (cậu bảo để sau); gỡ file `wrangler-account.json` khỏi lịch sử commit 5b840bb (cần force push, cậu quyết). Các việc còn lại bên dưới phần lớn cần cậu tự xem trên iPhone hoặc điền số.

**Cuối phiên 2026-12-03 (tối), đã đẩy GitHub hết** (64 file JS, 0 lỗi cú pháp). Đã làm, chi tiết trong CHANGELOG: sửa thanh "← Settings" che tiêu đề trên điện thoại; diện tích men tính theo món rỗng ở kích thước mộc (cốc 10×10×11 cm từ 933 xuống 653 cm²), lượng men mặc định mới; ô độ dày thành, đế, quai; kích thước và cân nặng nhập theo Wet/Fired; MATERIAL COST cho Collection; mọi quy tắc tính men và đất sửa trong Settings > Glaze Usage Rules, có mục "Ví dụ tính từng bước" tiếng Việt; bút chì sửa từng lớp men ở Test Tile và trong sheet Add Glaze Layer.
Còn dở hoặc chưa kiểm (phiên tối):
- Cậu cần điền "Weight lost wet → fired" trong Settings nếu muốn nhập cân sau nung (mặc định để trống, app nhắc khi thiếu).
- Số lượng men là bảng cậu đưa (lớp mỏng–vừa); nên cân miếng mộc 5×5 cm để chỉnh. Cột % lost mặc định 0 có chủ ý.
- Chưa xem trên iPhone thật các màn mới (Glaze Usage Rules, ô Thickness, Measured/Weighed, MATERIAL COST của Collection, bút chì lớp men).
- Nhãn "Wet Weight" đã đổi thành "Weight" (lệch bản gốc, ghi trong `SO-SANH-VOI-BAN-GOC.md` mục 2).

**Cuối phiên 2026-12-03 (chiều), đã đẩy GitHub hết** (62 file JS, 0 lỗi cú pháp). Việc đã làm, chi tiết trong CHANGELOG: Moon đợt 4 và 5 (component, font DM Sans, thang chữ, bo góc, chip), Clay Library lọc High/Low fire, giá trong Edit Clay, `Money.parse` ("500.000"), giá men và ước lượng lượng men, MATERIAL COST tách dòng, FORM là menu và diện tích theo hình dáng, ô tìm trong dropdown, Settings > Forms.
Còn dở hoặc chưa kiểm:
- Chưa xem trên iPhone thật (ô select có thể vẫn mở bánh xe gốc trên Safari).
- **Đã sửa (2026-12-03, đã đẩy GitHub c7cc8a3):** trên điện thoại thanh "← Settings" che tiêu đề trang con. Nguyên nhân: `css/base.css` còn bù 53px cho topbar cũ đã ẩn. Kiểm trên Pages (commit c7cc8a3, 375px, tối, mẫu dựng tạm trên trang đăng nhập vì chưa đăng nhập): rule còn `top: 0`; tiêu đề bắt đầu ở 80px = đáy thanh, không chồng; cuộn xuống thanh dính ở 0px (trước là 53px). Kiểm thêm trên localhost (cậu chạy server, tài khoản thử đã xóa) ở 375px tối, 7 trang con thật: Forms, Clay Costs, Glaze Components, Edit Stages, Kilns, Admin, Backups. Cả 7: thanh "← Settings" 16–80px, tiêu đề ở 92px, không chồng, không tràn ngang; trang đủ dài để cuộn (Forms, Glaze Components, Backups) thì thanh dính ở 0px. Chưa xem trên iPhone thật.
- MATERIAL COST và ước lượng men chưa có cho Collection.
- Số mặc định lượng men là điểm khởi đầu (một số là giả định, ghi trong `js/data/glaze-usage.js`); nên cân thử để chỉnh.
- Món cũ có form tự gõ (ví dụ "Bowl") giữ công thức diện tích cũ cho tới khi chọn lại form trong menu.

- Đã đẩy lên GitHub ngày 2026-12-02: commit `fa1859a` (clays, glazes, test-tiles, `library.css`, tài liệu). Pages đã nhận mã mới (kiểm bằng cách tải `clays.js` và `library.css` từ Pages).
- Đã kiểm trên mã thật ở Pages (2026-12-02, khung 1600px, tối, tab Test Tiles): tabs rộng 329px, bộ Feed/Favorites/Clay Body 231px, nút Add 34px, khớp ảnh gốc. Chưa kiểm bằng mắt từng pixel khác (màu, bo góc).
- Skill `ket-thuc-mengooms` đã chạy lần đầu cuối phiên 2026-12-02.
- **Moon Design System (2026-12-02):** đã đổi màu, bóng, vòng focus, thang chữ, nút (xem CHANGELOG đợt 2 và 3). Figma MCP chạm giới hạn gọi (Starter): chờ reset hoặc nâng gói mới đọc tiếp được Segmented, Tabs, Text input, Menu, Modal. Còn lại: font DM Sans (cần file font, xem CHANGELOG), cỡ chữ, bo góc, bóng, từng component theo trang Components trong Figma. Cậu cần xem trên mã Drive (chạy server) để duyệt màu từng màn.
- **Moon đợt 4 (2026-12-03):** Segmented, tab Glazes, ô nhập (`.field`, `.form-input`, `.search`, `.textarea`), menu, alert đã theo Moon. Figma vẫn chặn (gói Starter), thông số lấy từ gói npm `@heathmont/moon-core-tw` (trang moon.io giờ chuyển sang web lạ, đừng dùng). Tab Glazes và Feed/Favorites/Clay Body không còn khớp số đo ảnh gốc, do cậu chọn. Đợt 5 cùng ngày đã làm nốt: font DM Sans cục bộ, cỡ chữ và bo góc theo thang Moon ở mọi file CSS, sheet bo 12px (commit 86c3cc7). Đã kiểm trên Pages (commit 1419e78, khung 1600x690, sáng và tối, bằng mẫu dựng tạm trên trang đăng nhập vì chưa đăng nhập): tab Glazes 320x48px, Feed/Favorites/Clay Body cao 48px, segmented trong hàng cao 40px (hàng thành 60px), ô nhập cao 40px, viền và màu đúng token. Đợt 5 đã xem bằng tài khoản thử trên Pages: tab Glazes 329x48px với font DM Sans, Feed/Favorites/Clay Body 271x48px, 12 route ở 375px không tràn, 0 lỗi console. Chip đã theo Moon (commit a94e081); alert đã kiểm trong lần xóa thật (384px, bo 12px). Còn: xem trên iPhone thật (cậu tự xem).
- Chưa so: Community (trang tạm), các màn không có ảnh gốc, chụm hai ngón của Crop, toast "No enabled materials".
- Đã gỡ 3 import thừa (2026-12-02, đã đẩy GitHub). Dọn nếu muốn: 16 export chỉ dùng nội bộ (xem `PROJECT_STATE.md`).

- **Clay Library High/Low fire (2026-12-03, đã đẩy GitHub tới f4731a4, đã kiểm trên Pages):** chip lọc, nút sắp xếp, badge nhóm nung; logic ở `js/data/firing.js`. Lưu ý: đất không ghi FIRING RANGE thì dùng PRIMARY CONE (mặc định Cone 6), nên nên ghi range theo số liệu nhà cung cấp. Chưa xem trên iPhone thật.

- **Edit Clay có giá (2026-12-03, đã đẩy GitHub tới bd15d3d, đã kiểm trên Pages):** sửa, tắt, bật giá ngay trong Edit Clay; đổi tên đất giữ liên kết giá. Ô giá rộng hơn trên điện thoại. Chưa xem trên iPhone thật.

- **Ô giá hiểu "500.000" (2026-12-03, đã đẩy GitHub tới 9fef46f, đã kiểm trên Pages):** `Money.parse` cho mọi ô giá, giá bán, tỉ giá. Giá đã lưu sai trước đó (ví dụ 500 ₫ thay vì 500.000 ₫) phải sửa tay trong Edit Clay, Clay Costs hoặc trang men.

- **Giá men và lượng men (2026-12-03, đã đẩy GitHub tới cd67ac2, đã kiểm trên Pages):** New Glaze có COST (g, kg, lb, ml, L); trang dự án ước lượng g/ml/₫ cho từng lớp men và cộng vào EST. COST; quy tắc sửa ở Settings > Glaze Usage Rules (đơn vị g men khô / 100 cm², từ commit f15466f). Cần kích thước món. Chưa làm cho Collection. Số mặc định là điểm khởi đầu: nên cân thử một món trước và sau khi tráng để chỉnh.

- **Material Cost tách dòng (2026-12-03, đã đẩy GitHub tới ef6802c, đã test luồng thật trên Pages):** trang dự án hiện Clay, từng lớp men, TOTAL, SALE PRICE, PROFIT. Ô cân nặng, kích thước nhận "0,8". Chưa làm cho Collection.

- **FORM dạng menu, diện tích men theo hình dáng (2026-12-03, đã đẩy GitHub tới 0ba5161, đã kiểm trên Pages):** danh sách ở `js/data/forms.js`, công thức ở `GlazeUsage.area`. Ô Glaze area (cm²) để nhập tay. Món cũ có form tự gõ giữ công thức cũ cho tới khi chọn form trong danh sách.

- **Dropdown có ô tìm (2026-12-03, đã đẩy GitHub tới 5856252, đã kiểm trên Pages):** menu từ 7 mục và ô select từ 7 lựa chọn có ô Search (không phân biệt dấu, tên Form có tiếng Việt). Ngưỡng ở `MENU_SEARCH_MIN` trong `js/ui/overlay.js`. Chưa thử iPhone thật cho ô select.

- **Settings > Forms (2026-12-03, đã đẩy GitHub tới a3eb775, đã kiểm trên Pages):** thêm, sửa, xóa, reset danh sách form; đổi tên form đổi luôn ở các món. Lỗi thanh "← Settings" che tiêu đề đã sửa ở c7cc8a3.

- **Diện tích men theo món rỗng (2026-12-03, bản 2):** cốc 10×10×11 cm giờ 653 cm² thay vì 933 (mộc −7%, thành 0,5, đế 1, không tráng chân, quai +60). Lượng men mặc định mới (Dip 4,7 g khô/100 cm²…), hao hụt 0. New/Edit Piece có độ dày thành, đế, quai (kích thước, cân nặng; cân nặng cộng vào tiền đất). Đã kiểm trên localhost. Chưa làm: ô này ở chế độ sửa trực tiếp trang dự án và ở Collection. Trên iPhone, nếu thấy thanh "← My Pieces" lơ lửng cách mép trên thì là CSS cũ trong cache Safari: tải lại trang.
- **Kích thước đo sau nung (2026-12-03):** hàng "Measured: Wet / Fired" ở New/Edit Piece và trang dự án; Fired thì quy về ướt theo độ co của đất (không ghi thì 12%). Cốc 8×8×9 cm sau nung ra 555 cm². Đã kiểm trên localhost. Chưa có cho Collection.
- **Làm nốt (2026-12-03):** Collection có MATERIAL COST và ước lượng men (tính từng item, gộp dòng); cân nặng Wet/Fired (cần điền "Weight lost wet → fired" trong Settings > Glaze Usage Rules, mặc định để trống); số hình học (7%, 12%, thành, đế, chân, quai) sửa được trong Settings; chế độ sửa trực tiếp trang dự án và Collection có ô độ dày, quai, Measured, Weighed. Đã kiểm trên localhost. Chưa xem trên iPhone thật.
- **Quy tắc ở Settings (2026-12-03):** mọi số của cách tính men và đất (lượng men theo cách tráng, vùng tráng, SG, chất rắn, co ngót, độ dày, chân, quai, hao hụt cân, hệ số công thức theo hình dáng) sửa trong Settings > Glaze Usage Rules; nhóm hình dáng của từng form sửa trong Settings > Forms. Lưu ý khi thử: dọn cả `pp_prefs` trong localStorage.
- **Ví dụ tính trong Settings (2026-12-03):** Glaze Usage Rules có mục "Ví dụ tính từng bước" bằng tiếng Việt, tính lại ngay theo số đang gõ. Cột % lost đang 0 là có chủ ý (bảng số của cậu đã là lượng dùng thực tế).
- **Sửa lớp men trong Test Tile (2026-12-03):** nút bút chì ở từng lớp trong form New/Edit Test Tile, mở popup sửa riêng lớp đó. Đã kiểm trên localhost, kể cả lưu cả tile sau khi sửa. Danh sách "Added Glazes" trong sheet Add Glaze Layer cũng có bút chì (dùng chung cho Test Tile, New Piece, New Collection).

**2026-12-05 (cuối phiên, đã đẩy GitHub tới 506dab0):** popup sửa nhanh món, kéo thả/Duplicate lớp men, icon method, carousel Test Tile, Est. capacity, nhà cung cấp nung (Settings › Firing Costs › Provider; `firing_provider_id` ở món, collection, item), Single firing (`single_fire`), chọn nhiều thẻ ở My Pieces (+ › Select Multiple › Actions). Chưa thử giao diện thật. Chưa làm: Single firing riêng item của collection, đổi stage hàng loạt.

## Đẩy lên GitHub (đã tự động hóa)
Script: `tools/dong-bo-github.ps1`. Nó clone repo vào thư mục tạm, copy file từ `clone\` (đổi xuống dòng về LF), commit, push, rồi xóa thư mục tạm. Chỉ thêm và sửa file, không xóa gì trên GitHub. Bỏ qua `.claude/` và `docs/archive/`.

```powershell
powershell -NoProfile -File "G:\My Drive\MENGOOMS\clone\tools\dong-bo-github.ps1" -Message "mô tả ngắn"
```

- Thêm `-DryRun` để chỉ xem file nào thay đổi.
- Chạy xong, chờ 1-2 phút rồi mở trang Pages kiểm.
- Thay đổi ở claude.ai (artifact) không tự lên GitHub. Script chỉ đồng bộ thư mục Drive.

### Cập nhật 2026-12-02 (đăng nhập, admin, sao lưu live)
- Đã làm và đẩy lên GitHub: bỏ đăng nhập Apple/Google, đăng nhập bằng login id + mật khẩu, trang Admin (`#admin`), sao lưu live theo user (`#backups`). Chi tiết ADR-007.
- Đã thử trên localhost bằng trình duyệt tích hợp: đăng nhập, tạo/khóa/xóa user, đóng đăng ký, snapshot tự động, khôi phục, xuất và nhập file, lần chạy đầu. Chưa thử: màn hình điện thoại của trang Admin và Backups, trình duyệt khác, dữ liệu lớn (hàng trăm dòng nhân 200 snapshot).
- Giới hạn cần nhớ: tất cả nằm trong trình duyệt, không phải bảo mật thật; xóa dữ liệu trình duyệt là mất cả bản sao lưu.
- Sao lưu ra thư mục (Drive): đã thử bằng thư mục ảo của trình duyệt (cùng API), chưa thử bằng hộp chọn thư mục thật và thư mục Google Drive thật. Chỉ Chrome/Edge trên máy tính. Tải `latest.json` rồi dùng "Restore from a file" để khôi phục.
- Xác minh 2 bước: đã thử đầy đủ trên localhost (bật, đăng nhập có mã, mã dự phòng, mã dùng lại, tắt, admin reset). Chưa thử quét QR bằng Google Authenticator thật trên điện thoại (QR đã so khớp với bộ tạo chuẩn, và luôn có khóa nhập tay).
- Chuyển thiết bị: dùng "Restore from a folder" (Chrome/Edge) để nhập cả ảnh; "Restore from a file" chỉ nhập dòng dữ liệu (đường dẫn ảnh đã được sửa nhưng không có file ảnh). Đã thử bằng thư mục ảo và hai địa chỉ localhost khác nhau, chưa thử hộp chọn thư mục thật. Hai thiết bị vẫn không tự đồng bộ.

### Cập nhật 2026-12-02 (chuyển tài khoản sang trình duyệt khác)
- Thư mục sao lưu có thêm `account.json` (băm mật khẩu, khóa 2 bước): coi thư mục Drive là riêng tư. Trang đăng nhập có nút nạp tài khoản từ thư mục sao lưu (chỉ Chrome/Edge máy tính).
- Cách dùng: thiết bị cũ mở Settings > Backup history > Back up now (để ghi `account.json`), thiết bị mới bấm nút ở trang đăng nhập, chọn thư mục sao lưu, rồi đăng nhập bằng mật khẩu cũ.
- Đã thử bằng thư mục OPFS thay thư mục thật và hộp thoại UI. Chưa thử: hộp chọn thư mục thật, trình duyệt thứ hai thật, tài khoản bật 2 bước (chỉ kiểm khóa có trong file). Không đồng bộ liên tục giữa hai thiết bị.

### Cập nhật 2026-12-02 (Google Drive)
- `js/core/drive-sync.js`: cần client id OAuth (loại Web, origin `https://malcognel.github.io` và `http://localhost:8765`) điền vào `DEFAULT_CLIENT`. Chưa có id nên nút Drive chưa hiện.
- Giới hạn: quyền Google hết sau 1 giờ; sao lưu tự gia hạn im lặng nếu Google cho, không thì chờ cậu bấm Reconnect. Thử bằng Drive giả, chưa thử Google thật.
- Đồng bộ hai chiều (2026-12-02): gộp theo dòng bằng `updated_at`, kéo mỗi phút và khi mở app. Chưa thử với Google thật và hai thiết bị thật. Điện thoại có thể chặn gia hạn quyền Google im lặng: cần bấm Reconnect.
- Đã xác nhận bởi cậu (2026-12-02): đồng bộ Drive hai chiều chạy giữa máy tính và điện thoại iPhone. Bài học: yêu cầu Google im lặng trên iOS làm tải lại trang gây vòng lặp; cờ chặn phải nằm trong localStorage và ghi trước khi thử. Quyền Google hết sau 1 giờ, cần bấm Reconnect. Công tắc khẩn cấp `?nodrive=1`.
- Worker Cloudflare (2026-12-03): `https://mengooms-token.lmlengvn.workers.dev`, KV `tokens` gắn tên `TOKENS`, biến CLIENT_ID/APP_ORIGIN/CLIENT_SECRET. Redirect URI Google phải có `/callback` của Worker. Khóa secret chỉ nằm trong Cloudflare. Cờ khẩn cấp `?nodrive=1` vẫn còn.
- Fill with AI qua Worker (2026-12-03): route `/extract` và `/health` trong `server/drive-token-worker.js`. Cần dán lại mã Worker trong Cloudflare (Edit code), thêm Secret `GEMINI_API_KEY`, Deploy. Chưa thử với Gemini thật. `ai-proxy.mjs` cục bộ giữ nguyên.
- Worker mengooms-token phải để Placement = Region, Google Cloud Platform, us-east1 (Cloudflare > Worker > Settings > Runtime). Nếu để mặc định/Smart, trung tâm dữ liệu gần VN bị Gemini từ chối: "User location is not supported for the API use." (2026-12-03, đã xác nhận chạy được sau khi đổi).
- Tìm bằng từ khóa (2026-12-03): route `/extract` nhận thêm `query`; cần dán lại mã Worker và Deploy. Dùng Google Search grounding của Gemini (có hạn mức miễn phí theo ngày); chưa thử với Gemini thật.

## Deploy the Worker with wrangler (khi dán mã vào Cloudflare bị lỗi "deploy did not complete")
File cấu hình: `server/wrangler.toml` (giữ biến dashboard, Secret, Placement gcp:us-east1, KV `tokens` đã điền id). Đã deploy thành công bằng cách này ngày 2026-12-03 (version c9da05f3). PowerShell của cậu chặn `npx.ps1`: dùng `npx.cmd`.
1. `cd "G:\My Drive\MENGOOMS\clone\server"`
2. `npx.cmd wrangler login` (chỉ lần đầu; trình duyệt mở ra, cậu tự đăng nhập Cloudflare)
3. `npx.cmd wrangler deploy --dry-run` xem binding phải có `env.TOKENS`, rồi `npx.cmd wrangler deploy`
- Không dán mã Worker vào ô Edit code nữa (lỗi "deploy did not complete"; lần dán có cả dòng ``` của khung chat làm hỏng mã).
- Thư mục `server/.wrangler/` (cache của wrangler) chứa email và id tài khoản Cloudflare: script đã chặn không đẩy lên GitHub.

### Phiên 2026-12-03 (tóm tắt, đã đẩy GitHub tới commit 5b840bb, gỡ file lộ ở 39c518c)
- Giao diện điện thoại (<900px): thanh tab nổi ở đáy (Projects, Glazes, Clays, Settings; Community nằm trong Settings), bỏ hamburger. Glaze Library mở ở tab Individual. Hàng trạng thái ở My Pieces một hàng, vuốt ngang.
- Giá: toàn bộ bằng VND (₫), hiện kèm USD theo tỉ giá ở Settings > Currency (mặc định 25.000, lưu trên từng máy). Men có mục COST. Giá nhập theo gói ("giá cho N g/kg/lb"), app tự tính giá mỗi kg/lb. Giá cũ lưu theo $ không được đổi, phải nhập lại.
- Fill with AI chạy qua Worker (`/extract`), có ô "Search by keywords" (Gemini + Google Search tìm trang sản phẩm rồi đọc). Cần cả hai Secret là loại Secret (không phải Variable). Chưa xác nhận bằng mắt tìm bằng từ khóa trên Gemini thật sau lần deploy cuối (cậu chưa báo kết quả).
- Sự cố: script push đã đẩy nhầm `server/.wrangler/cache/wrangler-account.json` (email và id Cloudflare) lên repo public. Đã gỡ khỏi `main`, vẫn còn trong lịch sử commit 5b840bb (xóa hẳn cần force push, chưa làm, chờ cậu quyết).
- Chưa làm (cậu đang cân nhắc): service worker để cập nhật không cần xóa cache (hiện Pages cache 10 phút, điện thoại giữ bản cũ).
- Chưa thử trên iPhone thật: thanh tab, hàng chip, giá theo gói, tỉ giá.

**Bảng nhà cung cấp (2026-12-03):** mục SUPPLIERS trong New/Edit Clay và New/Edit Glaze: mỗi dòng NCC, giá, cỡ gói + đơn vị, giá quy đổi, link sản phẩm (nút mở link). Lưu ở trường `suppliers` của đất/men. Chưa xem giao diện (không chạy được server từ phiên Claude), chưa hiện ở trang men `#glaze/<id>`; chưa so giá tự động giữa các NCC. Cậu thử: Edit một đất, Add supplier ×2, Save, mở lại.
- (2026-12-03) Trang men `#glaze/<id>` cũng có SUPPLIERS (Edit để sửa, Done để lưu; xem thì có nút Buy). Chưa xem giao diện.
- (2026-12-03, cập nhật) Bảng SUPPLIERS thay ô COST: tick "Main" = giá tính cost; không tick = không theo dõi giá. Extract tự tạo dòng NCC đầu từ link. Chưa thử Extract thật, chưa xem giao diện.
- (2026-12-03) Brush mặc định hạ 1,9 → 1,0 g/100 cm² mỗi lớp (cốc 3 lớp ~27 ml thay vì 51 ml). Chưa có nguồn, cần cân thử. Máy đã Save quy tắc trước đó vẫn giữ 1,9 cho đến khi sửa hoặc Reset ở Settings > Glaze Usage Rules.
- (2026-12-03) Logo/favicon mới ở `clone/img/` (nguồn gốc ở `../logo and favicon/`). Sidebar mở rộng hiện logo, thu gọn hiện chữ G. Muốn thay ảnh: ghi đè file trong `img/` rồi tăng `?v=` trong `index.html` và `js/ui/shell.js`. Chưa xem sidebar thật.
- (2026-12-03) Icon đã đổi sang Phosphor (ADR-010), không phải bộ trong link Figma của cậu (Figma MCP hết hạn mức). Muốn dùng đúng bộ Figma: xuất SVG vào `G:\My Drive\MENGOOMS\icons-new\` (tên theo tên icon trong `js/ui/icons.js`), nhờ tớ ghép lại.
- (2026-12-03) Mục Community đã ẩn khỏi sidebar và Settings; bật lại theo ghi chú ở đầu `LINKS` trong `js/ui/shell.js`.
- (2026-12-03) Icon Glazes = `flask`, Clays = `shapes` (Phosphor, thay cho `circle/palette` và `stack`). `stack` còn dùng ở chỗ chung (Projects, combo, tip).
