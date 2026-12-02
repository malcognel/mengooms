# MENGOOMS: quyết định kiến trúc (ADR)

Chỉ thêm mục mới, không xóa mục cũ. Cập nhật: 2026-12-02.

## ADR-001: App nội bộ, không kết nối ra ngoài
- **Bối cảnh:** chủ dự án muốn bản clone chạy riêng, an toàn dữ liệu.
- **Quyết định:** backend giả trong trình duyệt (IndexedDB). Không gọi dịch vụ ngoài, không tải mã ngoài. Mọi kết nối ra ngoài cần chủ dự án xác nhận trước.
- **Hệ quả:** không có sync cloud, không có đăng nhập Apple/Google thật.

## ADR-002: Chưa làm tính năng nhiều người dùng
- **Quyết định:** Community, Studio, Studio Updates làm sau. Community hiện là trang tạm.
- **Hệ quả:** trang mặc định sau đăng nhập là `#projects` (hằng `LANDING`).

## ADR-003: Không bước build, ES modules thuần
- **Quyết định:** `index.html` nạp `js/main.js` dạng module; CSS nối bằng `<link>` và `@import`.
- **Hệ quả:** thử bằng `python -m http.server`; không có bộ test tự động, kiểm bằng `node --check` và chạy luồng thật trong trình duyệt.

## ADR-004: Xóa mềm
- **Quyết định:** `Store.remove` đặt `deleted_at`, `Store.list` bỏ dòng đã xóa.
- **Hệ quả:** dữ liệu "xóa" vẫn nằm trong IndexedDB cho tới khi xóa database.

## ADR-005: Đổi tên thành MENGOOMS
- **Bối cảnh:** app đổi tên từ Pottery Pal (2026-12-02).
- **Quyết định:** đổi tên hiển thị, `package.json`, database (`mengooms_clone`), skill và thư mục gốc (`MENGOOMS`). Không đổi `scrape/` (tài liệu gốc) và tiền tố khóa localStorage `pp_`.
- **Hệ quả:** dữ liệu cũ trong `pottery_pal_clone` không hiện; chưa có công cụ chuyển.
