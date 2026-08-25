# Tạo Bot, xác thực & các API method

## Tạo Bot

1. Mở Zalo → tìm OA **Zalo Bot Manager** → chọn **Tạo bot** trong menu cửa sổ chat → mở Mini App **Zalo Bot Creator**.
2. Nhập tên Bot — **bắt buộc bắt đầu bằng tiền tố "Bot"** (vd `Bot MyShop`) — và thông tin cần thiết → nhấn **Tạo Bot**.
3. Hệ thống gửi qua tin nhắn Zalo: thông tin Bot + **`Bot Token`**.
4. Lập trình bằng Node.js, Python, hoặc nền tảng no-code.

Để reset `Bot Token`: vào Zalo Bot Creator → Thiết lập → làm theo hướng dẫn. Token mới gửi lại qua tin nhắn Zalo.

## Xác thực

`Bot Token` dạng `12345689:abc-xyz`, **không hết hạn** cho tới khi chủ động reset. Dùng cho **mọi** API bằng cách nhúng vào URL:
```
https://bot-api.zaloplatforms.com/bot${BOT_TOKEN}/<functionName>
```
Ví dụ: `https://bot-api.zaloplatforms.com/bot123456789:abc123xyz/getMe`

## Định dạng request chung

- Giao thức: **HTTPS bắt buộc**.
- Method hỗ trợ: **GET** hoặc **POST** cho mọi API (khuyến nghị GET cho API truy xuất dữ liệu, POST cho API ghi/cập nhật).
- 4 cách truyền tham số: query string (`?chat_id=123&text=Hello`), `application/x-www-form-urlencoded`, `application/json`, `multipart/form-data` (khi upload file).
- Encoding: **UTF-8** bắt buộc.
- **Tên API phân biệt hoa/thường.**

## Response chung

```json
{ "ok": true, "result": {...}, "description": "...", "error_code": ... }
```
`ok`: `true`/`false`. `result`: dữ liệu khi thành công. `description`/`error_code`: chi tiết lỗi (xem `02-webhook-and-groups.md`).

---

## `getMe` — kiểm tra Bot Token

```
POST https://bot-api.zaloplatforms.com/bot${BOT_TOKEN}/getMe
```
Không tham số. Response:
```json
{"ok": true, "result": {"id": "1459232241454765289", "account_name": "bot.VDKyGxQvc", "account_type": "BASIC", "can_join_groups": false}}
```

## `getUpdates` — long polling (chỉ dev/local)

```
POST https://bot-api.zaloplatforms.com/bot${BOT_TOKEN}/getUpdates
body: {"timeout": 30}
```
`timeout` (optional, giây, mặc định 30). **Không hoạt động nếu đã set Webhook** — phải `deleteWebhook` trước. Chỉ nên dùng ở local/dev/test; production dùng Webhook để tránh bỏ lỡ event. Response chứa dữ liệu tin nhắn dạng giống cấu trúc Webhook (xem `02-webhook-and-groups.md`).

## `setWebhook` — cấu hình Webhook URL

```
POST .../setWebhook
body: {"url": "https://your-webhookurl.com", "secret_token": "mykey-abcyxz"}
```
| Field | Bắt buộc | Mô tả |
|---|---|---|
| `url` | ✓ | HTTPS bắt buộc. `localhost`/`127.0.0.1`/IP nội bộ (`192.168.x.x`, `10.x.x.x`...) **bị từ chối**. Local dev dùng ngrok/Cloudflare Tunnel |
| `secret_token` | ✓ | 8-256 ký tự, đính kèm trong header `X-Bot-Api-Secret-Token` mọi request Zalo gọi tới bạn — dùng để xác thực |

Sau khi lưu, hệ thống **tự động test** ngay và trả `verification` trong response:
```json
{"ok": true, "result": {"url": "...", "updated_at": 1749538250568,
  "verification": {"ok": true, "url": "...", "status_code": 200, "outcome": "webhook.ok", "latency_ms": 214, "hint": "Your endpoint responded successfully."}
}}
```
Webhook URL **vẫn được lưu** dù verification thành công hay thất bại — có thể đăng ký trước khi server deploy xong.

## `testWebhook` — kiểm tra thủ công Webhook hiện tại

```
POST .../testWebhook
```
Không tham số. Response giống `verification` ở trên (field `result.ok` mới là trạng thái Webhook thật, `ok` ngoài cùng chỉ là "gọi API thành công"). Bảng `outcome`:

| `outcome` | Ý nghĩa |
|---|---|
| `webhook.ok` | Phản hồi thành công (2xx) |
| `webhook.http.403` | Bị từ chối 403 — WAF/CDN, IP allowlist, hoặc chặn theo User-Agent |
| `webhook.http.404` | 404 — endpoint chưa deploy hoặc không nhận POST |
| `webhook.http.5xx` | Lỗi server xử lý request |
| `webhook.http.other` | Mã khác không phải 2xx (vd redirect 3xx — Zalo **không** tự theo redirect, phải đăng ký URL cuối cùng) |
| `webhook.err.tls` | Lỗi bắt tay TLS — chain chứng chỉ thiếu/hết hạn/CA nội bộ |
| `webhook.err.dns` | Không phân giải được hostname công khai |
| `webhook.err.timeout` | Không phản hồi kịp — nên trả 2xx ngay rồi xử lý logic bất đồng bộ |
| `webhook.err.conn` / `webhook.err.proxy` | Không kết nối được tới Webhook URL |
| `webhook.err.blocked` | URL không truy cập công khai (localhost, IP nội bộ) |
| `webhook.err.other` | Lỗi không xác định |

⚠️ API này giới hạn số lần gọi/ngày/bot — vượt quá trả `"ok": false, "errorCode": 426`.

## `deleteWebhook` — gỡ Webhook, quay lại `getUpdates`

```
POST .../deleteWebhook
```
Không tham số. Response: `{"ok": true, "result": {"url": "", "updated_at": ...}}`.

## `getWebhookInfo` — trạng thái Webhook hiện tại

```
POST .../getWebhookInfo
```
Response: `{"ok": true, "result": {"url": "...", "updated_at": ...}}`.

---

## `sendMessage` — gửi tin văn bản

```
POST .../sendMessage
body: {"chat_id": "abc.xyz", "text": "Hello"}
```
| Field | Bắt buộc | Mô tả |
|---|---|---|
| `chat_id` | ✓ | ID người nhận/cuộc trò chuyện |
| `text` | ✓ | 1-2000 ký tự |
| `parse_mode` | – | `markdown` hoặc `html` — server tự parse, loại bỏ markup khỏi hiển thị |
| `text_styles` | – | Mảng style run áp trực tiếp lên `text` thô |

### Rich text — Cách 1: `parse_mode`

**Markdown**: `**đậm**`/`__đậm__`, `*nghiêng*`/`_nghiêng_`, `***đậm nghiêng***`, `~~gạch ngang~~`, `` `code` `` (giữ nguyên, không định dạng), `#`…`####` (đậm, `#` còn tăng cỡ chữ), `-`/`*`/`+` (list không thứ tự), `1.` (list có thứ tự), `>` (thụt lề, mỗi cấp `>` = 1 mức), khoảng trắng đầu dòng (2 khoảng trắng = 1 mức thụt lề), `{red}…{/red}` / `{orange}` / `{yellow}` / `{green}` (màu chữ), `{big}…{/big}` (cỡ lớn), `{underline}…{/underline}` (gạch chân), `\*`/`\_`... (escape).

**HTML**: `<b>`/`<strong>`, `<i>`/`<em>`, `<u>`, `<s>`/`<del>`/`<strike>`, `<h1>`–`<h6>` (đậm, h1-h4 tăng cỡ), `<ul>`/`<ol>`/`<li>`, `<p>`/`<div>` (xuống dòng), `style="..."` (chỉ nhận `font-size`, `font-weight`, `font-style`, `text-decoration`, `color` trong bảng màu hỗ trợ). Thẻ khác bị loại bỏ nhưng **giữ nội dung text bên trong**.

### Rich text — Cách 2: `text_styles`

```json
{"chat_id": "abc.xyz", "text": "Xin chào bạn",
 "text_styles": [{"start": 0, "len": 7, "st": ["b", "c_db342e"]}]}
```
`start`/`len`: tính theo **UTF-16 code unit** (như JS/Java string index). `st`: mảng mã định dạng.

| Mã `st` | Ý nghĩa |
|---|---|
| `b` | Đậm |
| `i` | Nghiêng |
| `u` | Gạch chân |
| `s` | Gạch ngang |
| `f_13`/`f_15`/`f_18`/`f_20` | Cỡ chữ nhỏ/thường/lớn/rất lớn |
| `c_050a19` | Màu mặc định |
| `c_15a85f` | Xanh lá |
| `c_f7b503` | Vàng |
| `c_f27806` | Cam |
| `c_db342e` | Đỏ |
| `lst_1` / `lst_2` | List không thứ tự / có thứ tự |
| `ind_1`…`ind_5` | Thụt lề mức 1-5 |

Mã lạ bị bỏ qua; offset vượt phạm vi `text` tự điều chỉnh/loại bỏ.

⚠️ **`parse_mode` và `text_styles` không kết hợp được** — 2 hệ offset khác nhau. Gửi cả hai → `parse_mode` được ưu tiên, `text_styles` bị bỏ qua.

Response: `{"ok": true, "result": {"message_id": "...", "date": 1749632637199}}`.

## `sendPhoto`

```json
{"chat_id": "abc.xyz", "caption": "My photo", "photo": "https://placehold.co/600x400"}
```
`photo` bắt buộc (URL ảnh). `caption` optional, 1-2000 ký tự.

## `sendSticker`

```json
{"chat_id": "abc.xyz", "sticker": "0e078a2fb66a5f34067b"}
```
`sticker` lấy id từ `stickers.zaloapp.com`.

## `sendChatAction`

```json
{"chat_id": "abc.xyz", "action": "typing"}
```
`action`: `typing` (tin văn bản) | `upload_photo` (sắp ra mắt). Response: `{"ok": true}` (không có `result`).

## `sendVoice`

```json
{"chat_id": "abc.xyz", "voice_url": "https://example.com/audio.aac"}
```
`voice_url` bắt buộc, phần mở rộng `.aac`. **Chỉ hỗ trợ chat 1-1** — không có caption. Gửi vào `chat_id` nhóm: request có thể trả `ok` nhưng tin **không tới nơi**.
