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
