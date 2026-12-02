# Giao diện app iOS (từ 66 ảnh chụp của cậu)

Nguồn: thư mục `G:\My Drive\gooms.men\mobile ui` (66 ảnh JPG 1320×2868, chụp 14:43-14:47, iPhone, theme sáng). **Số `#N` = thứ tự tên file tăng dần** (ảnh 1 là file đầu tiên). Tớ xem hết 66 ảnh qua 9 bảng ghép; không sao chép ảnh sang đây vì có email tài khoản (ảnh #39) và ảnh của người dùng khác (#26, #28, #29).

## Điều cần biết trước
- **Đây là app iOS gốc (bản 5.2.2, build 11, ảnh #38), không phải web ở khung điện thoại.** Layout khác web: thanh tab dưới, nút Add nổi, thanh trạng thái iOS. Vì vậy không dùng ảnh này làm "mobile view của web"; mobile của web vẫn chỉ có ảnh login/community 375px trong `screenshots/`.
- Giá trị này vẫn rất hữu ích: web `/my` là "port của iOS" (comment trong `pp-api.js`), nên đây là bản gốc để clone đúng tính năng.
- Độ tin cậy: **[Ảnh]** = nhìn thấy trong ảnh. Màu lấy bằng đọc điểm ảnh (sai số ±2 do nén JPG). Chưa có request mạng của app iOS.

## Điều hướng
| Thành phần | Mô tả | Ảnh |
|---|---|---|
| Thanh tab dưới (nổi, bo tròn) | 4 tab: **Projects, Glazes, Community, Settings** (web có thêm Clays ở sidebar; trên iOS Clay nằm trong Settings > Materials Tracking > Clay Library) | #1-#66 |
| Nút Add nổi (+ Add, nền terracotta) và nút ? (Helpful Tips) bên trái | trên My Pieces | #1 |
| Biểu tượng ngọn lửa (góc phải trên My Pieces) | chưa rõ chức năng (có thể là Pro/paywall) [I] | #1 |
| Tiêu đề lớn kiểu iOS (My Pieces, Glaze Library, Community, Settings) | | #1,#8,#26,#30 |

## Danh sách màn hình và trạng thái
| Màn | Nội dung thấy được | Ảnh |
|---|---|---|
| **My Pieces** (rỗng) | ô tìm "Search by name, glaze, clay, studio…", hàng chip lọc cuộn ngang (All, In Progress, Shared, Draft, Project, Bisque Kiln, Glazing, Firing Kiln, Complete, Sold, Archived), trạng thái rỗng "No pieces yet / Tap + to track your first piece" | #1,#3-#5 |
| My Pieces (có dữ liệu) | thẻ: ảnh vuông, tên, "đất · hình thức" (vd "TOFFEE Caramel Stoneware · Mug"), chip giai đoạn (Bisque Kiln), mũi tên | #2 |
| Menu **+ Add** | 3 mục: Combine into Collection, New Collection, New Piece | #5 |
| **New Piece** (sheet) | Cancel / Save (khóa tới khi đủ); khung ảnh (Library, Camera); Name, Form, Clay Body (Select… + nút +), Method (Wheel Thrown), Location, Kiln (My Kiln · Cone 6); Wet Weight (lb/kg, 0 lb / 0 oz); Dimensions (in/cm, L W H); Starting Stage (Draft, Project, Bisque Kiln, Glazing, Firing Kiln…); Notes | #6,#7 |
| **Glaze Library** | tiêu đề, nút chuyển layout + nút + (xanh cobalt); ô tìm; 3 tab: Individual, Combinations, Test Tiles; hàng phụ ở Test Tiles: Feed, Favorites, Clay Body | #8-#16 |
| Menu layout | Cards / List (có dấu tick) | #9 |
| Individual (danh sách) | thẻ glaze: ảnh, tên, hãng · cone, nhãn Food Safe, "Matches Studio", tag | #10 |
| Combinations | thẻ: ảnh, "A → B → C", "1 test tile", chip `#1 Tên`, `#2 Tên` | #11 |
| Test Tiles: Feed | ảnh lớn, tiêu đề "2x A over 3x B", chip, tim | #8,#12 |
| Test Tiles: Favorites (rỗng) | "No favorites yet / Tap the heart on a test tile to save it here." | #14 |
| Test Tiles: Clay Body | nhóm theo đất (B-Mix 5, số lượng), mở/đóng | #15,#16 |
| **Filter Test Tiles** (sheet) | Clear / Done; Clay body (gõ để tìm), Glaze (gõ để tìm), Cone, Atmosphere, Minimum rating (Any) | #13 |
| Menu **+** của Glaze Library (tab Test Tiles) | Log Test Tile, Log Individual Glaze | #16 |
| **New Test Tile** | Photos* (0/4; Library, Camera; chú thích "The feed shows the first two photos…"), Glaze Layers (+ Add Glaze), Clay Body (Select… + nút +), Firing: Kiln, Cone, Atmosphere (Oxidation), Fired (ngày); Rating 5 sao; Name (tùy chọn); Notes; dòng lỗi "Add at least one photo to save." | #17,#20-#23 |
| **Add Glaze Layer** (sheet) | Add & Next / Add; Glaze (Select a glaze…, Add New Glaze); Application: Location (Inside, Outside, Rim, Foot…), Method (Dip, Pour, Brush, Spray); Timing: Hold Time (3 sec, − / +); Notes | #18 |
| Picker (popover) | Clay body (Recent + nhóm theo cone), Kiln (None / My Kiln · Cone 6), Cone (Cone 01 … Cone 12, tick), Atmosphere (Not set, Oxidation, Reduction, Soda, Raku, Pit, Wood, Other) | #20-#23 |
| **New Clay** | Name, Brand, Firing Range, Clay Type (Stoneware), Primary Cone (Cone 6), Color (Wet) / (Fired), Shrinkage, Material Cost (công tắc "Track cost for this clay"), Food Safe (bật), Photo (Library/Camera), Notes | #19,#44,#45 |
| **New Glaze** | Name, Brand, Glaze Code, Firing Range, Primary Cone, Food Safe (tắt), Tags (+), Recipe (thu gọn), Photo, Notes | #24,#25 |
| **Community** | tìm bài + bộ lọc + "All"; 5 tab Global/Following/Explore/Studio/Saved; thẻ khuyến mãi "Create your first post · Post 3 pieces and get a free month of Premium" (đóng được); thẻ bài | #26 |
| Community: tab Studio (chưa tham gia) | "Join Your Studio" + mô tả; Search by Name / Enter Code; "Join a Studio" + ô tìm | #27 |
| **Chi tiết bài** | Back, tiêu đề, tim, bookmark; tác giả; ảnh; bảng Form/Clay Body/Method; GLAZES (1 lớp: Outside · Dip · 1 coat · 3 sec dip); số tim và bình luận; COMMENTS + ô "Add a comment…" + nút gửi | #28,#29 |
| **Settings** | thẻ "Upgrade to Pottery Pro / Unlock all features"; Studio (Studio Connection, Notifications); Workflow (Edit Stages có khóa + "8 of 8 stages visible", Save New Photos to My Phone); Defaults (Default Clay, Default Method, My Kilns "2 kilns"); Materials Tracking (Clay Library, Glaze Components "44 materials enabled", Clay Costs); Data (Export Data (ZIP) khóa, Import Data (ZIP/CSV) khóa); Stats (Projects, Glazes, Kilns, Clays); About (Pottery Pal on the Web → potterypal.info/my, Version 5.2.2 (11)); Appearance (System / Light / Dark); Account (tên, Auth Status "Authenticated", Email, Sign Out, Delete Account); Cloud Sync (nhãn Pro, "Upgrade to sync across devices"); Helpful Tips; email hỗ trợ; Leave a Review; Hide Help Button | #30,#36-#40 |
| **Studio Connection** | Search by Name / Enter Code ("Enter studio code" + Look Up); Done | #31,#32 |
| **Notifications** | cảnh báo "Notifications are off…"; Reminders: Stage reminders (bật) với Project 7 days, Bisque Kiln 3, Glazing 3, Firing Kiln 3 (− / +); Check-in reminders (bật, 10 ngày); Studio (mô tả cảnh báo lò) | #33,#34 |
| **Pottery Pro** (paywall) | Close; 8 tính năng: Multiple Studios, Unlimited Glaze Layers, Unlimited Photos, Batch Collections, Cloud Backup & Sync, Web Access, Quick Access Shortcuts, Data Export (CSV); gói **Monthly 149.000đ/tháng, nhãn "3-DAY FREE TRIAL"**; **Lifetime 799.000đ, mua một lần** | #35 |
| **My Kilns** | ghi chú "Your kiln data stays on your device. Add your kilns and cone temps to auto-fill projects. This data is private and never shared."; mỗi kiln: tên, nhãn Active, "Bisque Cone 06 · Firing Cone 6 · Oxidation"; nút + | #42 |
| Menu Method (Default Method) | None, Wheel Thrown, Handbuilt, Slip Cast, Coiled, Pinched, Slab Built, Other | #41 |
| **Clay Library** | thẻ đất: ảnh, tên, hãng · loại, chip cone, màu; nút nổi "+ Clay"; một thẻ có giá "$2,00/kg" | #43 |
| **Glaze Components** | nhóm: Boron Sources, Silica & Alumina, Feldspars, Alkaline Earth Fluxes, Binders & Suspenders, Colorants & Opacifiers, Other; mỗi vật liệu có công tắc, nhãn Default; nút + | #46-#50 |
| **Clay Costs** | thẻ "tên · Linked to Clay Library · $/kg"; "Add Clay Cost": Select Clay (Choose from library…), "Enter name manually instead", Cost $ per lb/kg; "Edit Clay Cost": Link to Clay | #51-#54 |
| **Helpful Tips** (11 trang, chấm tiến trình) | Settings/Defaults, Join Your Studio, Navigate Your Projects (vuốt phải: Next Step, vuốt trái: Delete), Collections & Batches (+ hộp "Remove from Collection?"), Combine into Collections, Custom Stages, Creating Glazes, Glaze Combinations, Sharing, Action Button Shortcut, "Ready to Get Started?" (Got It!) | #55-#66 |

## Màu đo từ ảnh [Ảnh]
| Vai trò | Hex | So với web |
|---|---|---|
| Nền trang | #F9F9F9 | web sáng dùng kem #F6F1EA (khác) |
| Thẻ | #FFFFFF | = `--bg-card` |
| Nút chính (Add, Next, Monthly) | #C66145 (~#C86347) | ≈ `--terracotta` #C76147 |
| Cobalt (tab đang chọn, nút +) | #4C72B1 | ≈ `--cobalt` #4D73B3 |
| Thanh Lifetime | #27262C | – |
Kết luận: bảng màu thương hiệu (terracotta, cobalt) trùng web; nền và kiểu thành phần theo chuẩn iOS (nhóm xám nhạt, thanh tab nổi, sheet bo lớn).

## Khác biệt iOS so với web (đã thấy, cần cân nhắc khi clone)
| Chủ đề | iOS (ảnh) | Web (mã/runtime) |
|---|---|---|
| Điều hướng | tab dưới 4 mục; Clay trong Settings | sidebar 4 mục kèm Clays; <900px: topbar + drawer |
| Danh sách tính năng Pro | Multiple Studios, Unlimited Glaze Layers, Unlimited Photos, Batch Collections, Cloud Backup & Sync, **Web Access, Quick Access Shortcuts, Data Export (CSV)** | web FEATURES: …, Pro Everywhere, Unlimited Projects, Custom Stages |
| Giá | Monthly 149.000đ + dùng thử 3 ngày; Lifetime 799.000đ (tiền VND theo App Store) | chưa thấy giá web (RevenueCat Web động) |
| Xuất/nhập dữ liệu | có (Export ZIP, Import ZIP/CSV), khóa Pro | không có trong `settings.js` |
| Kiln | "2 kilns" ở tài khoản thử trên iOS; "dữ liệu kiln nằm trên thiết bị" | web: Free giới hạn 1 kiln (`studio.js:39`) và kiln lưu cloud (`ud_studios`) → **mâu thuẫn chưa giải thích** [I]: giới hạn có thể chỉ áp ở web hoặc điện thoại là Pro |
| Cloud Sync | tính năng Pro ("Upgrade to sync across devices") | web: đăng nhập là ghi cloud, kể cả Free |
| Thông báo / nhắc giai đoạn, Save photos to phone, Action Button, Appearance | có | không có trong web |
| Vuốt thẻ piece: Next Step / Delete | có | web dùng menu |
| Khuyến mãi Community "đăng 3 bài, tặng 1 tháng Premium" | có thẻ | web có `CommunityFreeMonth` (cùng ý) |
