# Luồng người dùng

Trạng thái: chỉ ghi những gì có bằng chứng (màn hình đã xem hoặc mã đã đọc). Luồng sau đăng nhập **chưa xem trực tiếp**.

## Đã xác nhận
1. **Vào web app** → `#community` (công khai). Banner "Track every piece from clay to kiln" kèm nút App Store/Google Play, có nút Dismiss (lưu `pp_app_banner_dismissed`).
2. **Community**: ô "Search posts…", nút Filters, "Post type: All", tab Global / Following / Explore / Studio / Saved, nút Sign In. Bài đăng có tác giả, thời gian, tiêu đề, ảnh.
3. **Đăng nhập (`#login`)**: Sign in with Apple, Sign in with Google, email + mật khẩu, nút "Don't have an account? Sign up". Dòng chú: "Free accounts keep data in this browser only. Pro subscribers sync across iPhone and web." (Chú ý: câu này lỗi thời so với mã: web đã đăng nhập luôn ghi cloud, xem `api.md`.)
4. **Chặn truy cập**: chưa đăng nhập vào Projects/Glazes/Clays/Settings → tự chuyển `#login` (router.js).
5. **Landing Canva**: một trang giới thiệu hai nhóm tính năng (Projects & Collections; Glaze Tracking & Recipes) và nút tải App Store.

## Suy từ mã, chưa chạy thử (các luồng còn lại; luồng đã chạy thử xem `ui-walkthrough.md`)
- Piece đi qua các giai đoạn Draft → Project → Bisque Kiln → Glazing → Firing Kiln → Complete → Sold → Archived (giai đoạn tùy chỉnh ở `#edit-stages`).
- Tạo piece: `#new-project` (piece-form.js); gom nhóm: `#new-collection`; có crop ảnh (crop.js).
- Glaze: chồng lớp, tự nhóm tổ hợp, đặt tên combo; free tối đa 2 lớp, quá giới hạn → paywall (paywall.js, ProGates).
- Studio: tìm studio theo tên/vị trí (RPC search_studios), nhập mã studio, tham gia/rời studio.
- Community: tạo bài, thích, lưu, bình luận, theo dõi, hồ sơ, hoạt động.

## Đã chạy thử sau đó (chi tiết ở `ui-walkthrough.md`)
Tạo kiln, clay, glaze, piece; thêm 2 lớp men (Add & Next); Combinations tự sinh; test tile kèm ảnh; Next Step (chỉ mở); Share (dừng ở hộp tạo hồ sơ); tìm studio. Save của form piece bị khóa khi chưa có tên; Save test tile bị khóa khi chưa có ảnh.

## Chưa làm
Animation, trạng thái lỗi/đang tải của từng màn. Thanh toán và đăng bài Community: không chạy. Đã tạo hồ sơ Community ẩn danh và xem hai form đăng bài (Create a Post, Write a Post), rồi Cancel.
