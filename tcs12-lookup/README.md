# tcs12-lookup

Chuẩn hóa và đồng bộ dữ liệu người nộp thuế cho Zalo Mini App của
**Thuế cơ sở 12 tỉnh Phú Thọ** — địa bàn 11 xã/phường, khoảng 6.600 hồ sơ
(4.193 doanh nghiệp/tổ chức và 2.431 hộ kinh doanh).

Gồm bộ chuẩn hóa dữ liệu từ Google Sheet, API tra cứu xác thực bằng OTP, và
widget giao diện ba màn cho mini app. Phần còn thiếu là cổng ZNS thật — xem
mục cuối.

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

## API tra cứu

Chạy tại máy (cổng ZNS giả lập — mã OTP in ra màn hình, không gửi tin thật):

```bash
TCS12_KHOA_BI_MAT=<khoa> node src/api/server.js 8787 out/ban-ghi.json
```

| Đầu API | Vào | Ra |
|---|---|---|
| `POST /tra-cuu/bat-dau` | `loaiNnt`, `mst`, `sdt4so` | `maPhien`, `sdtDaChe`, `hetHanLuc` |
| `POST /tra-cuu/xac-thuc` | `maPhien`, `otp` | `hoSo` đã lọc trường |
| `POST /tra-cuu/gui-lai` | `maPhien` | `hetHanLuc` mới |
| `GET /widget` | | giao diện tra cứu cho iframe Mineflow |
| `GET /health` | | số hồ sơ đã nạp |

Định danh thiết bị đi trong tiêu đề `x-thiet-bi`, chỉ dùng để đếm hạn mức và
được băm trước khi ghi nhật ký.

### Vì sao thiết kế như vậy

**Mã số thuế không phải thông tin bí mật.** MST doanh nghiệp tra được công khai,
nên chỉ nhập MST là gửi OTP thì người ngoài dò được danh sách hồ sơ của đơn vị.
Bước khởi tạo vì thế đòi **MST kèm 4 số cuối điện thoại đã đăng ký**.

**Thông báo thất bại chỉ có một.** "MST không tồn tại" và "4 số cuối sai" trả về
mã lỗi, thông báo và mã HTTP giống hệt nhau. Phân biệt được hai trường hợp này
là dò được danh sách.

**Hạn mức.** 3 OTP/MST/giờ · 5 OTP/số điện thoại/giờ · 20 lượt/thiết bị/giờ ·
5 lần sai OTP thì hủy phiên · 10 lần dò sai thì khóa thiết bị 24 giờ.

**Lọc trường ở máy chủ, theo danh sách trắng.** Ghi chú nội bộ, số điện thoại
đầy đủ và số giấy tờ đầy đủ không bao giờ ra khỏi máy chủ; giấy tờ chỉ còn 4 số
cuối. Danh sách trắng nghĩa là thêm cột mới vào CSDL sẽ không vô tình rò ra API.

**CORS mở `*`, không dùng cookie.** Widget chạy trong iframe sandbox của Mineflow
nên gửi `Origin: null` — đã kiểm chứng bằng thực nghiệm trên chính mini app.
Không whitelist được theo origin, nên mọi kiểm soát lạm dụng phải nằm ở máy chủ.

**Không khóa vào nền tảng nào.** Tầng HTTP dùng `Request`/`Response` chuẩn Web và
mật mã dùng WebCrypto, nên chạy được trên Cloudflare Workers, Vercel, Deno, Bun
và Node. Nơi đặt máy chủ chưa chốt — có thể phải đặt trong nước.

## Widget tra cứu

Giao diện ba màn (nhập mã số thuế → nhập OTP → kết quả), mobile-first 390px,
nằm ở `src/widget/tra-cuu.html`.

**Backend phục vụ widget, không dán thẳng vào Mineflow.** Trang Mineflow chỉ giữ
`src/widget/nap.html` — một đoạn nạp 640 byte gọi `GET /widget`. Nhờ vậy cập
nhật giao diện chỉ cần deploy lại backend, không phải sửa mini app, và widget
vẫn nằm trong repo để xem lại lịch sử và kiểm thử.

Widget chạy trong iframe sandbox có origin mờ nên `localStorage` có thể ném lỗi;
định danh thiết bị vì thế có đường lui sang mã tạm trong bộ nhớ.

Đã kiểm chứng bằng Chromium thật: điền mã số thuế và 4 số cuối, nhận OTP, xác
thực, ra hồ sơ — đi hết ba màn không lỗi console.

## Đồng bộ từ Google Sheet

```bash
TCS12_SA_KEY=/duong/dan/service-account.json \
TCS12_SHEET_ID=<spreadsheetId> \
TCS12_SHEET_RANGE='A1:Z20000' \
TCS12_DB=/var/lib/tcs12/tcs12.db \
TCS12_BAO_CAO=/var/log/tcs12/bao-cao.md \
node src/cli/sync.js
```

Chạy theo lịch 15 phút một lần. Thoát với mã khác 0 khi chốt chặn an toàn chặn
lại, để bộ lập lịch báo động thay vì âm thầm bỏ qua.

**Tài khoản dịch vụ chỉ cần quyền chỉ đọc.** Chia sẻ Sheet cho `client_email` của
nó ở quyền Viewer. Đừng dùng tài khoản cá nhân của cán bộ — người đó nghỉ việc
hoặc đổi mật khẩu là đồng bộ chết. Phạm vi xin trong JWT là
`spreadsheets.readonly`, không hơn.

Tự ký JWT bằng WebCrypto thay vì kéo thư viện `googleapis`: chỉ cần đúng một
luồng RS256, và giữ được tính chạy-mọi-nền-tảng của phần còn lại.

### Chốt chặn an toàn

Cán bộ lỡ tay lọc hoặc xóa dữ liệu trên Sheet là chuyện xảy ra được, và nếu cứ
thế ghi đè thì cơ sở dữ liệu hỏng theo. Nếu số dòng của một khối **sụt quá 20%**
so với những gì kho đang có, tác vụ **dừng và không ghi gì cả**, in ra lý do.
Khi sụt giảm đúng là thực tế thì chạy lại với `--bo-qua-chot-chan`.

Một khối vắng mặt hoàn toàn trong lần đọc cũng không bị quét sạch — đọc thiếu
khối hộ kinh doanh thì dữ liệu hộ kinh doanh vẫn còn nguyên.

## Kho dữ liệu

Hai bản, cùng một bộ phương thức nên thay nhau được:

| Bản | Dùng khi |
|---|---|
| `core/store.js` — `KhoTrongBoNho` | Phát triển và kiểm thử. Mất sạch khi khởi động lại |
| `core/store-sqlite.js` — `KhoSqlite` | Chạy thật. Lược đồ ở `core/schema.sql` |

Chọn SQLite vì bản tự vận hành (máy chủ trong nước) chạy được ngay, và Cloudflare
D1 cũng là SQLite nên lược đồ dùng lại không phải sửa. Chuyển sang PostgreSQL chỉ
cần viết lớp tương đương với đúng bộ phương thức đó.

Toàn bộ luồng tra cứu — gửi OTP, xác thực, hạn mức, hết hạn phiên — có test chạy
trên `KhoSqlite` chứ không chỉ trên bản trong bộ nhớ.

### Hai điểm về dữ liệu cá nhân trong lược đồ

**Không có cột số giấy tờ đầy đủ.** Bộ chuẩn hóa cắt còn 4 số cuối trước khi ghi,
vì không chức năng nào cần số đầy đủ. Số đầy đủ không bao giờ chạm tới cơ sở dữ
liệu, nên cũng không thể rò ra từ đó. Có test khóa lại điều này ở cấp lược đồ.

**Không có cột ghi chú nội bộ.** Ghi chú của cán bộ không cần sang hệ thống tra
cứu, nên không mang sang.

**Dòng biến mất khỏi Sheet bị đánh dấu ngừng hiệu lực, không bị xóa** — tra cứu
không ra nữa nhưng dòng vẫn còn để đối chiếu khi cần.

## Gửi tin: cần ZNS, không phải ZBS

`references/02-messaging.md` của repo mô tả **ZBS Template Message**
(`v3.0/oa/message/transaction`) — gửi tới `user_id` và đòi người nhận đã tương
tác với OA trong 1 năm gần nhất. **Không dùng được cho OTP**: người nộp thuế tra
cứu có thể chưa từng liên hệ OA, và ta chỉ có số điện thoại chứ không có user_id.

Thứ cần là **ZNS** — gửi theo số điện thoại, không đòi quan tâm OA. Repo chưa có
tài liệu ZNS, nên `CongZnsZalo` trong `src/core/zns.js` cố ý chưa cài đặt và ném
lỗi rõ ràng. Cần: tài liệu ZNS chính thức, OA đã xác thực, và hai mẫu tin được
Zalo duyệt (Mã xác thực, Kết quả tra cứu). Không đoán cấu trúc request — đoán sai
thì lỗi chỉ lộ ra khi đã chạy thật.

## Cấu trúc

```
src/normalize/   text · mst · phone · wards · status · taxpayer
src/sync/        parse-sheet (tách 2 khối, ánh xạ cột) · report
                 google-auth (JWT tài khoản dịch vụ) · sheets · dong-bo
src/core/        hash · store · store-sqlite · schema.sql · ratelimit · zns · loc-ho-so · tracuu
src/api/         http (Request/Response chuẩn Web) · server (chạy tại máy)
src/widget/      tra-cuu (giao diện 3 màn) · nap (đoạn nạp cho Mineflow)
src/cli/         normalize (chạy trên bản kết xuất Sheet) · sync (đồng bộ thật)
test/            55 test, chạy bằng node:test, không phụ thuộc thư viện ngoài
```
