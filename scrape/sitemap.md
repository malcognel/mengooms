# Sơ đồ trang: potterypal.info

Chú giải bằng chứng: **[R]** đo trực tiếp trên trang đang chạy (DOM, CSSOM, mạng); **[S]** đọc từ mã nguồn đã lưu (đã diff khớp bản live); **[I]** suy luận.

Nguồn: duyệt trực tiếp + `src/index.html` + `src/js/app.js`/`router.js`. Không có robots.txt, sitemap.xml (cả hai trả 404).

## Hai phần
| Phần | URL | Công nghệ | Ghi chú |
|---|---|---|---|
| Landing | `https://potterypal.info/` → chuyển về `https://potterypal.my.canva.site/` | Canva Sites | 1 trang, menu Home / Contact / Privacy (cuộn trong trang), nút App Store |
| Web app | `https://potterypal.info/my/` | JS thuần + Supabase, router theo hash | SPA, 1 file `index.html`, mỗi route = 1 `<section id="view-...">` |

## Route của web app (hash)
Nguồn: `Router.register(...)` trong `src/js/app.js` dòng 31-53.

| Route | View id | Cần đăng nhập | Menu cha |
|---|---|---|---|
| `#login` | view-login | Không | |
| `#community` | view-community | Không | Community |
| `#community-post/<id>` | view-community-post | Không (`startsWith('#community')`) | Community |
| `#community-profile/<id>` | view-community-profile | Không | Community |
| `#community-follows` | view-community-follows | Không | Community |
| `#community-activity` | view-community-activity | Không | Community |
| `#studio` | view-studio | Không | Settings |
| `#studio-updates` | view-studio-updates | Không | Settings |
| `#projects` | view-projects | Có | Projects |
| `#project/<id>` | view-project-detail | Có | Projects |
| `#new-project`, `#edit-project/<id>` | view-project-form | Có | Projects |
| `#collection/<id>` | view-collection-detail | Có | Projects |
| `#new-collection`, `#edit-collection/<id>` | view-collection-form | Có | Projects |
| `#glazes` | view-glazes | Có | Glazes |
| `#glaze/<id>` | view-glaze-detail | Có | Glazes |
| `#clays` | view-clays | Có | Clays |
| `#glaze-components` | view-glaze-components | Có | Settings |
| `#clay-costs` | view-clay-costs | Có | Settings |
| `#kilns` | view-kilns | Có | Settings |
| `#edit-stages` | view-edit-stages | Có | Settings |
| `#settings` | view-settings | Có | |

Quy tắc điều hướng (từ `router.js`): chưa đăng nhập mà vào route không công khai → về `#login`. Đã đăng nhập mà vào `#login` → về `#community`. Route lạ → `#community` hoặc `#login`. Có thêm kiểm tra paywall `ProGates.redirectFor(route)`.

Menu trái: Community, Projects, Glazes, Clays; dưới cùng: Get the iPhone App, Get the Android App, Settings. Nút thu gọn menu.

## Xác nhận route bằng runtime [R]
`Router.routes` trên trang live có đúng 23 mẫu: `#login #projects #glazes #clays #project #glaze #collection #new-project #edit-project #new-collection #edit-collection #community #community-post #community-profile #community-follows #community-activity #kilns #studio #studio-updates #glaze-components #clay-costs #edit-stages #settings`. Khớp bảng trên. Chưa phát hiện route nào ngoài danh sách (không có 404 riêng: route lạ → `#community`/`#login` [S]).

## Khung giao diện (shell) [R]+[S]
| Thành phần | Mô tả | Bằng chứng |
|---|---|---|
| Sidebar desktop (≥900px) | Cố định trái. Rộng 232px mở, 68px thu gọn (`body.sb-collapsed`, lưu `pp_sidebar_collapsed`). Link: Community, Projects, Glazes, Clays; chân: App Store, Google Play, Settings; nút thu gọn | [R] đo 68px; [S] `--sb-w` |
| Topbar + drawer (<900px) | Sidebar biến thành thanh trên có nút hamburger "Open menu" và tên Pottery Pal; mở ra drawer rộng 264px | [R] ảnh mobile 375px; [S] `--sb-w: 264px` |
| Vùng nội dung | Mỗi route = `<section id="view-…">`, chỉ một view hiện | [S] |
| Toast | Phần tử `#toast` (ẩn/hiện class `hidden`) | [S] app.js:165 |
| Banner tải app | Trong `#community`, đóng được (`pp_app_banner_dismissed`) | [R] |

## Modal / sheet (`UI.sheet`): 36 lời gọi, 34 tiêu đề [S]
Kích thước: cả `medium` và `large` đều rộng tối đa 560px; khác nhau ở chiều cao (`large` cao `min(820px, 100dvh-48px)` từ 700px; `medium` theo nội dung). Từ 700px: hộp giữa màn hình, bo 14px; dưới 700px: bottom sheet dính đáy, bo 14px ở hai góc trên (`components.css:15-36`). Đo thực tế sheet "Add Clay Cost" [R]: 560×342, bo góc 14px, nền #1C1917 (tối), header #292524, backdrop rgba(0,0,0,0.6).

| Nhóm | Sheet (tiêu đề) | File |
|---|---|---|
| Piece | Filter Pieces (large), Combine (large), Next Step (large, 2 biến thể), Add Glaze / Edit Glaze / Item N Glaze (large), Add Stage (medium) | projects.js, stage-sheets.js |
| Glaze | New Glaze (large), Add Glaze Layer (large), Filter Glazes (medium), Combination Details (large), Add Ingredient (medium), Glaze Photo (large) | library-sheets.js, glazes.js, glaze-detail.js |
| Clay/Kiln | New Clay (large), Edit Clay (large), New Kiln / tên kiln (medium) | library-sheets.js, library-views.js |
| Thư viện/cài đặt | Add Component (medium), Add/Edit Clay Cost (medium), Add/Edit Stage (medium), Helpful Tips (large) | library-views.js, helpful-tips.js |
| Test tile | New/Edit Test Tile (large), Test Tile (chi tiết, large), Filter Test Tiles (medium), Import Test Tiles (large) | test-tiles.js, test-tile-import.js |
| Community | Create a Post (large), New Post (medium), Filter Posts (large), Share to Community (large, 2 chỗ), Manage Account (medium), Edit Profile (large), 2 sheet không tiêu đề (community.js:947 large, :2101 medium) | community.js, community-pages.js |
| Studio | Edit Display Name (medium) | studio.js |
| Pro | Pottery Pro (paywall, large) | paywall.js |

Đã mở thật [R]: Add Clay Cost, Edit Clay Cost, Add Component, Create a Post, New Post, Set Up Your Profile (hộp onboarding Community), Delete confirm. Phần còn lại [S].

## Popover menu (`UI.menu`): 47 lời gọi trong 11 file [S]
Nhóm mục: ảnh (Take Photo / Photo Library / Remove), picker "None / Not set" (chọn thuộc tính), nút `+` ở Projects (New Piece, New Collection, Combine into Collection), glaze card (Open, Hide, Delete, Cancel; Log Individual Glaze, Log Test Tile, Import Test Tiles), Studio (Select, Set as Primary, Edit Display Name, Download Glaze/Clay Library, Leave Studio, Delete), Community "+" (Create a Post, Share a Project or Collection, Write a Post) [R], test tile (Edit, Delete).

## Hộp thoại nhanh [S]
`UI.confirm` 7 chỗ (vd Delete "…"?, Delete this test tile?, Clear All Components?, Sign in to upgrade); `UI.alert` 19 chỗ. Xác nhận xóa clay component bằng runtime [R].

## Trạng thái hiển thị chính
| Trạng thái | Nơi | Bằng chứng |
|---|---|---|
| Đang tải (spinner giữa màn) | mọi view khi mở | [R] |
| Rỗng (icon + tiêu đề + gợi ý "Tap + …") | Projects, Glazes tab Test Tiles, Clays, Clay Costs | [R] |
| Chưa đăng nhập → `#login` | route không công khai | [R]+[S] |
| Đã đăng nhập, chưa tham gia Community → màn "Get Started" → hộp hồ sơ 2 bước → "Join the Community" | `#community` | [R] |
| Chạm giới hạn Free → paywall "Pottery Pro" | #new-collection, #edit-stages, 21+ piece, 3 ảnh, 3+ lớp men, 2+ kiln | [R] (collection, stages) + [S] |
| Ngoại tuyến | `Sync.initOfflineHandling()` | [S] chưa thử |
| Theme sáng/tối | theo `prefers-color-scheme`; không đặt `data-theme` thì theo hệ thống | [R] máy này tối, `data-theme` rỗng |
| Thu gọn sidebar | `sb-collapsed` | [R] |

## Đã quét / chưa quét
- Đã xem trực tiếp bằng tài khoản Free: landing, `#login`, `#community` (gate + feed), `#community-post/<id>`, `#community-profile/<id>` (chỉ xem), `#community-activity`, `#community-follows`, `#projects`, `#project/<id>`, `#new-project`, `#glazes` (3 tab + Feed/Favorites/Clay Body), `#glaze/<id>`, `#clays`, `#kilns`, `#glaze-components`, `#clay-costs`, `#studio`, `#studio-updates`, `#settings`, `#new-collection` và `#edit-stages` (chỉ thấy paywall).
- Chưa xem trực tiếp: `#collection/<id>`, `#edit-collection`, `#edit-project` (khoá Pro hoặc cần dữ liệu), drawer mobile ở trạng thái mở, mọi màn sau đăng nhập ở 375px.
- Ảnh chụp ở `screenshots/` (6 ảnh). Chi tiết từng màn: `ui-walkthrough.md`.
