# Webhook, tương tác nhóm & mã lỗi

## Webhook

```
URL: https://your-webhookurl.com   (do bạn thiết lập qua setWebhook)
Method: POST
Headers: X-Bot-Api-Secret-Token: <secret_token đã đăng ký>
Content-Type: application/json
```

**Luôn xác thực header `X-Bot-Api-Secret-Token`** khớp với `secret_token` đã đăng ký ở `setWebhook` trước khi xử lý — đây là cơ chế xác thực duy nhất, không có chữ ký HMAC như webhook OA.

Nếu không nhận được sự kiện nào: gọi `testWebhook` (xem `01-auth-and-api.md`) để tự chẩn đoán trước khi liên hệ hỗ trợ.

### Mẫu xử lý (Express)

```js
app.use(express.json());
const WEBHOOK_SECRET_TOKEN = 'your-secret-token';

app.post("/webhooks", async (req, res) => {
  const secretToken = req.headers["x-bot-api-secret-token"];
  if (secretToken !== WEBHOOK_SECRET_TOKEN) {
    return res.status(403).json({ message: "Unauthorized" });
  }
  const body = req.body;
  // xử lý logic ở đây
  res.json({ message: "Success" }); // trả 2xx nhanh, xử lý nặng thì làm bất đồng bộ
});
```

### Cấu trúc payload

```json
{
  "ok": true,
  "result": {
    "message": {
      "from": {"id": "6ede9afa66b88fe6d6a9", "display_name": "Ted", "is_bot": false},
      "chat": {"id": "6ede9afa66b88fe6d6a9", "chat_type": "PRIVATE"},
      "text": "Xin chào",
      "message_id": "2d758cb5e222177a4e35",
      "date": 1750316131602
    },
    "event_name": "message.text.received"
  }
}
```

`ok` luôn `true`. `result.event_name`:

| `event_name` | Ý nghĩa |
|---|---|
| `message.text.received` | Tin nhắn văn bản |
| `message.image.received` | Tin nhắn hình ảnh |
| `message.sticker.received` | Tin nhắn Sticker |
| `message.voice.received` | Tin nhắn thoại |
| `message.unsupported.received` | Tin nhắn chưa hỗ trợ xử lý — **hoặc** người gửi thuộc nhóm đối tượng đặc biệt (trẻ em, người khuyết tật, người không biết chữ...), theo quy định pháp luật hiện hành. **Đừng giả định `message` luôn có `text`/`photo` khi xử lý webhook.** |

### `message` object

| Field | Bắt buộc | Mô tả |
|---|---|---|
| `from` | ✓ | Người gửi: `{id, display_name, is_bot}` |
| `chat` | ✓ | `{id, chat_type}` — `chat_type`: `PRIVATE` (1-1) hoặc `GROUP` (Beta). **Dùng `chat.id` để gửi phản hồi** |
| `text` | – | Nội dung tin văn bản |
| `photo` | – | URL ảnh |
| `caption` | – | Text kèm ảnh |
| `sticker` | – | Sticker id (từ `stickers.zaloapp.com`) |
| `url` | – | URL sticker |
| `voice_url` | – | URL file âm thanh |

## Tương tác Bot trong Nhóm chat (⚠️ đang thử nghiệm nội bộ, sắp ra mắt)

### Thêm Bot vào nhóm

1. Mở Mini App **Zalo Bot Creator** → chọn bot → vào trang thông tin Bot.
2. Mục "Mời Bot vào nhóm" → chia sẻ link vào nhóm chat.
3. Trưởng nhóm nhấn vào link Bot trong khung chat nhóm.
4. Popup xác nhận "Thêm Bot vào Nhóm" → **Xác nhận**.
5. Bot gửi tin nhắn chào mừng khi tham gia thành công.

### Cách thành viên tương tác với Bot trong nhóm

- **Reply (Quote)** trực tiếp vào 1 tin nhắn Bot đã gửi trước đó → Bot nhận sự kiện.
- **Mention** Bot bằng cú pháp `@` + chọn tên Bot → Bot nhận sự kiện.

`chat.id` trong payload webhook = ID của nhóm — dùng để gọi `sendMessage`/… phản hồi đúng nhóm đó.

## Bảng mã lỗi

| Mã lỗi | Ý nghĩa |
|---|---|
| 400 | Bad request — sai đường dẫn hoặc API name không hợp lệ |
| 401 | Unauthorized — Token hết hạn hoặc không hợp lệ |
| 403 | Internal server error |
| 404 | Not found — yêu cầu truy cập không lệ |
| 408 | Request timeout — quá thời gian xử lý cho phép |
| 429 | Quota exceeded — vượt giới hạn sử dụng API |

Với lỗi cụ thể, xem thêm field `description` trong response để biết chi tiết.
