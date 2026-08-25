// بررسی متغیرهای محیطی در زمان بوت (Fail Fast).
//
// بدون این بررسی، نبودِ JWT_SECRET باعث می‌شود سرور سالم بالا بیاید و
// تازه سر اولین ثبت‌نام یا ورود، jwt.sign بترکد — که errorHandler آن را
// به یک «خطای داخلی سرور» عمومی تبدیل می‌کند و پیام واقعی گم می‌شود.
// خطای تنظیمات باید همان لحظه بوت و با پیام واضح خودش را نشان بدهد.
//
// این فایل فقط از server.js استفاده می‌شود، نه از اسکریپت‌های src/scripts؛
// آن‌ها فقط به MONGODB_URI نیاز دارند و نباید به خاطر نبود JWT_SECRET
// اجرا نشوند.

import jwt from "jsonwebtoken";

// متغیرهایی که برنامه بدون آن‌ها اصلاً نمی‌تواند کار کند.
// PORT و JWT_EXPIRES_IN اینجا نیستند چون مقدار پیش‌فرض دارند.
const REQUIRED_VARS = ["MONGODB_URI", "JWT_SECRET"];

// کلید کوتاه با حمله brute force قابل حدس زدن است
const MIN_SECRET_LENGTH = 32;

const missing = REQUIRED_VARS.filter((name) => !process.env[name]);

if (missing.length > 0) {
  console.error(
    `متغیرهای محیطی الزامی تنظیم نشده‌اند: ${missing.join("، ")}`,
  );
  console.error("فایل .env را بر اساس .env.example کامل کن.");

  process.exit(1);
}

if (process.env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
  console.warn(
    `هشدار: JWT_SECRET فقط ${process.env.JWT_SECRET.length} کاراکتر است؛ حداقل ${MIN_SECRET_LENGTH} کاراکتر توصیه می‌شود.`,
  );
}

// jwt.sign فرمت JWT_EXPIRES_IN را فقط همان لحظه‌ی امضا بررسی می‌کند؛
// بدون این تست، یک مقدار غلط (مثلاً "7 روز" به‌جای "7d") تا اولین
// ثبت‌نام/ورود واقعی خودش را نشان نمی‌دهد و errorHandler آن را به یک
// «خطای داخلی سرور» عمومی تبدیل می‌کند. همان jwt.sign واقعی اینجا صدا
// زده می‌شود تا این بررسی هیچ‌وقت از رفتار واقعی jwtService عقب نیفتد.
try {
  jwt.sign({ probe: true }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
} catch (error) {
  console.error(`JWT_EXPIRES_IN مقدار نامعتبر دارد: ${error.message}`);
  console.error('مقداری مثل "7d"، "1h" یا یک عدد (ثانیه) بگذار.');

  process.exit(1);
}

// خالی‌بودن CORS_ORIGIN یعنی app.js همه‌ی دامنه‌ها را مجاز می‌کند — برای
// توسعه‌ی محلی درست است، ولی اگر در production فراموش شود، بدون این
// هشدار هیچ نشانه‌ای از این تنظیم اشتباه دیده نمی‌شود.
if (!process.env.CORS_ORIGIN) {
  console.warn(
    "هشدار: CORS_ORIGIN تنظیم نشده؛ فعلاً همه‌ی دامنه‌ها اجازه‌ی دسترسی به API را دارند. قبل از deploy در production حتماً مقداردهی شود.",
  );
}
