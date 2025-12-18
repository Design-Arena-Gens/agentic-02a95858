# راهنمای راه‌اندازی ربات تلگرام تبدیل عکس به PDF

## مرحله 1: ساخت ربات در تلگرام

1. به [@BotFather](https://t.me/BotFather) در تلگرام پیام دهید
2. دستور `/newbot` را ارسال کنید
3. نام و username برای ربات خود انتخاب کنید
4. توکن ربات را کپی کنید (مانند: `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)

## مرحله 2: تنظیم Environment Variable در Vercel

قبل از deploy، باید توکن ربات را در Vercel تنظیم کنید:

### روش 1: از طریق Vercel Dashboard (توصیه می‌شود)

1. به [vercel.com](https://vercel.com) بروید
2. پروژه `agentic-02a95858` را باز کنید
3. به Settings → Environment Variables بروید
4. یک متغیر جدید اضافه کنید:
   - **Name**: `TELEGRAM_BOT_TOKEN`
   - **Value**: توکن ربات خود را وارد کنید
   - **Environment**: Production, Preview, Development را انتخاب کنید
5. Save کنید

### روش 2: از طریق Vercel CLI

```bash
# توکن ربات را به عنوان secret اضافه کنید
vercel secrets add telegram_bot_token "YOUR_BOT_TOKEN_HERE"

# سپس env variable را به پروژه اضافه کنید
vercel env add TELEGRAM_BOT_TOKEN production
# وقتی پرسید، بگویید از secret استفاده می‌کنید: @telegram_bot_token
```

## مرحله 3: Deploy در Vercel

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN
```

## مرحله 4: تنظیم Webhook

بعد از deploy موفق، webhook را تنظیم کنید:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=https://agentic-02a95858.vercel.app/api/webhook"
```

**توجه**: `<YOUR_BOT_TOKEN>` را با توکن واقعی ربات خود جایگزین کنید.

انتظار دارید پاسخی مانند این دریافت کنید:
```json
{"ok":true,"result":true,"description":"Webhook was set"}
```

## مرحله 5: تست ربات

1. ربات خود را در تلگرام پیدا کنید
2. دستور `/start` را ارسال کنید
3. چند عکس ارسال کنید
4. دستور `/convert` را بزنید
5. فایل PDF دریافت کنید!

## عیب‌یابی

### چک کردن وضعیت webhook:

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

### حذف webhook (در صورت نیاز):

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/deleteWebhook"
```

### لاگ‌های Vercel:

لاگ‌ها را در Vercel Dashboard بررسی کنید:
https://vercel.com/arcada-agentic-models/agentic-02a95858/deployments

## دستورات ربات

- `/start` - شروع و نمایش راهنما
- `/convert` - تبدیل عکس‌ها به PDF
- `/clear` - پاک کردن عکس‌های ذخیره شده

## نکات مهم

- ربات تا 50 عکس برای هر کاربر نگهداری می‌کند
- عکس‌ها بعد از تبدیل به PDF پاک می‌شوند
- از دستور `/clear` برای شروع مجدد استفاده کنید
- حداکثر اندازه فایل عکس: 20MB (محدودیت تلگرام)
- حداکثر اندازه PDF خروجی: 50MB (محدودیت تلگرام)
