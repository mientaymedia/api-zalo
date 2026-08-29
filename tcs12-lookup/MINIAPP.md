# Mini app trên Mineflow

Ghi chép cấu trúc mini app **Thuế cơ sở 12 tỉnh Phú Thọ** đã dựng trên Mineflow,
để bàn giao và để biết chỗ nào còn phải điền.

- Mini app: `fa66578b-f16b-4d71-a385-5ad74c1ba807`
- Zalo Mini App ID: `3497968285913878146`
- Trạng thái: **bản nháp, chưa phát hành**

## Các trang

| Thứ tự | Trang | Slug | Nội dung |
|---:|---|---|---|
| 0 | Trang chủ | `/` | Hero, ô tra cứu, dải chính sách hộ kinh doanh 2026, lưới điều hướng, thẻ quan tâm OA |
| 1 | Tra cứu | `tra-cuu` | CodeEmbed nạp widget từ backend |
| 2 | Hướng dẫn | `huong-dan` | Accordion 5 mục: hộ kinh doanh 2026 · quyết toán TNCN · hoàn thuế · eTax Mobile · ý nghĩa trạng thái 03/06 |
| 3 | Liên hệ | `lien-he` | Địa chỉ, điện thoại, giờ làm việc, 11 xã/phường, nút chat OA |
| 4 | Thank You | `thank-you` | Trang mặc định của Mineflow, chưa dùng |

## Còn phải điền trước khi phát hành

| Chỗ | Hiện tại | Cần |
|---|---|---|
| CodeEmbed trang `tra-cuu` | `API = 'https://api-tcs12.example.vn'` | Địa chỉ backend thật sau khi deploy |
| `ChatWithOAButton` trang `lien-he` | `oaId: ''` | ID Zalo OA của đơn vị |
| Điện thoại trang `lien-he` | *Đơn vị bổ sung số điện thoại tiếp nhận* | Số hotline thật |
| Giờ làm việc | *Giờ hành chính, từ thứ Hai đến thứ Sáu* | Đơn vị xác nhận giờ cụ thể |
| Logo, ảnh trụ sở | Chưa có | Đơn vị cung cấp |

## Nội dung phải được đơn vị duyệt

Trang `huong-dan` nêu mốc thời gian và ngưỡng doanh thu cụ thể (hạn quyết toán
31/3 và 04/5/2026, ngưỡng 1 tỷ đồng để dùng hóa đơn điện tử từ máy tính tiền).
Nội dung tổng hợp từ nguồn công khai và **phải được lãnh đạo đơn vị rà soát,
duyệt trước khi phát hành** — đây là thông tin chính sách thuế đưa tới người dân.

Cuối trang đã có dòng lưu ý nội dung mang tính hướng dẫn chung và đề nghị liên hệ
trực tiếp đơn vị với trường hợp cụ thể.

## Vì sao widget không dán thẳng vào Mineflow

Trang `tra-cuu` chỉ chứa `src/widget/nap.html` (640 byte) gọi `GET /widget` của
backend. Widget thật nằm trong repo tại `src/widget/tra-cuu.html`.

Đổi lại: cập nhật giao diện chỉ cần deploy backend, không phải vào Mineflow sửa;
widget có lịch sử thay đổi trong git và chạy test được. Chi phí: thêm một lượt
gọi mạng khi mở trang, và nếu backend chết thì widget hiện thông báo dự phòng —
nhưng lúc đó tra cứu cũng không chạy được nên không mất gì thêm.

## Đã sửa so với mẫu dựng sẵn của Mineflow

Các section dựng sẵn mang giọng thương mại điện tử, không hợp cơ quan nhà nước:

- `oa-follow-card`: *Quan tâm OA để nhận ưu đãi* → *Quan tâm Zalo OA để nhận
  thông báo từ cơ quan thuế*; guidingText *Nhận thông báo khuyến mãi mới nhất từ
  cửa hàng* → *Nhận thông báo về chính sách thuế mới và nhắc hạn kê khai*
- `chat-cta-button`: *Tư vấn với shop* → *Gửi câu hỏi tới cơ quan thuế*

Nếu chèn thêm section dựng sẵn khác, kiểm tra lại toàn bộ chữ trước khi phát hành.
