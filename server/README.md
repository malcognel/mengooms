# Máy chủ trung gian AI (nút "Fill with AI")

App MENGOOMS là trang tĩnh, không giữ khóa OpenAI. Máy chủ này giữ khóa, đọc link, rồi hỏi OpenAI. App chỉ gọi máy chủ này khi người dùng bấm **Extract** trong sheet "Fill with AI" (New Clay, New Glaze, New Test Tile).

## Chạy (Windows PowerShell)
Cần Node 18 trở lên. Không cần cài thư viện.

```powershell
$env:OPENAI_API_KEY = "dán khóa của cậu ở đây"
node "G:\My Drive\MENGOOMS\clone\server\ai-proxy.mjs"
```

Khóa chỉ nằm trong cửa sổ PowerShell đó. Đừng ghi khóa vào file, đừng đưa lên GitHub.

Rồi trong app: Settings > AI Import > Server = `http://localhost:8787` > Test connection.

## Biến môi trường
| Tên | Ý nghĩa | Mặc định |
|---|---|---|
| `OPENAI_API_KEY` | Khóa OpenAI (bắt buộc) | không có |
| `OPENAI_MODEL` | Model đọc được ảnh | `gpt-4o-mini` |
| `PORT`, `HOST` | Cổng, địa chỉ nghe | `8787`, `127.0.0.1` |
| `ALLOWED_ORIGINS` | Trang được phép gọi, cách nhau dấu phẩy | localhost:8765, 127.0.0.1:8765, malcognel.github.io |
| `AI_PROXY_TOKEN` | Nếu đặt, app phải gửi đúng token (ô Token trong Settings) | tắt |

## Bảo vệ đã có
- Chỉ nghe ở 127.0.0.1 (chỉ máy này gọi được) trừ khi đổi `HOST`.
- CORS chỉ cho các origin trong danh sách.
- Chặn link tới địa chỉ nội bộ (127.x, 10.x, 192.168.x...), kể cả sau khi chuyển hướng.
- Giới hạn: body 8 MB, trang tải về 1,5 MB, 12.000 ký tự gửi đi, 20 yêu cầu mỗi phút.
- Nội dung trang và ảnh được coi là dữ liệu, mô hình được dặn bỏ qua mọi mệnh lệnh nằm trong đó.

## Lưu ý
- Trang Pages (https) gọi `http://localhost` được trên Chrome và Firefox. Safari có thể chặn. Chrome mới có thể hỏi quyền truy cập mạng nội bộ lần đầu.
- Muốn dùng từ máy khác hoặc điện thoại: phải đưa máy chủ lên một chỗ host có HTTPS, đặt `AI_PROXY_TOKEN`, thêm origin vào `ALLOWED_ORIGINS`. Chưa làm.
- Dữ liệu gửi đi mỗi lần: link, ảnh (thu nhỏ còn 1280 px), ghi chú. Không gửi tên, email hay dữ liệu khác trong app.
