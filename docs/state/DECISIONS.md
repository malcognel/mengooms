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

## ADR-006: Nút "Fill with AI" là ngoại lệ duy nhất của quy tắc "không kết nối ra ngoài"
- **Cập nhật cùng ngày:** chủ dự án chọn dùng Google Gemini (gói miễn phí) thay OpenAI. Máy chủ hỗ trợ cả hai: có `GEMINI_API_KEY` thì dùng Gemini, không thì OpenAI. Lưu ý gói miễn phí của Gemini: nội dung gửi đi có thể được Google dùng để cải thiện sản phẩm (theo trang giá của Google, đọc 2026-12-02). Chủ dự án đã được báo.
- **Bối cảnh:** chủ dự án muốn nút nhập bằng AI (ChatGPT) cho các form add, lấy dữ liệu từ link hoặc ảnh (2026-12-02).
- **Quyết định:** chủ dự án đồng ý gửi link, ảnh, ghi chú lên OpenAI, **chỉ khi bấm nút Extract**. Khóa OpenAI nằm ở máy chủ trung gian `server/ai-proxy.mjs` (biến môi trường `OPENAI_API_KEY`), không nằm trong app. App gọi máy chủ này qua `js/core/ai.js`, địa chỉ cấu hình ở Settings > AI Import (lưu riêng trong localStorage `mengooms_ai`, không đồng bộ lên tài khoản).
- **Phạm vi đợt đầu:** New Clay, New Glaze, New Test Tile (form mới, không phải form sửa).
- **Hệ quả:** `js/core/ai.js` là nơi duy nhất app gọi `fetch`. Mọi chỗ khác vẫn không gọi ra ngoài. Muốn mở rộng sang form khác phải hỏi chủ dự án.
- **Rủi ro đã biết:** trang Pages (https) gọi `http://localhost` được trên Chrome và Firefox, Safari có thể chặn. Dùng từ máy khác cần host máy chủ có HTTPS (chưa làm).

## ADR-007: Nhiều user và sao lưu live, vẫn lưu trong trình duyệt
Cậu chọn (2026-12-02): tài khoản và dữ liệu chỉ nằm trong trình duyệt (IndexedDB), cho tự đăng ký (có công tắc đóng ở trang Admin). Không có máy chủ thật.
- Mỗi trình duyệt hoặc máy có danh sách user riêng. Trang Admin chỉ quản lý user của trình duyệt đó.
- Đây không phải ranh giới bảo mật thật: người mở DevTools sửa được dữ liệu và vai trò. Mỗi lệnh admin vẫn kiểm vai trò từ danh sách user, không tin vai trò lưu trong phiên.
- Tài khoản đầu tiên của một trình duyệt trống tự thành admin. Nếu trình duyệt đã có user mà chưa có admin, user cũ nhất thành admin.
- Sao lưu nằm cạnh dữ liệu, nên xóa dữ liệu trình duyệt là mất cả hai. Vì vậy có tải file. Ảnh không nằm trong snapshot (chỉ các dòng trỏ tới ảnh).
- Muốn đăng nhập thật nhiều thiết bị cần máy chủ thật: xem phương án "máy chủ trên máy cậu" cậu đã không chọn lần này.

## ADR-008: Xác minh 2 bước tự tính trong trình duyệt
TOTP (RFC 6238, SHA-1, 6 số, 30 giây) tính bằng WebCrypto, khóa bí mật lưu cùng bản ghi user trong trình duyệt. Chặn thử sai sau 5 lần (30 giây), mã TOTP đã dùng không dùng lại. Giới hạn như ADR-007: người mở DevTools trên máy đó đọc được khóa bí mật hoặc tắt 2 bước, nên nó chặn người biết mật khẩu chứ không chặn người có quyền kỹ thuật trên máy.

## ADR-009: Album ảnh cho men, đất và món (2026-12-03)
- Bối cảnh: chủ dự án muốn men, đất, món có nhiều ảnh; chọn ảnh bìa, ảnh hover (đổi khi rê chuột lên thẻ, như web bán hàng); bấm ảnh xem album.
- Quyết định: ảnh album của men và đất nằm ở bảng `photos` với trường mới `glaze_id`, `clay_id` (category 'Album'). Ảnh bìa vẫn ghi vào trường ảnh cũ của bản ghi (men: `display_image_path`, `display_thumbnail_path`; đất: `image_path`, `thumbnail_path`) để mọi chỗ đang đọc ảnh vẫn chạy; ảnh hover ghi vào `hover_image_path`, `hover_thumbnail_path`. Món (project, collection) đã có nhiều ảnh: thêm `hover_photo_id`, collection dùng được `display_photo_id`. Ảnh cũ (một ảnh, trước khi có album) hiện như ảnh đầu của album; lần Save đầu tạo bản ghi ảnh cho nó với cùng đường dẫn.
- Hệ quả: xóa ảnh khỏi album chỉ xóa bản ghi, không xóa file ảnh (đường dẫn có thể đang dùng ở chỗ khác). Trên điện thoại không có hover, chỉ có ảnh bìa. Mã ở `js/ui/album.js`.

## ADR-010: Đổi bộ icon sang Phosphor (2026-12-03)
- Cậu muốn đổi icon sang bộ trong file Figma "6000+ Icon Packs". Figma MCP hết hạn mức (Starter), API cần token nên không đọc được. Cậu cho tải Phosphor Icons (MIT) thay thế.
- 67 icon (52 của app + 15 của trang Helpful Tips) lấy từ github.com/phosphor-icons/core (regular; bản fill cho heart, bookmark, và 4 icon tròn plus/minus/x/check để giữ dáng đĩa đặc cũ). Lưu ở `js/ui/icons-phosphor.js`; giấy phép ở `js/ui/PHOSPHOR-LICENSE.txt`.
- `icon()` dùng Phosphor trước (viewBox 256, tô `currentColor`); `apple`, `google` (logo hãng) vẫn là bản cũ. Bảng PATHS cũ giữ làm dự phòng.
- Muốn đổi sang bộ khác trong Figma: cậu xuất SVG vào `../icons-new/`, rồi tạo lại `icons-phosphor.js` từ các file đó.
