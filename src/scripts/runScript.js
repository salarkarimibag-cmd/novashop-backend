import mongoose from "mongoose";

import connectDB from "../config/db.js";

// هر دو اسکریپت تعمیرِ src/scripts (و هر اسکریپت یک‌باره‌ی بعدی) این
// اسکلت را عیناً تکرار می‌کردند: اتصال به دیتابیس، چاپ بنر --dry-run،
// لاگ خطا و process.exitCode = 1 روی شکست، و قطع اتصال در هر حالت
// (چه موفق چه ناموفق). اینجا فقط یک‌بار نوشته شده.
//
// هر اسکریپت همچنان باید خودش import "dotenv/config" را به‌عنوان
// اولین import داشته باشد — این تابع آن را تکرار نمی‌کند، چون فقط
// باید یک‌بار و پیش از هر import دیگری در همان فایل اجرا شود.
export const isDryRun = process.argv.slice(2).includes("--dry-run");

// errorLabel جلوی پیام خطا چاپ می‌شود تا معلوم باشد کدام اسکریپت
// شکست خورده. fn بدنه‌ی واقعی اسکریپت است؛ می‌تواند از isDryRun
// بالا برای رد شدن از نوشتن در دیتابیس استفاده کند.
export const runScript = async (errorLabel, fn) => {
  try {
    await connectDB();

    if (isDryRun) {
      console.log("حالت --dry-run: هیچ تغییری در دیتابیس اعمال نمی‌شود.\n");
    }

    await fn();
  } catch (error) {
    console.error(errorLabel, error.message);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};
