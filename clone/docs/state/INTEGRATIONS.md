# MENGOOMS: kết nối

Cập nhật: 2026-12-02. Nguồn: Grep `fetch`, `XMLHttpRequest`, `WebSocket`, `http` trong `js/` và `index.html`. Không ghi giá trị bí mật.

## Đang có
| Kết nối | Chi tiết |
|---|---|
| Backend giả | Trong trình duyệt: `js/mock/*` trên IndexedDB `mengooms_clone`. Không có mạng. |
| Link ngoài | `js/ui/shell.js:16-17`: `https://apps.apple.com/`, `https://play.google.com/` (mở khi người dùng bấm) |

## Bị cấm khi chưa xác nhận
Gọi API ngoài, tải mã hoặc font từ ngoài, gửi dữ liệu người dùng ra ngoài, đồng bộ cloud, mở bản gốc đang chạy trên mạng.

## Kết quả quét 2026-12-02
- `fetch(`: 0. `XMLHttpRequest`, `WebSocket`, `sendBeacon`: 0. `eval`, `new Function`, `document.write`: 0. `console.log`: 0. Chuỗi giống khóa/token: 0.
- Chuỗi `http` còn lại: namespace SVG trong `js/mock/seed.js:9` và hai link cửa hàng ở trên.

## Cấu hình và biến môi trường
Không có. Khóa localStorage (không phải bí mật): `pp_session`, `pp_identity`, `pp_prefs`, `pp_test_tile_imported_source_ids`.

## Công cụ của phiên làm việc (khi liên quan)
Trình duyệt tích hợp của app Claude dùng để thử `localhost`. Không có MCP server nào cần cho dự án.
