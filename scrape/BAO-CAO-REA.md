# Báo cáo REA tổng hợp: Pottery Pal web app (`https://potterypal.info/my/`)

**REA ở đây = Runtime Evidence Analysis:** chỉ coi là xác nhận khi đo/bắt được trên trang đang chạy (DOM, CSSOM, computed style, request mạng, hành vi thật). Mã nguồn đã lưu dùng để đọc payload và cấu trúc; nó đã được diff khớp 100% với bản live (41 file) nên là nguồn đáng tin nhưng vẫn ghi là **[S]**, không phải **[R]**. Nếu cậu muốn "REA" mang nghĩa khác, nói để tớ đối chiếu lại.

Tài khoản thử: Free, đã đăng nhập, theme tối. Dữ liệu thử đã xóa (xóa mềm).

## Ba phần báo cáo
| Phần | File | Nội dung chính |
|---|---|---|
| 1. Kiến trúc và sitemap | [sitemap.md](sitemap.md), [tech-stack.md](tech-stack.md) | 23 route, shell (sidebar/drawer), 36 sheet, 47 popover menu, hộp thoại, trạng thái; stack JS thuần |
| 2. Design system | [design-tokens.md](design-tokens.md) | màu sáng/tối, typography đo được, spacing, radius, shadow, layout, breakpoint |
| 3. Tính năng và luồng dữ liệu | [feature-map.md](feature-map.md), [api.md](api.md) | 43 tính năng ↔ endpoint ↔ payload ↔ trả về, phân tầng REA/mã/suy đoán, cột bảng |
| Mobile | [ios-app-ui.md](ios-app-ui.md) | 66 ảnh app iOS (bản 5.2.2) do cậu cung cấp: màn hình, giá Pro, màu, khác biệt với web |
| Phụ | [trace-chi-tiet.md](trace-chi-tiet.md) (truy vết trigger, luồng xử lý, mạng và lưu trữ, trường hợp biên, phần server không thấy), [pro-research.md](pro-research.md) (nghiên cứu đối thủ, đề xuất tính năng Pro), [pro-features.md](pro-features.md), [flows.md](flows.md), [spec.md](spec.md), [ui-walkthrough.md](ui-walkthrough.md), `screenshots/`, `src/` | giới hạn Free/Pro, luồng, spec dựng clone, diễn giải từng màn, 6 ảnh, mã nguồn đã che khóa |

## Số liệu cốt lõi (đều đo lại trong phiên này)
| Mục | Giá trị | Cách xác nhận |
|---|---|---|
| Route | 23 | `Router.routes` trên trang live |
| Script nạp | 41 (36 cục bộ + supabase-js, purchases-js, 3 file PostHog) | `document.scripts` |
| Framework | không có | globals + DOM markers |
| PostHog | 1.456.5, `api_host: /ingest` | `posthog.version/config` |
| Biến màu | 28 khai báo sáng, 19 ghi đè tối | CSSOM |
| Breakpoint | 899, 700, 640, 480, 420, 360 (+ dark, reduced-motion, hover) | CSSOM = tổng hợp từ 4 file CSS |
| Sheet | 36 lời gọi `UI.sheet` | mã; ≥5 sheet/hộp mở thật |
| Sidebar | 68px (thu gọn) đo thật; 232/264px từ mã | computed + CSS |

## Lỗi/mâu thuẫn tìm thấy trong vòng kiểm tra này và đã sửa
| # | Phát hiện | Bằng chứng | Sửa |
|---|---|---|---|
| 1 | Tài liệu cũ nói Free chỉ lưu trong trình duyệt. **Sai:** web đăng nhập luôn ghi Supabase (`App.cloud() = Auth.isLoggedIn()`); tài khoản Free gửi POST/PATCH `ud_*` thật. Chữ "Free accounts keep data in this browser only" ở `#login` là chữ lỗi thời của chính app | `app.js:5-8` + request thật | `api.md`, `pro-features.md`, `spec.md`, `flows.md` |
| 2 | Bảng `ud_preferences` mã có gọi nhưng server báo không tồn tại | phản hồi lỗi thật | `api.md` |
| 3 | Nút Join Community ẩn danh vẫn tạo 1 hàng `community_profiles` (display_name rỗng) | đọc lại hàng thật | `feature-map.md`, `api.md` |
| 4 | Sheet `medium` và `large` rộng bằng nhau (560px), chỉ khác chiều cao; bản trước ghi nhầm | `components.css:15-36` | `sitemap.md` |
| 5 | Nút `.btn-primary` ở theme tối đảo màu (nền #F5F5F4), không dùng accent | computed style | `design-tokens.md` |
| 6 | Bản trước ghi "21 route", thực tế 23 | `Router.routes` | đã sửa từ trước |
| 7 | Bản trước ghi nhầm `community_menu` là bảng | `community.js:499` | đã sửa từ trước |

## Giới hạn còn lại (không che giấu)
- Không chạy thật: đăng bài, thích, lưu, bình luận, follow, tham gia studio (hành động công khai lên người khác), thanh toán, OAuth. Phần này là **[S]**.
- 66 ảnh cậu gửi là **app iOS gốc**, không phải web mobile. Mobile của **web** sau đăng nhập vẫn chưa có; mobile 375px chỉ chụp ảnh màn đăng nhập/community bằng trình duyệt thứ hai (chưa đo computed style).
- Không đo computed style của thẻ piece/glaze/test tile (tài khoản không còn dữ liệu thật).
- Schema trả về của `get_user_profile`, `get_user_posts`, `search_studios`; chính sách RLS; cột `ud_defect_observations`: chưa biết.
- Hai hàng thử ("ZZ Test Material", "ZZ Test Clay") đã xóa mềm trên server; hàng `community_profiles` rỗng tên vẫn tồn tại.
