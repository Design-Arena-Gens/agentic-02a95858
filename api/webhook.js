const TelegramBot = require('node-telegram-bot-api');
const PDFDocument = require('pdfkit');
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Storage for user images (in-memory for serverless)
const userImages = new Map();

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

if (!BOT_TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN environment variable is required');
  process.exit(1);
}

// Create bot instance
const bot = new TelegramBot(BOT_TOKEN);

// Download image from Telegram
async function downloadImage(fileId) {
  try {
    const file = await bot.getFile(fileId);
    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;

    return new Promise((resolve, reject) => {
      https.get(fileUrl, (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => resolve(Buffer.concat(chunks)));
        response.on('error', reject);
      }).on('error', reject);
    });
  } catch (error) {
    console.error('Error downloading image:', error);
    throw error;
  }
}

// Create PDF from images
async function createPDF(images) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    images.forEach((imageBuffer, index) => {
      try {
        // Add a new page for each image
        doc.addPage({ margin: 0 });

        // Fit image to page
        doc.image(imageBuffer, 0, 0, {
          fit: [doc.page.width, doc.page.height],
          align: 'center',
          valign: 'center'
        });
      } catch (error) {
        console.error(`Error adding image ${index} to PDF:`, error);
      }
    });

    doc.end();
  });
}

// Handle /start command
async function handleStart(chatId) {
  const welcomeMessage = `سلام! به ربات تبدیل عکس به PDF خوش آمدید! 🎉

چگونه استفاده کنم؟
1️⃣ یک یا چند عکس برای من ارسال کنید
2️⃣ دستور /convert را بزنید
3️⃣ فایل PDF شما آماده است!

دستورات:
/start - شروع مجدد
/convert - تبدیل عکس‌ها به PDF
/clear - پاک کردن عکس‌های ذخیره شده

آماده دریافت عکس‌های شما هستم! 📸`;

  await bot.sendMessage(chatId, welcomeMessage);
}

// Handle photo
async function handlePhoto(chatId, photo) {
  try {
    await bot.sendMessage(chatId, '⏳ در حال دریافت عکس...');

    // Get the largest photo size
    const fileId = photo[photo.length - 1].file_id;
    const imageBuffer = await downloadImage(fileId);

    // Initialize user's image array if not exists
    if (!userImages.has(chatId)) {
      userImages.set(chatId, []);
    }

    // Add image to user's collection
    userImages.get(chatId).push(imageBuffer);

    const imageCount = userImages.get(chatId).length;
    await bot.sendMessage(
      chatId,
      `✅ عکس دریافت شد! (مجموع: ${imageCount} عکس)\n\nبرای تبدیل به PDF دستور /convert را بزنید.`
    );
  } catch (error) {
    console.error('Error handling photo:', error);
    await bot.sendMessage(chatId, '❌ خطا در دریافت عکس. لطفاً دوباره تلاش کنید.');
  }
}

// Handle /convert command
async function handleConvert(chatId) {
  try {
    const images = userImages.get(chatId);

    if (!images || images.length === 0) {
      await bot.sendMessage(
        chatId,
        '❌ هیچ عکسی یافت نشد!\n\nلطفاً ابتدا عکس‌های خود را ارسال کنید.'
      );
      return;
    }

    await bot.sendMessage(chatId, `📄 در حال ساخت PDF از ${images.length} عکس...`);

    // Create PDF
    const pdfBuffer = await createPDF(images);

    // Send PDF
    await bot.sendDocument(chatId, pdfBuffer, {
      filename: `images_${Date.now()}.pdf`,
      caption: '✅ فایل PDF شما آماده است!'
    });

    // Clear user images
    userImages.delete(chatId);

    await bot.sendMessage(
      chatId,
      '🎉 عکس‌های شما با موفقیت به PDF تبدیل شدند!\n\nبرای تبدیل عکس‌های جدید، دوباره عکس ارسال کنید.'
    );
  } catch (error) {
    console.error('Error converting to PDF:', error);
    await bot.sendMessage(
      chatId,
      '❌ خطا در ساخت PDF. لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.'
    );
  }
}

// Handle /clear command
async function handleClear(chatId) {
  const imageCount = userImages.has(chatId) ? userImages.get(chatId).length : 0;
  userImages.delete(chatId);
  await bot.sendMessage(
    chatId,
    `🗑️ ${imageCount} عکس پاک شد.\n\nحالا می‌توانید عکس‌های جدید ارسال کنید.`
  );
}

// Process incoming update
async function processUpdate(update) {
  try {
    if (update.message) {
      const chatId = update.message.chat.id;
      const text = update.message.text;

      if (text === '/start') {
        await handleStart(chatId);
      } else if (text === '/convert') {
        await handleConvert(chatId);
      } else if (text === '/clear') {
        await handleClear(chatId);
      } else if (update.message.photo) {
        await handlePhoto(chatId, update.message.photo);
      } else if (text) {
        await bot.sendMessage(
          chatId,
          '❓ دستور نامعتبر.\n\nلطفاً عکس ارسال کنید یا از دستورات زیر استفاده کنید:\n/start - شروع\n/convert - تبدیل به PDF\n/clear - پاک کردن عکس‌ها'
        );
      }
    }
  } catch (error) {
    console.error('Error processing update:', error);
  }
}

// Serverless function handler for Vercel
module.exports = async (req, res) => {
  // Only accept POST requests
  if (req.method !== 'POST') {
    return res.status(200).json({ message: 'Telegram bot webhook endpoint' });
  }

  try {
    const update = req.body;

    // Process update asynchronously
    processUpdate(update).catch(console.error);

    // Respond immediately to Telegram
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(200).json({ ok: true });
  }
};

// For local testing
if (require.main === module) {
  const PORT = process.env.PORT || 3000;

  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/webhook') {
      let body = '';
      req.on('data', chunk => body += chunk.toString());
      req.on('end', async () => {
        try {
          const update = JSON.parse(body);
          await processUpdate(update);
          res.writeHead(200);
          res.end(JSON.stringify({ ok: true }));
        } catch (error) {
          console.error('Error:', error);
          res.writeHead(500);
          res.end();
        }
      });
    } else {
      res.writeHead(200);
      res.end('Telegram Bot Running');
    }
  });

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
