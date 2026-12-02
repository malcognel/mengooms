# Tính năng Pro (mô phỏng từ mã + trang App Store công khai)

Nguồn: `src/js/views/paywall.js` (FEATURES, ProGates), `src/js/store.js`, `src/js/router.js`, và lookup công khai App Store (iTunes lookup id6761583907, bản iOS 5.2.2; web app hiển thị Version 4.1.0). Không mua gì, không bấm nút mua. Tài khoản thử là Free.

## Bảng giới hạn Free và Pro
| Tính năng | Free | Pro | Nguồn |
|---|---|---|---|
| Số piece + collection | tối đa 20 (`FREE_PIECE_LIMIT`) | không giới hạn | paywall.js `canCreatePiece` |
| Collection (nhóm batch, có số lượng) | khóa: "Collections are a Pro feature." | có | `canCreateCollection` |
| Glaze layer mỗi piece | tối đa 2 (`FREE_GLAZE_LAYER_LIMIT`) | không giới hạn | constants.js |
| Ảnh mỗi piece và mỗi collection | 3 | không giới hạn | project-detail.js:292, collection-detail.js:276 |
| Kiln (thực thi trong mã web) | tối đa 1 ("Free accounts can save one kiln.") | nhiều | studio.js:39 |
| Studio (mô tả App Store/paywall) | 1 | nhiều | FEATURES + App Store; mã web chỉ thấy cổng ở kiln, chưa thấy cổng riêng cho studio |
| Gộp project thành collection | khóa ("Combining projects into a collection is a Pro feature.") | có | projects.js:272 |
| Test tile | tối đa 100 (`FREE_LIMIT`); nhập thêm bị khóa | không giới hạn | test-tiles.js:5, test-tile-import.js:352 |
| Giai đoạn tùy chỉnh (thêm, đổi tên, ẩn, sắp xếp) | khóa: "Editing stages is a Pro feature." | có | `redirectFor('#edit-stages')` |
| Đồng bộ đám mây (web) | **có, kể cả Free** khi đã đăng nhập (`app.js:5-8`; runtime: POST/PATCH `ud_*` từ tài khoản Free). Chữ "keep data in this browser only" ở `#login` đã lỗi thời | có | `app.js`, runtime |
| Đồng bộ trên iOS/Android | Pro (theo chú thích mã) | có | `app.js:5` |
| Xuất/nhập dữ liệu (ZIP + CSV, kèm ảnh) | không | có | chỉ có trong mô tả App Store; **web `settings.js` không có mục xuất/nhập** |
| Pro dùng chung mọi nền tảng | | một lần mua mở khóa iPhone, Android, web | FEATURES |

Free còn có: thư viện glaze đầy đủ, truy cập Community. (App Store)

## Cách web chặn Pro
- `ProGates.redirectFor(route)` chạy trong router trước khi hiển thị route: `#new-project` (quá 20), `#new-collection`, `#edit-stages` → mở paywall rồi chuyển về `#projects` hoặc `#settings`.
- `App.requirePro(lý do, nguồn)` mở `Paywall.open`. Chưa đăng nhập thì hỏi "Sign in to upgrade".
- Menu "New Piece"/"New Collection" ở `#projects` cũng gọi cùng cổng.

## Paywall (đã thấy trên màn hình)
Hộp thoại "Pottery Pro": biểu tượng ngọn lửa, tiêu đề, "Unlock the full studio experience", dòng lý do (ví dụ "Editing stages is a Pro feature."), 8 dòng tính năng (icon + tên + mô tả): Multiple Studios, Unlimited Glaze Layers, Unlimited Photos, Batch Collections, Cloud Backup & Sync, Pro Everywhere, Unlimited Projects, Custom Stages. Nút Close.
Phần gói giá: tải từ RevenueCat (hai gói Monthly và Lifetime; Monthly có nhãn "N-DAY FREE TRIAL" nếu có dùng thử; giá lấy động, không có giá cứng trong mã). Thanh toán qua Stripe qua RevenueCat. Nếu chưa cấu hình khóa hoặc tải giá lỗi → hiện nút "Upgrade in the iPhone App" và "Upgrade in the Android App". Chưa xem được giá thật vì không bấm vào luồng mua.
Chân trang: Terms of Service, Privacy Policy (`/terms`, `/privacy`).
Sau khi mua: "You're a Pro!", đóng hộp thoại sau 1,4 giây, gọi `App.checkPremium()`, `Router.resolve()`, `Sync.sync()`.

## Gợi ý khi dựng clone
- Dựng một cờ `premium` và hàm `requirePro(reason)`; mọi giới hạn đi qua một chỗ.
- Giữ nguyên số liệu giới hạn (20 piece / 2 lớp men / 3 ảnh / 1 kiln) nếu muốn giống bản gốc.
- Phần thanh toán: dùng nhà cung cấp riêng của cậu; không dùng khóa RevenueCat gốc.

## Bổ sung từ app iOS (ảnh cậu gửi, bản 5.2.2)
- Giá thật trong App Store (VND): **Monthly 149.000đ/tháng, dùng thử 3 ngày; Lifetime 799.000đ, mua một lần** (`ios-app-ui.md` ảnh #35). Giá web vẫn chưa thấy.
- Danh sách 8 tính năng trên paywall iOS: Multiple Studios, Unlimited Glaze Layers, Unlimited Photos, Batch Collections, Cloud Backup & Sync, Web Access, Quick Access Shortcuts, Data Export (CSV). Khác danh sách trên paywall web (Pro Everywhere, Unlimited Projects, Custom Stages).
- Xuất/nhập ZIP + CSV tồn tại trên iOS (khóa Pro) nên mô tả App Store là đúng; chỉ web không có.
- Kiln: tài khoản thử trên iOS có 2 kiln dù hiện "Upgrade to Pottery Pro" (nghĩa là chưa Pro?), trong khi web giới hạn 1 kiln. Chưa giải thích được.

## Chưa kiểm chứng
- Giá và gói trên web (iOS đã có, xem trên).
- Hành vi các tính năng Pro sau khi mở khóa (cần tài khoản Pro, hoặc xem trên bản iOS).
- Xuất/nhập ZIP + CSV: chỉ có mô tả App Store, chưa thấy mã trên web.
- Giới hạn "1 studio": mã web chỉ giới hạn 1 kiln; chưa thấy cổng riêng cho studio.
