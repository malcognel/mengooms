# Nghiên cứu Pro: đề xuất tính năng cho bản Pro

Ngày: 2026-12-02. Mục đích: tìm tính năng nên đưa vào Pro khi dựng bản clone, dựa trên nguồn công khai. Không có code trong tài liệu này.

## Cách đọc
- **[V]** đã đọc trực tiếp từ nguồn công khai (trang App Store, glazy.org/about) hoặc từ dữ liệu đã đo ở các file khác trong thư mục này.
- **[M]** lời quảng cáo của nhà phát triển app đối thủ. Chưa kiểm chứng app có làm đúng như mô tả.
- **[I]** suy luận của tớ, chưa có bằng chứng trực tiếp.
- Dữ liệu đánh giá của App Store cho các app này rất ít (xem bảng), nên không đủ để kết luận tính năng nào người dùng thích nhất.

## 1. Pottery Pal Pro hiện có gì [V]
Xem chi tiết ở [pro-features.md](pro-features.md). Tóm tắt:
- Giới hạn Free trên web: 20 piece và collection, collection bị khóa, 2 lớp men, 3 ảnh, 1 kiln, sửa giai đoạn bị khóa, gộp thành collection bị khóa, 100 test tile.
- Giá iOS (ảnh cậu gửi): Monthly 149.000đ, dùng thử 3 ngày; Lifetime 799.000đ. Giá web chưa thấy.
- Paywall iOS liệt kê 8 mục: Multiple Studios, Unlimited Glaze Layers, Unlimited Photos, Batch Collections, Cloud Backup & Sync, Web Access, Quick Access Shortcuts, Data Export (CSV).
- Điểm đáng chú ý: Pro hiện chủ yếu là **bỏ giới hạn số lượng**. Chưa có tính năng tính toán hay phân tích nào riêng cho Pro.

## 2. Đối thủ [M], nguồn: mô tả App Store qua iTunes Search API
| App | Gói | Tính năng nổi bật (theo mô tả của họ) | Dữ liệu |
|---|---|---|---|
| Ceramispace | Free + mua trong app (chưa lấy giá) | Lưu công thức, sơ đồ UMF, máy tính cỡ mẻ; tính lịch nung và chi phí điện; bảng dự án; nhật ký nung, cờ lỗi lò; widget nung trực tiếp; ghi bảo trì lò; kho vật liệu | 3 đánh giá, 2,67 sao |
| Kilnbook | Free (chưa lấy giá gói) | Ghi piece theo giai đoạn kèm nhắc khô; ghi lớp men bằng giọng nói; scale công thức, kiểm tra độ khớp COE, cảnh báo an toàn thực phẩm; chương trình nung theo cone, bản đồ kệ, chi phí nung, giờ an toàn để mở lò, đếm ngược trên Lock Screen; giá vốn và giá gợi ý mỗi piece, đơn đặt hàng, lớp học; nhiều máy tính (cone, co ngót, throw-to, khô) | 0 đánh giá, không tài khoản |
| Glaze Lab | Mở khóa một lần (nói "không đăng ký") | Scale công thức, tính nước theo thể tích xô, đối chiếu kho; UMF, tỉ lệ silica:alumina, biểu đồ Stull; kiểm tra độ khớp với đất; "recipe doctor" gợi ý chỉnh nhẹ nhất; nung trực tiếp, lịch nung; sổ thu chi xuất CSV; từ điển và trình xử lý lỗi (crazing, shivering, pinholing) | 10 đánh giá, 2,9 sao |
| Glaizit | Free | Thư viện hàng nghìn men thương mại, so sánh men và lớp phủ; ghi thử nghiệm; lên kế hoạch bằng phác thảo; sao lưu đám mây; chia sẻ cộng đồng | 4 đánh giá, 4 sao |
| ClayLab | (chưa lấy giá) | Piece theo giai đoạn, trạng thái bán/tặng/lưu, vị trí tùy chỉnh trong xưởng chung; so sánh kết quả; thời gian nhúng men; co ngót; sao lưu xuất/nhập | 372 đánh giá, 4,63 sao |
| Coneglow | Free + Pro (tháng/năm, dùng thử 7 ngày cho gói năm) | Free: 25 piece, 10 men, 10 lần nung mỗi năm, 1 test tile mỗi cặp men; Pro: không giới hạn, máy tính trộn đường và tam giác, ma trận lớp men (mọi men nền trên mọi men phủ); đánh dấu men "đã kiểm chứng bằng lần nung"; xuất dữ liệu miễn phí mãi mãi; không tài khoản, không phân tích | chưa đủ đánh giá |

Nhận xét [I]:
- Cả 6 app đối thủ đều có **máy tính/nhật ký nung**, thứ Pottery Pal chưa có (web chỉ có cấu hình kiln).
- Pottery Pal khác biệt ở **Community, Studio chung, đồng bộ web+di động**. Đối thủ thường là "không tài khoản, dữ liệu ở máy". Hai hướng này mâu thuẫn về quyền riêng tư nên Pro cần nêu rõ chính sách dữ liệu.
- Coneglow cam kết "giới hạn không bao giờ ẩn hay xóa dữ liệu đã tạo" và "xuất miễn phí". Đây là chuẩn niềm tin đang hình thành. Pottery Pal đang khóa xuất dữ liệu sau Pro (trên iOS) và web không có xuất.

## 3. Giấy phép dữ liệu [V]
- Đóng góp của người dùng Glazy theo CC BY-NC-SA 4.0 (chân trang https://glazy.org/about). Điều khoản phi thương mại và chia sẻ tương tự. **Không nạp vào sản phẩm thu phí** nếu chưa có phép riêng.
- Công thức và biểu đồ chung (UMF, Stull, COE) là kiến thức phổ thông, nhưng bảng dữ liệu nguyên liệu (thành phần oxit, hệ số giãn nở) cần nguồn có giấy phép rõ. Tớ chưa kiểm tra điều khoản của Digitalfire. Cần kiểm tra trước khi dùng.

## 4. Đề xuất tính năng Pro (xếp theo thứ tự nên làm)
Tiêu chí: có đối thủ làm [M], tận dụng bảng `ud_*` đang có, không cần dữ liệu có giấy phép riêng ở bản đầu, giá trị lặp lại hằng tuần.

| # | Tính năng | Căn cứ | Dùng gì sẵn có | Công sức [I] | Rủi ro |
|---|---|---|---|---|---|
| 1 | **Xuất/nhập dữ liệu ZIP + CSV trên web**, Free xuất được bản CSV cơ bản | iOS đã có và khóa Pro; Coneglow xuất miễn phí; ClayLab có sao lưu | `ud_*` qua `App.getData`, ảnh ở bucket `user-photos` | Thấp | Thấp. Giúp lòng tin, giảm sợ khóa dữ liệu |
| 2 | **Nhật ký nung đầy đủ**: chương trình theo cone/ramp, chi phí điện, giờ an toàn mở lò, liên kết piece vào lần nung, so kết quả với dự kiến | Ceramispace, Kilnbook, Coneglow, Glaze Lab | bảng kiln (`ud_studios`) và giai đoạn piece | Trung bình | Cần bảng mới cho firing; phải thiết kế migration |
| 3 | **Công thức men: scale theo cỡ mẻ + tính nước theo xô + đối chiếu kho** | Ceramispace, Kilnbook, Glaze Lab, Coneglow | glaze components, recipes (`glaze-components`) | Thấp | Thấp. Phép tính đơn giản, kiểm thử được |
| 4 | **Ma trận lớp men và gợi ý tổ hợp từ men đang có**; đánh dấu "đã kiểm chứng bằng nung" | Coneglow; Pottery Pal đã có Combinations tự sinh | test tile + glaze layer + Combinations | Trung bình | Thấp |
| 5 | **Kho nguyên liệu + cảnh báo sắp hết + giá vốn mỗi piece, giá gợi ý** | Ceramispace (kho), Kilnbook (giá vốn), Glaze Lab (sổ thu chi CSV) | clay-costs, components | Trung bình | Thấp. Có sẵn clay cost |
| 6 | **Bán hàng và đơn đặt**: trạng thái Sold đã có; thêm giá bán, khách, hạn giao | Kilnbook, Glaze Lab | stage Sold | Trung bình | Thấp |
| 7 | **Bản đồ kệ lò và kết quả theo kệ** | Kilnbook | piece + firing mới | Cao | Trung bình |
| 8 | **UMF, silica:alumina, biểu đồ Stull; kiểm tra độ khớp COE** có nhãn "tham khảo, không thay kết quả thử" | Ceramispace, Kilnbook, Glaze Lab | cần bảng thành phần oxit | Cao | **Cao**: sai số, dữ liệu nguyên liệu cần giấy phép, trách nhiệm an toàn thực phẩm |
| 9 | **Trình xử lý lỗi men** (crazing, shivering, pinholing): nguyên nhân và cách thử | Glaze Lab | nội dung tĩnh | Thấp nếu tự viết nội dung | Trung bình: nội dung phải có nguồn, không chép của người khác |
| 10 | **Ghi lớp men bằng giọng nói** | Kilnbook | dictation của trình duyệt (chưa kiểm chứng trên web này) | Trung bình | Thấp |
| 11 | Widget/thông báo nung trực tiếp | Ceramispace, Kilnbook | chỉ có trên app gốc | Cao | Không thuộc web |

Gợi ý gói [I]:
- **Free:** giữ giới hạn hiện tại nhưng đảm bảo quy tắc "chạm giới hạn không ẩn dữ liệu" và xuất CSV cơ bản (#1).
- **Pro:** #2, #3, #4, #5, #6, bỏ giới hạn số lượng như hiện nay.
- **Làm sau, cẩn thận:** #7, #8, #9.

## 5. Về giá [I], chưa kiểm chứng
- Đối thủ có cả hai mô hình: Glaze Lab một lần mua; Coneglow tháng/năm với dùng thử 7 ngày ở gói năm. Pottery Pal đã có cả tháng và trọn đời (149.000đ và 799.000đ).
- Tớ không lấy được số liệu chuyển đổi hay doanh thu: báo cáo của RevenueCat và các nguồn khảo sát giá bị khóa hoặc là ý kiến chung. Không đưa con số nào làm căn cứ giá.
- Câu hỏi cần cậu quyết: bản clone có thu phí không, và nếu có thì dùng nhà thanh toán nào.

## 5b. Quyết định của cậu (2026-12-02): bản clone không thu phí, có đăng nhập
Hệ quả [I]:
- Không cần paywall, RevenueCat hay cờ `premium`. Mọi tính năng ở mục 4 là tính năng thường cho mọi tài khoản.
- Các giới hạn số lượng (20 piece, 2 lớp men, 3 ảnh, 1 kiln) không còn lý do tồn tại. Nếu muốn giữ hạn mức để chặn lạm dụng lưu trữ ảnh, đặt hạn mức dung lượng thay vì khóa tính năng.
- Đăng nhập vẫn cần: lưu dữ liệu theo tài khoản, đồng bộ web và điện thoại, Community. Cần chính sách dữ liệu rõ: ai đọc được gì, xuất và xóa tài khoản.
- Xuất/nhập dữ liệu (#1) nên làm sớm, vì không còn lý do khóa.
- Vì không thu tiền, ràng buộc giấy phép phi thương mại của Glazy nhẹ hơn, nhưng vẫn phải ghi nguồn và chia sẻ tương tự. Cần xem lại nếu sau này có thu phí hay quảng cáo.

## 6. Việc tớ chưa làm hoặc chưa chắc
- Không truy cập được Reddit hay diễn đàn cần đăng nhập, nên bằng chứng về nhu cầu người dùng chủ yếu từ mô tả app. Đây là quảng cáo, không phải khảo sát.
- Giá các gói trả phí của Ceramispace, Kilnbook, ClayLab không lấy được từ API công khai.
- Tớ đã đọc một bài về ghi chép thử men trên Ceramic Arts Network ở phiên trước nhưng không lưu đường dẫn hay trích đoạn, nên không dùng làm căn cứ ở đây.
- Số đánh giá rất ít (0 đến 10 với hầu hết app), nên điểm sao không có giá trị thống kê.
- Công sức ở bảng mục 4 là ước lượng của tớ, không đo.

## Nguồn
- Mô tả và số đánh giá: iTunes Search API (apps.apple.com) cho Ceramispace, Kilnbook, Glaze Lab, Glaizit, ClayLab, truy vấn ngày 2026-12-02.
- Coneglow: https://apps.apple.com/us/app/coneglow-pottery-log-glaze/id6798674813 (đọc cả trang).
- Giấy phép Glazy: https://glazy.org/about
- Pottery Pal: [pro-features.md](pro-features.md), [ios-app-ui.md](ios-app-ui.md), [feature-map.md](feature-map.md).
