// راه‌انداز Vitest برای npm test و npm run test:watch.
//
// ویندوز c:\ و C:\ را یک مسیر می‌داند، ولی Node ماژول‌ها را با متن
// آدرسشان کش می‌کند و این دو را دو ماژول جدا می‌بیند. Vitest مسیر
// فایل‌های تست را با حرف بزرگ می‌سازد؛ اگر خودش از c:\ اجرا شده باشد
// (مثلاً ترمینال VS Code)، دو نسخه از آن بارگذاری می‌شود و نسخه‌ای که
// تست‌ها import می‌کنند runner ندارد:
// "Vitest failed to find the runner".
//
// این فایل Vitest را همیشه با حرف درایو بزرگ بارگذاری می‌کند. روی
// لینوکس و مک آدرس حرف درایو ندارد، پس replace چیزی را عوض نمی‌کند.
//
// عمداً در src/scripts نیست و dotenv را import نمی‌کند: تست‌ها نباید
// MONGODB_URI واقعی را از .env ببینند.
const vitestUrl = new URL("../node_modules/vitest/vitest.mjs", import.meta.url);

const normalizedUrl = vitestUrl.href.replace(
  /^(file:\/\/\/)([a-z]:)/,
  (_, scheme, drive) => scheme + drive.toUpperCase(),
);

await import(normalizedUrl);
