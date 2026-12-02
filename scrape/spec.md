# Spec tổng hợp (bản nháp)

Căn cứ: `sitemap.md`, `design-tokens.md`, `api.md`, `flows.md`, `tech-stack.md`. Phần suy luận ghi rõ.

## Sản phẩm
Pottery Pal: nhật ký gốm. Theo dõi piece từ đất đến lò, men và công thức men, đất, lò nung, cộng đồng, studio. Có app iOS/Android; web `/my/` là bản đối ứng. Trên web, mọi tài khoản đăng nhập đều lưu lên Supabase (Free vẫn bị giới hạn số lượng); đồng bộ chỉ là tính năng Pro trên app di động.

## Tính năng cần có (theo thứ tự dựng đề xuất)
1. Khung: sidebar (thu thành topbar dưới 900px), router hash, theme sáng/tối, toast.
2. Màn hình đăng nhập (Apple, Google, email). Web không có chế độ offline: đăng nhập là ghi cloud.
3. Projects: danh sách, chi tiết, form tạo/sửa, giai đoạn, ảnh, kích thước, cân nặng, tìm kiếm.
4. Collections.
5. Glazes: thư viện, chi tiết, lớp/tổ hợp, giới hạn Free.
6. Recipes + vật liệu, Clays + chi phí, Kilns, Test tiles.
7. Settings, chỉnh giai đoạn.
8. Studio.
9. Community (đăng, thích, lưu, bình luận, theo dõi).
10. Đồng bộ Pro + paywall.

## Component đề xuất
Sidebar, Topbar, Card, Chip (picker), BottomSheet/Modal (stage-sheets, library-sheets), ImageCropper, StageBadge, Toast, EmptyState, PostCard.

## Việc cậu cần làm
- Cung cấp khóa Supabase/RevenueCat của mình khi dựng (tớ không lưu).
- Xác nhận phạm vi điều khoản của app (chỉ có điều khoản Canva cho landing; chưa đọc điều khoản của chính app).
- Hồ sơ Community của tài khoản thử đã tạo (ẩn danh "A potter"); cậu có thể đổi/xóa trong app nếu không muốn giữ.

## Khoảng trống (chưa lấy được)
- Ảnh chụp: có 6 ảnh trong `screenshots/` (5 desktop, 1 mobile 375px màn đăng nhập). Chưa có mobile cho màn sau đăng nhập: trình duyệt của tài khoản thử không đổi được viewport, trình duyệt thứ hai chưa đăng nhập.
- Cột dữ liệu: 11 bảng `ud_*` từ hàng thật, 5 bảng từ mã nguồn (`api.md`); `ud_defect_observations` chưa biết cột.
- Màn Pro đã mở khóa (collection, sửa giai đoạn), animation.
