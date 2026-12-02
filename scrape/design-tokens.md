# Design system (đo trực tiếp + đối chiếu mã)

Chú giải: **[R]** đo bằng runtime trên trang live (CSSOM/computed style); **[S]** từ file CSS đã lưu (khớp bản live). Mỗi giá trị chính được đo ở cả hai nguồn và trùng nhau; chỗ nào chỉ có một nguồn ghi rõ.

## 1. Bảng màu
Hai theme, khai báo ở `:root` / `:root[data-theme="dark"]` [R][S]. Không đặt `data-theme` thì tối khi hệ thống tối (`prefers-color-scheme: dark`) [R].

| Vai trò | Token | Sáng | Tối |
|---|---|---|---|
| Nền trang (background) | `--bg` | #F6F1EA rgb(246,241,234) | #1C1917 rgb(28,25,23) |
| Bề mặt (surface/card) | `--bg-card`, `--bg-elevated` | #FFFFFF | #292524 rgb(41,37,36) |
| Primary / accent | `--accent` | #8B6F47 rgb(139,111,71) | #C4A574 |
| Accent hover | `--accent-hover` | #7A6240 | #D4B584 |
| Accent nền nhạt | `--accent-light` | #F0E8DC | #3D3228 |
| Secondary (nhấn thương hiệu) | `--terracotta` | #C76147 | #D97352 rgb(217,115,82) |
| Secondary 2 | `--cobalt` | #4D73B3 | #618CD1 |
| Secondary 3 | `--sage` | #8CAD8C | #99BF99 |
| Viền | `--border` | #E7E5E4 | #44403C |
| Chữ chính | `--text` | #1F1F1F | #F5F5F4 rgb(245,245,244) |
| Chữ phụ | `--text-secondary` | #57534E | #A8A29E |
| Chữ mờ | `--text-tertiary` | #A8A29E | #78716C |
| Chữ trên accent | `--on-accent` | #FFFFFF | (không đổi) |
| Nguy hiểm / thành công | `--danger` / `--success` | #DC2626 / #16A34A | (không đổi) |
| Nền input/chip | `--fill` / `--fill-strong` | rgba(118,118,128,0.12) / 0.2 | 0.24 / 0.34 |
| Backdrop modal | `--backdrop` | rgba(20,16,12,0.42) | rgba(0,0,0,0.6) |
| Giai đoạn | `--stage-planning/active/firing/complete` | #8E8E93 / cobalt / terracotta / sage | planning #8C8C8C |

Đo thực tế (tối) [R]: body nền rgb(28,25,23), chữ rgb(245,245,244); sidebar nền rgb(41,37,36); link đang chọn chữ rgb(217,115,82) trên nền terracotta 13% (`color(srgb 0.851 0.451 0.322 / 0.13)`); ô tìm nền rgba(118,118,128,0.24); **nút `.btn-primary` ở tối đảo màu: nền #F5F5F4, chữ #1C1917** (không dùng accent).

Bảng màu đất nung (`PP.POTTERY_COLORS`, 16 màu) [S]: White #FFFFFF, Cream #FFF7E0, Tan #D1B58C, Brown #8C5E3D, Red #CC3326, Orange #FF9500, Yellow #F2D94D, Green #4D9959, Blue #4073BF, Purple #8C4DA6, Pink #E68099, Black #000000, Gray #8E8E93, Clear #D9EDF2, Speckled #B3A68C, Multicolor #9980B3.

## 2. Typography
Font: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` [R], không có `@font-face`/`@import`, không tải font ngoài [S]. Mono: `ui-monospace, SFMono-Regular, Menlo, monospace` [S]. `<html lang="en">` [R].

| Cấp | Chỗ dùng | cỡ / weight / spacing | Nguồn |
|---|---|---|---|
| Body | `body` | 16px / 400 / line-height `normal` | [R] |
| Page title (h1) | `.page-title` | 28px / 700 / letter-spacing -0.56px (-0.02em) | [R] |
| Tên mục (h2) | `.cmp-name` | 20px / 700 | [R] |
| Tiêu đề rỗng | `.empty-state-title` | 18px / 600 | [R] |
| Sheet title | `.sheet-title` | 16px / 600, canh giữa | [R] |
| Thương hiệu | `.sb-brand` | 17px / 700 | [R] |
| Nav link | `.nav-link` | 15px / 500 (đang chọn 600) | [R] |
| Chip | `.pj-chip` | 14px / 600 | [R] |
| Nút nhỏ | `.btn-primary.btn-sm` | 13px / 600 | [R] |
| Văn bản phụ | `.empty-state-text` | 14px / 400 | [R] |
| Ô tìm | `.cm-search` | 16px / 400 | [R] |

Phân bố toàn CSS [S]: cỡ chữ hay dùng 13px (62), 12px (62), 14px (56), 15px (45), 16px (33), 11px (21), 17px (10), 20px (6), 24/28/22/18px; weight 600 (83), 700 (34), 500 (19), 800 (1), 400 (1); line-height chỉ đặt cục bộ: 1.4 (8), 1.5 (5), 1.45 (2), 1 (2). Body và heading không đặt line-height (trình duyệt dùng `normal`). Không có h3 trên trang đã đo; h1 cho tiêu đề trang.

## 3. Spacing, bo góc, đổ bóng
- Gap hay dùng [S]: 8px (83), 12px (49), 6px (44), 10px (37), 4px (33), 2px (22), 16px (7). Thang ~ bội 2/4, ưu tiên 8.
- Padding đo được [R]: `#app` 24px 32px 48px (mobile 16px 16px 40px [S]); `.page-header` 12px 0 20px; `.nav-link` 10px; `.sidebar` 14px 10px; `.btn-sm` 6px 14px; `.pj-chip` 7px 14px; `.sheet-body` 16px; `.sheet-header` 12px 14px.
- Bo góc [S]: 50% (36, avatar/icon tròn), 10px (32), 999px (32, chip/pill), 12px (28), 14px (19), 8px (17), 9px, 16px; token `--radius` 12px, `--radius-sm` 8px. Đo [R]: nút nhỏ 8px, ô tìm 10px, nav-link 10px, chip 999px, sheet 14px.
- Đổ bóng [S][R]: `--shadow` `0 1px 3px rgba(0,0,0,0.08)` (tối 0.3); `--shadow-md` `0 4px 12px rgba(0,0,0,0.1)` (tối 0.4). Sheet dùng `--shadow-md` [R]. Ngoài token chỉ có vài giá trị lẻ (`0 6px 18px rgba(0,0,0,0.08/0.1)`, `0 2px 4px rgba(0,0,0,0.2)`).
- Chuyển động [S]: hay dùng 0.15s (background, transform), sidebar 0.18s ease, sheet rise 0.2s, fade 0.16s; tắt khi `prefers-reduced-motion`.
- z-index [S]: 10, 90, 200, 290, 300, 400 (sheet-backdrop), 600, 700, 800, 1000.

## 4. Layout và responsive
- Bố cục: Flexbox chiếm ưu thế (287 khai báo `display:flex`) so với Grid (21) [S]. Grid dùng: `1fr 1fr`, `1fr auto 1fr`, `repeat(3,1fr)`, `repeat(auto-fill, minmax(100px|140px,1fr))`, `2fr 1fr`, `repeat(6,1fr)`.
- Khung: sidebar cố định `--sb-w` (232px mở / 68px thu gọn / 264px drawer mobile); `#app` có `margin-left: var(--sb-w)`, `max-width:1180px` rồi mỗi view `max-width:1120px` [S]; đo `.page-header` 1120px, sidebar 68×693 [R]. View hẹp 760px (`!important`): project/collection/glaze detail, project/collection form, community post/profile/follows/activity, studio, studio-updates, kilns, settings, login [S].
- Breakpoint [R trùng S]: `max-width:899px` (sidebar → topbar + drawer; 4 chỗ), `min-width:700px` (sheet giữa màn hình), `min-width:640px`, `max-width:480px`, `420px`, `360px`, cùng `prefers-color-scheme: dark`, `prefers-reduced-motion: reduce`, `hover: hover`. Viewport meta `width=device-width, initial-scale=1` [R].
- Icon: SVG inline do `UI.icon(name,size)` vẽ (stroke theo `currentColor`), không dùng font icon hay ảnh [R][S].

## Chưa đo được
Giá trị computed của thẻ piece/glaze/test tile (tài khoản thử đang không có dữ liệu thật; các lớp CSS có trong `pieces.css`/`components.css` [S]), trạng thái hover/focus, bố cục thực tế ở 375px sau đăng nhập. Chưa tải ảnh logo/icon/ảnh bìa về `assets/`; ảnh Community là của người khác, không tải.
