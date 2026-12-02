# MENGOOMS: ma trận đối chiếu với bản gốc

Cập nhật: 2026-12-02. Nguồn: so tĩnh `scrape/src/js/**` và `scrape/design-tokens.md` với clone (chi tiết ở `../../SO-SANH-VOI-BAN-GOC.md`), cộng chạy thử trong trình duyệt. Chưa so pixel.

| Hạng mục | Trạng thái | Bằng chứng | Ghi chú |
|---|---|---|---|
| Token màu sáng/tối, bán kính, bóng, font | Khớp | `css/tokens.css` so `scrape/design-tokens.md` | So từng giá trị |
| Route đơn người dùng | Khớp | `js/routes.js` | Có đủ 17 route |
| Toast gốc | Khớp | quét chuỗi | Không thiếu toast nào |
| Helpful Tips | Khớp | `views/helpful-tips.js` | 11 trang |
| Import Test Tiles | Khớp, có bỏ có chủ ý | `views/test-tile-import.js` | Bỏ giới hạn gói Free, điều kiện "người dùng cũ", banner tab |
| Crop ảnh | Khớp | `ui/crop.js` | Chưa thử chụm hai ngón thật |
| Kiln Info | Khớp | `stage-sheets.js` | Chỉ ở sheet project, như gốc |
| Thông báo lỗi ảnh | Khớp một phần | `core/images.js` | Thiếu "Could not download photo." (clone không tải ảnh ngoài) |
| Toast "No enabled materials" | Chưa kiểm chạy | `glaze-detail.js` | Mới kiểm cú pháp |
| Login 375px | Khớp, lệch chân trang có chủ ý | ảnh gốc trong `scrape/screenshots/` | Chân trang nói về đồng bộ tài khoản |
| Settings desktop 1600px | Khớp | ảnh gốc | Cột nội dung 760px |
| Trang mặc định sau đăng nhập | Lệch có chủ ý | `router.js` | `#projects` thay `#community` |
| Community | Lệch có chủ ý | `views/community.js` | Trang tạm |
| Studio, Studio Updates | Lệch có chủ ý (chưa làm) | — | Chờ làm đa người dùng |
| Pro/Paywall, sync cloud, link cửa hàng, Privacy/Terms, Hide Help Button | Lệch có chủ ý | — | Bản nội bộ |
| Ảnh desktop gốc: clays, glazes, projects, community | Chưa kiểm | `scrape/screenshots/` | Chưa so |
| Pixel và khoảng cách trang khác | Chưa kiểm | — | Bản gốc nằm ngoài mạng nội bộ |
| Tràn ngang 375px | Khớp | đo 2026-12-02 | 0 tràn trên 11 route |
