# Máy chủ trung gian AI (nút "Fill with AI")

App MENGOOMS là trang tĩnh, không giữ khóa AI. Máy chủ này giữ khóa, đọc link, rồi hỏi AI. App chỉ gọi máy chủ này khi người dùng bấm **Extract** trong sheet "Fill with AI" (New Clay, New Glaze, New Test Tile).

Mặc định dùng **Google Gemini** (có gói miễn phí). Có thể dùng OpenAI thay thế.

## Chạy với Gemini (Windows PowerShell)
Cần Node 18 trở lên. Không cần cài thư viện.

1. Lấy khóa miễn phí: vào https://aistudio.google.com, đăng nhập Google, bấm "Get API key", tạo khóa. Không đưa khóa cho ai, không ghi vào file.
2. Mở PowerShell, chạy:

```powershell
$env:GEMINI_API_KEY = "dán khóa của cậu ở đây"
node "G:\My Drive\MENGOOMS\clone\server\ai-proxy.mjs"
```

Thành công thì hiện `ai=gemini ... key=set`. Giữ cửa sổ mở. Đóng là tắt, lần sau chạy lại cả hai lệnh.

3. Trong app: Settings > AI Import > Server = `http://localhost:8787` > Test connection.

## Dùng OpenAI thay thế
Đặt `OPENAI_API_KEY` thay vì `GEMINI_API_KEY` (khi có cả hai thì Gemini được ưu tiên).

## Biến môi trường
| Tên | Ý nghĩa | Mặc định |
|---|---|---|
| `GEMINI_API_KEY` | Khóa Gemini | không có |
| `GEMINI_MODEL` | Model Gemini | `gemini-3.5-flash-lite`, nếu không tìm thấy thì thử `gemini-2.5-flash-lite` |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Khóa và model OpenAI (thay thế) | `gpt-4o-mini` |
| `PORT`, `HOST` | Cổng, địa chỉ nghe | `8787`, `127.0.0.1` |
| `ALLOWED_ORIGINS` | Trang được phép gọi, cách nhau dấu phẩy | localhost:8765, 127.0.0.1:8765, malcognel.github.io |
| `AI_PROXY_TOKEN` | Nếu đặt, app phải gửi đúng token (ô Token trong Settings) | tắt |

## Quyền riêng tư
Gói miễn phí của Gemini: theo trang giá của Google, nội dung gửi đi có thể được dùng để cải thiện sản phẩm của Google. Gói trả phí thì không. Chỉ gửi ảnh, link, ghi chú không nhạy cảm.

## Bảo vệ đã có
- Chỉ nghe ở 127.0.0.1 (chỉ máy này gọi được) trừ khi đổi `HOST`.
- CORS chỉ cho các origin trong danh sách.
- Chặn link tới địa chỉ nội bộ (127.x, 10.x, 192.168.x...), kể cả sau khi chuyển hướng.
- Giới hạn: body 8 MB, trang tải về 1,5 MB, 12.000 ký tự gửi đi, 20 yêu cầu mỗi phút.
- Nội dung trang và ảnh được coi là dữ liệu, mô hình được dặn bỏ qua mọi mệnh lệnh nằm trong đó.

## Lưu ý
- Trang Pages (https) gọi `http://localhost` được trên Chrome và Firefox. Safari có thể chặn. Chrome mới có thể hỏi quyền truy cập mạng nội bộ lần đầu.
- Dùng từ máy khác hoặc điện thoại: phải đưa máy chủ lên chỗ có HTTPS, đặt `AI_PROXY_TOKEN`, thêm origin vào `ALLOWED_ORIGINS`. Chưa làm.
- Chưa chạy thử thật với Gemini (chưa có khóa). Cách gọi dựa trên tài liệu Google đọc ngày 2026-12-02.

## Chạy tự động khi đăng nhập Windows
1. Một lần, trong PowerShell: `setx GEMINI_API_KEY "khóa-của-cậu"` (khóa nằm trong Windows, không nằm trong file dự án). Đăng xuất rồi đăng nhập lại.
2. Lối tắt `MENGOOMS-AI.lnk` trong thư mục Startup chạy `server\chay-ai-an.vbs` ngầm, không hiện cửa sổ.
3. Tắt: chạy `server\dung-ai.ps1`. Gỡ tự chạy: xóa lối tắt trong thư mục Startup (`shell:startup`).
