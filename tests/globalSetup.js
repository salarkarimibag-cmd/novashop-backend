import { MongoBinary } from "mongodb-memory-server-core";

// Vitest این تابع را یک بار، قبل از ساختن پروسه‌های تست اجرا می‌کند.
//
// اگر باینری MongoDB هنوز دانلود نشده باشد (ماشین تازه یا CI بدون کش)،
// همه‌ی فایل‌های تست همزمان سراغ دانلودش می‌روند و قفل کتابخانه جلوی
// این رقابت را کامل نمی‌گیرد: گاهی یکی از فایل‌ها با
// UnableToUnlockLockfileError شکست می‌خورد. وقتی فایل از قبل آماده
// باشد، هیچ پروسه‌ای دانلود یا قفل نمی‌کند.
export default async function setup() {
  await MongoBinary.getPath();
}
