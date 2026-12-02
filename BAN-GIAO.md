# MENGOOMS: bàn giao (đọc file này trước khi làm gì)

Cập nhật: 2026-12-02. Dùng khi cậu đã /clear và muốn tiếp tục sửa clone.

## Dự án là gì
- MENGOOMS: bản clone web của app gốc (tên cũ Pottery Pal), ES modules thuần, không bước build.
- Chạy nội bộ: backend giả trong trình duyệt (IndexedDB, database `mengooms_clone`). Không kết nối ra ngoài khi chưa được chủ dự án xác nhận.

## Vị trí
| Nơi | Đường dẫn hoặc link |
|---|---|
| Bản làm việc (nguồn sự thật) | `G:\My Drive\MENGOOMS\clone\` |
| Bản gốc đã lưu (không sửa) | `G:\My Drive\MENGOOMS\scrape\` |
| Ảnh app iPhone (không phải web) | `G:\My Drive\MENGOOMS\mobile ui\` |
| GitHub | https://github.com/malcognel/mengooms (nhánh `main`) |
| Trang đang chạy (GitHub Pages) | https://malcognel.github.io/mengooms/ |

Trên GitHub, nội dung `clone\` nằm ở gốc repo; `scrape/` và `mobile ui/` nằm cạnh. Repo có thêm `.nojekyll`. Hai thứ chỉ có ở Drive: `.claude/launch.json` và `.claude/skills/`.

## Đọc theo thứ tự
1. File này.
2. `docs/state/PROJECT_STATE.md`: tiến độ, việc tiếp theo, bẫy.
3. `SO-SANH-VOI-BAN-GOC.md`: bảng lệch so với bản gốc (mục 3h là lần so mới nhất).
4. `docs/state/CHANGELOG_COMPACT.md`, `DECISIONS.md`, `ARCHITECTURE_MAP.md` khi cần.

## Quy tắc cậu đã đặt (giữ nguyên)
- Không kết nối ra ngoài, không gửi dữ liệu đi khi chưa hỏi. Pro/Paywall và Community/Studio thật làm sau.
- Sửa file có sẵn: sao lưu trước vào `docs/archive/backup-<việc>-<ngày>/`, ghi vào `CHANGELOG_COMPACT.md`.
- Không xóa file; nếu cần thì chuyển vào Thùng rác sau khi cậu đồng ý.
- **Đẩy lên GitHub chỉ khi cậu bảo.** Máy có `git`, không có `gh`. Repo công khai, đọc được không cần đăng nhập. Chưa rõ máy đã đăng nhập GitHub để push chưa: cần thì hỏi cậu.
- Số liệu phải lấy từ lệnh hoặc file vừa đọc, không đoán.

## Cách xem và thử
- **Cách đang dùng được:** mở trang Pages ở trình duyệt tích hợp. Chỉ phản ánh mã đã đẩy lên GitHub, không có sửa mới ở Drive.
- **Thử mã ở Drive:** cậu tự chạy server, vì lệnh khởi động server từ phiên Claude từng bị hệ thống chặn:
  ```powershell
  python -m http.server 8765 --directory "G:\My Drive\MENGOOMS\clone"
  ```
  rồi mở `http://localhost:8765/`. Lần đầu phải Sign Up (tài khoản lưu trong trình duyệt).
- Mẹo đo giao diện: khung 1600x690, giao diện tối, sidebar thu gọn thì khớp ảnh gốc `scrape/screenshots/` (ảnh 941px, hệ số 1,7). Đo bằng `getBoundingClientRect`. Truy vấn view trong `#view-<tên>`.
- Cache module làm lỗi giả "does not provide an export": nạp lại cứng.

## Việc dở và việc nên làm tiếp
- **Chưa đẩy lên GitHub:** các sửa ngày 2026-12-02 (clays, glazes, test-tiles, `library.css`). Pages vẫn là bản cũ. Sau khi cậu duyệt: copy 4 file về bản git và push.
- Chưa kiểm sau sửa trên mã thật (chỉ mô phỏng bằng CSS chèn). Kiểm lại khi có server hoặc sau khi đẩy.
- Chưa so: Community (trang tạm), các màn không có ảnh gốc, chụm hai ngón của Crop, toast "No enabled materials".
- Dọn nếu muốn: 5 import thừa, 16 export chỉ dùng nội bộ (xem `PROJECT_STATE.md`).

## Quy trình đẩy lên GitHub (khi cậu đồng ý)
1. `git clone https://github.com/malcognel/mengooms` vào thư mục tạm.
2. Copy các file đã sửa từ `clone\` sang, giữ đúng đường dẫn. Không copy `.claude/` nếu cậu không muốn công khai.
3. `git diff` cho cậu xem, commit, push. Chờ 1-2 phút rồi mở lại trang Pages kiểm.
