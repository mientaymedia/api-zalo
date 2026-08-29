# tcs12-lookup

Chuẩn hóa và đồng bộ dữ liệu người nộp thuế cho Zalo Mini App của
**Thuế cơ sở 12 tỉnh Phú Thọ** — địa bàn 11 xã/phường, khoảng 6.600 hồ sơ
(4.193 doanh nghiệp/tổ chức và 2.431 hộ kinh doanh).

Đây là **giai đoạn 1** của dự án: đưa dữ liệu từ Google Sheet về dạng sạch,
có chỉ mục, và chỉ ra những dòng cần đơn vị sửa. Phần API tra cứu, OTP và ZNS
nằm ở giai đoạn sau.

## Vì sao không đọc thẳng Google Sheet

Sheet là nguồn gốc để cán bộ cập nhật bằng công cụ quen thuộc, nhưng app không
truy vấn trực tiếp: Sheets API giới hạn lượt gọi, không có chỉ mục, và mỗi lượt
tra cứu sẽ phải quét toàn bộ 6.600 dòng. Thay vào đó một tác vụ định kỳ đọc
Sheet, chuẩn hóa, rồi nạp vào cơ sở dữ liệu có chỉ mục theo mã số thuế và số
điện thoại.

## Chạy thử trên bản kết xuất Sheet

```bash
node src/cli/normalize.js data/sheet-demo.json out
```

Sinh ra hai file trong `out/`:

| File | Nội dung |
|---|---|
| `ban-ghi.json` | Bản ghi đã chuẩn hóa, dùng để nạp vào cơ sở dữ liệu |
| `bao-cao.md` | Báo cáo chất lượng dữ liệu để gửi đơn vị |

Chạy test: `npm test`

## Dữ liệu cá nhân

`data/` và `out/` đã được gitignore và **không được commit**. Bản ghi chứa mã
số thuế, họ tên và địa chỉ — là dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP.
Chỉ trao đổi qua kênh đã được đơn vị chấp thuận.

## Những gì bộ chuẩn hóa làm

| Việc | Chi tiết |
|---|---|
| Mã số thuế | Kiểm tra độ dài 10 hoặc 13 số **và số kiểm tra** theo thuật toán ngành thuế — bắt được lỗi gõ sai trước khi vào cơ sở dữ liệu |
| Số điện thoại | Gom mọi cách viết (`0912…`, `84912…`, `+84 912…`) về một dạng E.164 duy nhất. Không chuẩn hóa thì bước đối chiếu OTP sẽ trượt dù số đúng |
| Địa bàn | Khớp về 11 xã/phường. Tên đã hết hiệu lực **không bị tự gán bừa** — xem mục dưới |
| Trạng thái ĐKT | Tra bảng mã thay vì đọc chuỗi trong Sheet, vì chuỗi hay bị cắt cụt theo độ rộng cột |
| Ô văn bản | Cắt dấu nháy đơn Excel, gạch đầu dòng, gộp khoảng trắng |

### Nguyên tắc: không tự suy diễn sáp nhập đơn vị hành chính

Dữ liệu còn lẫn tên đơn vị hành chính cũ (`Thị trấn Kỳ Sơn (hết hiệu lực)`,
`Xã Dân Hạ (hết hiệu lực)`, `Phường Quỳnh Lâm`, `Phường Trung Minh`,
`Xã Dân Chủ`). Code **không** đoán các tên này thuộc xã/phường nào hiện nay —
gán sai địa bàn nghĩa là gán sai công chức quản lý. Những dòng đó vẫn nạp
được nhưng để trống mã địa bàn và bị liệt kê trong báo cáo để đơn vị xác nhận.
Khi có xác nhận, thêm vào `BI_DANH_DA_XAC_NHAN` trong
`src/normalize/wards.js`.

## Kết quả chạy trên dữ liệu demo

487 dòng (243 doanh nghiệp, 244 hộ kinh doanh):

- **487/487 mã số thuế đều hợp lệ** — không có dòng nào sai số kiểm tra
- **0 dòng tra cứu được**: Sheet chưa có cột số điện thoại, xem mục dưới
- 351 hồ sơ đang ở trạng thái cần xử lý thủ tục (mã 03 và 06)
- 69 dòng mô tả ngành nghề bị cắt cụt, 22 dòng thiếu phường/xã
- 8 dòng mang tên đơn vị hành chính cũ, 1 dòng ghi `Phường Gò Vấp` — ngoài địa bàn

## Điểm chặn: chưa có số điện thoại

Toàn bộ cơ chế xác thực dựa trên OTP gửi tới số điện thoại đã đăng ký. Sheet
hiện tại **không có cột nào chứa số điện thoại**, nên chưa hồ sơ nào tra cứu
được. Parser đã khai sẵn bí danh cột (`Số điện thoại`, `SĐT`, `Điện thoại`,
`Số ĐT`) — đơn vị bổ sung cột là chạy được ngay, không phải sửa code.

## Cấu trúc

```
src/normalize/   text · mst · phone · wards · status · taxpayer
src/sync/        parse-sheet (tách 2 khối, ánh xạ cột) · report
src/cli/         normalize (chạy trên bản kết xuất Sheet)
test/            16 test, chạy bằng node:test
```
