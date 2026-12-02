# MENGOOMS: nhật ký thay đổi (gọn)

Cập nhật: 2026-12-02. Nguồn: các việc đã làm trong phiên xây dựng và bảo trì cùng ngày; chi tiết so sánh nằm ở `../../SO-SANH-VOI-BAN-GOC.md`.

| Ngày | File | Thay đổi | Lý do |
|---|---|---|---|
| 2026-12-02 | `js/core/router.js`, `main.js`, `views/login.js` | Thêm `LANDING = '#projects'` làm trang mặc định | `#community` chưa có view, đăng nhập ra trang trắng |
| 2026-12-02 | `views/community.js`, `routes.js`, `css/community.css` | Trang tạm Community | Giữ route của bản gốc |
| 2026-12-02 | `views/helpful-tips.js`, `views/settings.js` | Helpful Tips 11 trang, mục Help trong Settings | Khớp bản gốc |
| 2026-12-02 | `views/piece-actions.js`, `project-detail.js`, `stage-sheets.js`, `collection-detail.js`, `combine-sheet.js`, `clays.js` | Sửa chữ theo bản gốc (Delete Project, Project not found, footer giai đoạn, Combine) | Lệch chữ so với gốc |
| 2026-12-02 | `views/test-tile-import.js`, `views/glazes.js` | Import Test Tiles | Thiếu tính năng |
| 2026-12-02 | `ui/crop.js`, `project-detail.js`, `collection-detail.js` | Crop ảnh (Reposition) | Thiếu tính năng |
| 2026-12-02 | `views/stage-sheets.js` | Kiln Info | Thiếu so với gốc |
| 2026-12-02 | `core/images.js`, `views/glaze-detail.js` | Thông báo lỗi ảnh; toast "No enabled materials" | Thiếu so với gốc |
| 2026-12-02 | `css/library.css` | `.icon-btn` chỉ áp trong `.view`; nhãn Settings không cố định 88px | Nút menu bị nền xám, nhãn xuống dòng |
| 2026-12-02 | `index.html`, `js/data/constants.js`, `views/login.js`, `package.json`, `js/mock/idb.js`, skill | Đổi tên Pottery Pal thành MENGOOMS (database mới `mengooms_clone`) | Yêu cầu của chủ dự án |
| 2026-12-02 | thư mục gốc | `gooms.men` thành `MENGOOMS` | Yêu cầu của chủ dự án |
| 2026-12-02 | `docs/state/*` | Tạo bộ file trạng thái | Bảo trì giai đoạn 4 |
| 2026-12-02 | `core/dom.js`, `core/http.js`, `core/store.js`, `data/constants.js`, `data/derive.js`, `views/piece-actions.js`, `views/support.js` | Gỡ 10 export không ai dùng: `LIMITS`, `collectionStage`, `bindActions`, `timeAgo`, `formatDate`, `toNumber`, `inList`, `STORES`, `renderAsync`, `advanceStage`; gỡ import thừa `Records`, `nextStage`, `projectStage` ở `piece-actions.js` | Chủ dự án duyệt dọn mã chết. Bản gốc từng file lưu ở thư mục scratchpad của phiên (không nằm trong dự án) |
| 2026-12-02 | `views/clays.js` | Bỏ dấu chấm cuối chữ rỗng Clays: "Tap + to add your first clay body" | Khớp ảnh gốc `desktop-clays.jpg` |
| 2026-12-02 | `views/glazes.js`, `css/library.css` | Nút Add của Glazes thành nút tròn cobalt chỉ có dấu +; `.tabs` thành viên thuốc `fit-content`, tab đang chọn nền cobalt chữ trắng | Khớp ảnh gốc `desktop-glazes-testtiles.jpg` (đo: tabs rộng 329px, nút 34px ở khung 1600px) |
| 2026-12-02 | `views/test-tiles.js`, `css/library.css` | Bộ chọn Feed/Favorites/Clay Body gọn (bỏ `segmented--full`), thêm `.tt-seg` | Khớp ảnh gốc (đo: rộng 231px) |

| 2026-12-02 | `tools/dong-bo-github.ps1`, `BAN-GIAO.md`, skill `tiep-tuc-mengooms` | Thêm script đồng bộ Drive lên GitHub; cậu cho phép tự push sau mỗi lần sửa | Cậu muốn GitHub luôn khớp Drive |
| 2026-12-02 | skill `ket-thuc-mengooms`, `BAN-GIAO.md` | Thêm skill chốt phiên (kiểm, ghi tài liệu, đẩy GitHub, kiểm Pages) | Cậu hay /clear, cần chắc mọi thứ đã lưu |

Bản gốc 4 file trước khi sửa: `docs/archive/backup-truoc-sua-glazes-2026-12-02/`.

## Quét tĩnh 2026-12-02: export không ai import (26)
Chưa xóa, chỉ ghi nhận. Có thể là API dùng sau.
`constants.js`: GLAZE_LOCATIONS, LIMITS. `records.js`: normalizeLayers, or. `derive.js`: groupBy, collectionStage, layerMatchesGlaze, newestTilePhoto. `mock/server.js`: HttpError. `mock/seed.js`: potImage. `core/dom.js`: $, $$, el, bindActions, timeAgo, formatDate, toNumber. `core/http.js`: inList. `core/store.js`: STORES. `ui/overlay.js`: topSheet. `views/support.js`: renderAsync. `piece-actions.js`: advanceStage. `clays.js`: editClay. `glazes.js`: deleteGlazeRecord. `test-tiles.js`: tileView, openTileForm.
Kiểm Grep toàn `js/` (đếm số lần tên xuất hiện): 10 tên chỉ xuất hiện 1 lần, tức chỉ có chỗ định nghĩa, không nơi nào dùng: `LIMITS`, `collectionStage`, `bindActions`, `timeAgo`, `formatDate`, `toNumber`, `inList`, `STORES`, `renderAsync`, `advanceStage`. Các tên còn lại được dùng nội bộ trong chính file định nghĩa (chỉ không ai import từ ngoài), nên không phải mã chết. `$` và `$$` của `core/dom.js` không ai import; nhiều view tự định nghĩa `$` riêng, chưa kiểm từng chỗ.

## 2026-12-02: gỡ import thừa
`js/views/project-detail.js`: bỏ import `displayPhoto`. `js/views/glazes.js`: bỏ import `tileLayers`, `tilePhotos`. Lý do: Grep xác nhận không dùng trong file. Đính chính ghi chú cũ: `Records` (data/library.js:36) và `FORMING_METHODS` (views/settings.js:73) có dùng, không phải import thừa. `node --check` cả 2 file đạt. Sao lưu: `docs/archive/backup-import-thua-2026-12-02/`.

## 2026-12-02: đổi CSS sang Moon Design System
`css/tokens.css` viết lại: nhóm `--moon-*` (piccolo, jiren, hit, heles, beerus, goku, gohan, zeno, bulma, trunks, goten, popo + supportive chichi, roshi, dodoria, cell, raditz, whis, frieza, nappa, krillin) lấy từ Figma (Colors: Main sáng/tối, Supportive). Biến cũ ánh xạ vào: accent=piccolo, cobalt và terracotta=piccolo, sage=hit, danger=dodoria, success=roshi, stage-active=whis, stage-firing=raditz, stage-complete=roshi (chọn để chữ trắng đọc được). Font `DM Sans` đứng đầu danh sách, KHÔNG nạp từ mạng. `base.css:130` `.btn-primary` và `pieces.css:15` `.pj-chip.is-on` đổi từ nền đen sang `--accent`. `library.css`: 3 màu sao vàng cố định đổi sang `--moon-krillin`. Đo từ ảnh chụp vì Figma trả dạng hình: jiren sáng #e9e8f6, jiren tối #201d41, heles tối #1e1e1e. Tự đặt (không có trong Figma): accent-hover (#3f3993 sáng, #6159d3 tối), text-2 tối (trắng 72%), fill tối, backdrop. Chưa đọc: trang Type, Shadow, Grids, Components (bo góc, cỡ chữ, bóng vẫn là giá trị cũ). Sao lưu: `docs/archive/backup-moon-design-2026-12-02/`. Xem thử bằng cách nhúng token vào trang Pages (mã cũ), chưa chạy mã Drive.

## 2026-12-02 (đợt 2): Moon Design System, chữ, bóng, bo góc, Button
Đọc thêm từ Figma: Type, Shadow, Button (States). `css/tokens.css`: thêm `--shadow`, `--shadow-md`, `--shadow-lg`, `--shadow-xl` (đúng giá trị Light/Dark shadow-sm,md,lg,xl), `--focus-ring` (0 0 0 4px piccolo 20%), thang chữ `--fs-xs..3xl`. Heles tối đổi thành `rgba(255,255,255,0.08)` (nếu để màu đặc thì hover nút che mất nền). `css/base.css`: body 16px, line-height 1.5; focus dùng `--focus-ring` thay outline cobalt; `.btn` theo Moon (padding 12/16, bo 8px, chữ 16/24 đậm 700, hover phủ heles, disabled 0.32), `.btn-secondary` thành outline viền trunks; `.page-title` và `.detail-title` 32/40, letter-spacing -0.5px. `css/components.css`: sheet dùng shadow-xl, alert dùng shadow-lg và bo 12px, switch focus dùng `--focus-ring`. Sao lưu: `docs/archive/backup-moon-design-2026-12-02/`. Chưa chạy mã Drive; xem thử bằng nhúng CSS vào trang Pages.
Chưa làm: font DM Sans (cần file font, không nạp từ mạng), Chip, Tabs, Segmented, Switch, Text input, Modal, Menu theo trang Components (chưa đọc), `forms.css`, `pieces.css`, `library.css` còn kích thước cũ.

## 2026-12-02 (đợt 3): Chip và Switch theo Moon
Đọc từ Figma (chỉ phần mô tả chữ, vì chạm giới hạn gọi công cụ gói Starter nên không lấy được get_design_context cho Chip, Switch, Segmented, Text input, Tabs, Menu, Modal). `css/components.css`: `.chip` cao tối thiểu 32px (cỡ sm), viền 1px beerus, nền trong suốt, hover phủ heles, disabled 0.32; `.chip.active` bỏ viền, giữ nền inline. `.switch` 44x24 (cỡ xs mặc định), nút gạt 20px, bật dùng `--accent`, tắt dùng beerus, disabled 0.32 và cursor not-allowed. Bo góc chip và màu tắt của switch là suy đoán, Figma chưa xác nhận. Chưa làm: Segmented (cao 40px sm, 48px md), Tabs, Text input, Menu, Modal, `forms.css`, `pieces.css`, `library.css`, font DM Sans. Chưa xem trên trình duyệt.

## 2026-12-02: bỏ mục Get the iPhone App và Get the Android App
`js/ui/shell.js`: xóa 2 dòng khỏi `FOOT_LINKS`. Theo yêu cầu của chủ dự án. Hệ quả: app không còn link ngoài nào ở thanh bên (trước đó là 2 link ngoài duy nhất). Sao lưu: `docs/archive/backup-bo-app-store-2026-12-02/`. `node --check` đạt.

## 2026-12-02: nút Fill with AI (New Clay, New Glaze, New Test Tile)
Mới: `server/ai-proxy.mjs` (+ `server/README.md`), `js/core/ai.js`, `js/ui/ai-import.js`. Sửa: `js/views/library-sheets.js` (New Clay, New Glaze: nút AI, hàm điền, các hook redraw cho ảnh, tag, recipe), `js/views/test-tiles.js` (New Test Tile: nút AI, `fillWithAi`), `js/views/settings.js` (mục AI Import: Server, Token, Test connection), `js/ui/icons.js` (không đổi cuối cùng, `sparkle` đã có), `css/forms.css` (`.ai-btn`). Theo ADR-006: ngoại lệ có chủ ý của quy tắc không kết nối ra ngoài. Kết quả AI được chuẩn hóa theo danh sách của app (cone, loại đất, atmosphere, method, location, unit); giá trị lạ bị bỏ. Tile: layers bị thay bằng kết quả AI, ảnh thêm vào làm ảnh tile. Sao lưu: `docs/archive/backup-ai-import-2026-12-02/`. `node --check` đạt mọi file. CHƯA chạy thử thật: chưa có khóa OpenAI, chưa khởi động máy chủ, chưa bấm nút trên trình duyệt.

## 2026-12-02: máy chủ AI chuyển sang Gemini
`server/ai-proxy.mjs`: thêm `askGemini` (generateContent, header x-goog-api-key, schema qua responseJsonSchema), chọn Gemini khi có `GEMINI_API_KEY`, không thì OpenAI. Model mặc định gemini-3.5-flash-lite, tự thử gemini-2.5-flash-lite khi 404. `/health` thêm `provider`. Chữ trong `js/ui/ai-import.js`, `js/views/settings.js` đổi từ OpenAI sang "AI service". `server/README.md` viết lại cho Gemini. Cách gọi lấy từ tài liệu Google (tên model và cú pháp do subagent đọc, chưa kiểm bằng khóa thật). Lưu ý gói miễn phí: Google có thể dùng nội dung gửi đi. Sao lưu: `docs/archive/backup-ai-import-2026-12-02/server__ai-proxy.openai-only.mjs`.
| 2026-12-02 | `server/ai-proxy.mjs`, `js/core/ai.js`, `js/ui/ai-import.js`, `server/chay-ai-an.vbs`, `server/dung-ai.ps1` | Fill with AI lấy cả ảnh sản phẩm (og:image) từ link cho Clay và Glaze, chỉ khi chưa chọn ảnh; thêm chạy ngầm khi đăng nhập Windows (lối tắt Startup) và file tắt | Cậu yêu cầu; ảnh tải qua cùng lớp chặn địa chỉ nội bộ, tối đa 4 MB |
| 2026-12-02 | `js/views/login.js`, `js/core/auth.js`, `js/mock/server.js`, `css/auth.css` | Bỏ đăng nhập Apple và Google (vốn tự vào tài khoản demo). Đăng nhập bằng login id + mật khẩu; ô xác nhận mật khẩu khi đăng ký | Cậu không muốn ai tự tiện đăng nhập |
| 2026-12-02 | `js/mock/accounts.js` (mới), `js/mock/server.js` | Tài khoản có vai trò admin/user, khóa tài khoản, mật khẩu PBKDF2 có muối (tài khoản cũ nâng cấp khi đăng nhập), chặn thử sai 5 lần/30 giây, mở hoặc đóng đăng ký. Tài khoản demo Apple/Google bị khóa, không xóa | Nhiều user, dữ liệu riêng |
| 2026-12-02 | `js/views/admin.js` (mới), `routes.js`, `router.js`, `views/settings.js` | Trang `#admin`: tạo user, đổi mật khẩu, khóa/mở, đổi vai trò, xóa user kèm dữ liệu, ảnh, sao lưu; đóng/mở đăng ký. Vào từ Settings > Account (chỉ admin) | Quản lý đăng nhập |
| 2026-12-02 | `js/mock/history.js` (mới), `js/views/backups.js` (mới), `mock/server.js`, `main.js` | Sao lưu lịch sử live theo từng user: chụp snapshot 4 giây sau mỗi thay đổi (bỏ qua nếu không đổi), giữ 200 bản trong 2 ngày rồi 1 bản/ngày tới 60 ngày; khôi phục, sao lưu ngay, tải và nhập file. Trang `#backups` (admin xem được của user khác). Đổi SEED_VERSION không còn xóa tài khoản và lịch sử | Cậu yêu cầu |
| 2026-12-02 | `js/core/folder-backup.js` (mới), `js/mock/history.js`, `js/views/backups.js`, `js/main.js` | Chép sao lưu live vào một thư mục trên máy (ví dụ trong Google Drive) qua File System Access: `<login>/latest.json`, `history/<giờ>.json` (giữ 150 bản), `photos/...`. Mỗi user chọn thư mục riêng; trình duyệt có thể hỏi quyền lại sau khi khởi động | Cậu muốn lưu ngoài trình duyệt; repo GitHub công khai nên không dùng |
