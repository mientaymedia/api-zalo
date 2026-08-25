# Hướng dẫn dựng Bot & OpenClaw

## SDK có sẵn

- **Python**: [`python-zalo-bot`](https://pypi.org/project/python-zalo-bot/) (PyPI)
- **Node.js**: [`node-zalo-bot`](https://www.npmjs.com/package/node-zalo-bot) (npm)

Cả 2 SDK bọc sẵn API thô ở `01-auth-and-api.md` — ưu tiên dùng SDK thay vì tự gọi HTTP nếu ngôn ngữ đang dùng là Python/Node.

## Cách 1 — Polling (`getUpdates`), phù hợp dev/local, mới bắt đầu

Phù hợp: chạy thử/dev, không cần domain public.

1. **Tạo Bot** → nhận `Bot Token` (xem `01-auth-and-api.md`).
2. Viết handler cho các lệnh, chạy `run_polling()`.

```python
from zalo_bot import Update
from zalo_bot.ext import ApplicationBuilder, CommandHandler, ContextTypes

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(f"Chào {update.effective_user.display_name}! Tôi là chatbot!")

async def echo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    message = " ".join(context.args)
    if message:
        await update.message.reply_text(f"Bạn vừa nói: {message}")
    else:
        await update.message.reply_text("Hãy nhập gì đó sau lệnh /echo")

if __name__ == "__main__":
    app = ApplicationBuilder().token("YOUR TOKEN HERE").build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("echo", echo))
    print("🤖 Bot đang chạy...")
    app.run_polling()
```

## Cách 2 — Webhook, phù hợp production

Phù hợp: server luôn online, không bỏ lỡ event.

1. **Tạo Bot** → nhận `Bot Token`.
2. **Thiết lập server** với domain HTTPS: local dev dùng `ngrok http 3000` hoặc tương tự; production dùng Render/Railway/Vercel... (đã hỗ trợ HTTPS sẵn).
3. Gọi `setWebhook` (xem `01-auth-and-api.md`) để đăng ký URL.
4. Viết logic xử lý webhook.

```python
from flask import Flask, request
from zalo_bot import Bot, Update
from zalo_bot.ext import Dispatcher, CommandHandler, MessageHandler, filters, CallbackContext

TOKEN = 'YOUR_ZALO_BOT_TOKEN'
bot = Bot(token=TOKEN)
app = Flask(__name__)

@app.before_first_request
def setup_webhook():
    bot.set_webhook(url='https://your-ngrok-or-domain/webhook')

def start(update: Update, context):
    update.message.reply_text(f"Xin chào {update.effective_user.first_name}!")

def echo(update: Update, context):
    update.message.reply_text(f"Bạn vừa nói: {update.message.text}")

@app.route('/webhook', methods=['POST'])
def webhook():
    update = Update.de_json(request.get_json(force=True), bot)
    dispatcher.process_update(update)
    return 'ok'

dispatcher = Dispatcher(bot, None, workers=0)
dispatcher.add_handler(CommandHandler('start', start))
dispatcher.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, echo))

if __name__ == '__main__':
    app.run(port=8443)
```

⚠️ Ví dụ trên dùng SDK bậc cao (`Dispatcher`/`CommandHandler`) — nếu không dùng SDK, tự implement endpoint theo mẫu Express ở `02-webhook-and-groups.md` và gọi thẳng `sendMessage` qua HTTP.

## OpenClaw — trợ lý AI cá nhân qua Zalo (My ClawBot)

Plugin `@zalo-platforms/openclaw-zaloclawbot` kết nối OpenClaw để tạo **My ClawBot** — trợ lý AI cá nhân chạy trực tiếp trên Zalo, không cần tự viết integration.

**Điều kiện trước khi bắt đầu**: đã cài OpenClaw, đã chạy `openclaw onboard`, đã cấu hình AI Provider (OpenAI/Claude/Gemini...).

### Bước 1 — Cài plugin
```bash
npx -y @zalo-platforms/openclaw-zaloclawbot-cli install
```

### Bước 2 — Tạo My ClawBot
- Terminal hiện QR Code → quét bằng Zalo.
- Nhấn **Tạo My ClawBot** để cho phép plugin: tạo bot cho tài khoản, kết nối với OpenClaw, đồng bộ thiết lập.

### Bước 3 — Chat
My ClawBot xuất hiện trong danh sách chat Zalo — trò chuyện như bình thường.

Đây là con đường **không cần tự code API** — phù hợp khi người dùng chỉ muốn 1 trợ lý AI cá nhân nhanh, không cần tùy biến logic bot phức tạp. Nếu cần bot có logic nghiệp vụ riêng (trả lời đơn hàng, CSKH theo kịch bản...), dùng Cách 1/Cách 2 ở trên thay vì OpenClaw.
