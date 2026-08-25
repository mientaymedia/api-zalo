---
name: zalo-bot
description: Tài liệu tham chiếu để xây dựng Zalo Bot (bot-api.zaloplatforms.com) — tài khoản bot tự động trên Zalo, khác với Zalo OA/Official Account API. Dùng skill này khi người dùng hỏi về Zalo Bot, Bot Token, bot-api.zaloplatforms.com, Zalo Bot Creator, getUpdates/setWebhook/sendMessage của Zalo Bot, OpenClaw + Zalo, hoặc muốn viết chatbot/trợ lý tự động chạy trên Zalo (polling hoặc webhook) — kể cả khi họ chỉ nói "làm bot Zalo" mà không nêu tên API cụ thể. LUÔN đọc file reference tương ứng trước khi viết code hay trả lời chi tiết về endpoint/tham số. Nếu câu hỏi thực chất là về Zalo Official Account (OA) — gửi tin qua OA, webhook OA, OA Extension, Mini App — dùng skill `api-zalo` thay vì skill này; 2 sản phẩm có model xác thực và endpoint hoàn toàn khác nhau.
---

# Zalo Bot — tài liệu tham chiếu

Zalo Bot là **sản phẩm riêng biệt** với Zalo Official Account (OA):

| | Zalo Bot | Zalo OA (xem skill `api-zalo`) |
|---|---|---|
| Base URL | `bot-api.zaloplatforms.com/bot<TOKEN>/<method>` | `openapi.zalo.me/v{2,3}.0/oa/...` |
| Xác thực | `Bot Token` nhúng thẳng trong URL, **không hết hạn** trừ khi tự reset | `access_token` OAuth 2.0, hết hạn 25h, cần refresh_token |
| Tạo qua | OA "Zalo Bot Manager" → Mini App Zalo Bot Creator | `developers.zalo.me` → tạo App + liên kết OA |
| Đối tượng | Tài khoản bot tự động, chat 1-1/nhóm (beta) | Tài khoản chính thức doanh nghiệp |

Đừng lẫn 2 model xác thực khi viết code — `Bot Token` đi trong path URL, còn OA `access_token` đi trong header.

## Chỉ mục

| File | Nội dung |
|---|---|
| `references/01-auth-and-api.md` | Tạo Bot, mô hình `Bot Token`, định dạng URL/tham số, toàn bộ method: `getMe`, `getUpdates`, `setWebhook`, `testWebhook`, `deleteWebhook`, `getWebhookInfo`, `sendMessage` (rich text `parse_mode`/`text_styles`), `sendPhoto`, `sendSticker`, `sendChatAction`, `sendVoice` |
| `references/02-webhook-and-groups.md` | Cấu trúc webhook event, các loại tin nhắn nhận về, tương tác trong nhóm chat (beta), bảng mã lỗi |
| `references/03-guides.md` | Hướng dẫn dựng bot polling / webhook (code mẫu Python), plugin OpenClaw (trợ lý AI cá nhân qua Zalo) |

## Gotcha quan trọng

- **`getUpdates` và Webhook loại trừ lẫn nhau** — đã set Webhook thì `getUpdates` ngừng hoạt động, phải `deleteWebhook` trước khi quay lại polling.
- **`getUpdates` chỉ dùng cho dev/local** — production luôn dùng Webhook để không bỏ lỡ sự kiện.
- Webhook Zalo Bot xác thực bằng header `X-Bot-Api-Secret-Token` (so khớp với `secret_token` đã đăng ký ở `setWebhook`) — **khác hoàn toàn** công thức HMAC `X-ZEvent-Signature` của webhook OA (xem skill `api-zalo`).
- **`parse_mode` và `text_styles` không dùng chung được** — hai hệ tọa độ offset khác nhau (parse_mode tính trên text đã bỏ markup, text_styles tính trên text thô); gửi cả hai thì `parse_mode` được ưu tiên, `text_styles` bị bỏ qua.
- `sendVoice` **chỉ hỗ trợ chat 1-1**, gửi vào `chat_id` nhóm có thể trả `ok` nhưng tin không tới nơi.
- Sự kiện `message.unsupported.received` (thay vì nội dung thật) là **bắt buộc theo luật** khi người gửi thuộc nhóm đối tượng đặc biệt (trẻ em, người khuyết tật, người không biết chữ...) — code xử lý webhook phải xử lý case này, không giả định luôn có `text`/`photo`.
- Tương tác Bot trong **nhóm chat đang beta** — có thể thay đổi.
