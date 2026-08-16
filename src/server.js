// باید اولین import باشد تا متغیرهای .env قبل از بارگذاری بقیه ماژول‌ها آماده شوند
import "dotenv/config";

// بلافاصله بعد از .env و قبل از app.js: اگر تنظیمات ناقص باشد همین‌جا
// متوقف می‌شویم، نه بعد از بالا آمدن سرور
import "./config/env.js";

import mongoose from "mongoose";

import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 5000;

// حداکثر زمانی که به درخواست‌های در جریان فرصت می‌دهیم تمام شوند
const SHUTDOWN_TIMEOUT_MS = 10_000;

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    registerShutdownHandlers(server);
  } catch (error) {
    console.error("Server startup error:", error.message);

    process.exit(1);
  }
};

// خاموش کردن تمیز: اول از پذیرش درخواست جدید دست می‌کشیم، به
// درخواست‌های در جریان فرصت اتمام می‌دهیم، بعد اتصال دیتابیس را
// می‌بندیم. بدون این، یک deploy یا restart می‌تواند وسط ثبت یک سفارش
// اتصال را قطع کند.
const shutdown = async (server, reason, exitCode) => {
  console.log(`\n${reason} — در حال خاموش کردن سرور...`);

  // اگر تا SHUTDOWN_TIMEOUT_MS تمام نشد، به زور خارج شو تا پروسه
  // برای همیشه معلق نماند. unref یعنی خود این تایمر جلوی خروج
  // طبیعی پروسه را نگیرد.
  const forceExit = setTimeout(() => {
    console.error("خاموش شدن تمیز طول کشید؛ خروج اجباری.");

    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  forceExit.unref();

  try {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

    await mongoose.connection.close();

    console.log("سرور تمیز بسته شد.");
  } catch (error) {
    console.error("خطا هنگام خاموش کردن:", error.message);

    exitCode = 1;
  }

  process.exit(exitCode);
};

const registerShutdownHandlers = (server) => {
  // SIGTERM را ابزارهای دیپلوی (Docker، PM2، لیارا) می‌فرستند،
  // SIGINT را Ctrl+C در ترمینال
  process.on("SIGTERM", () => shutdown(server, "SIGTERM", 0));
  process.on("SIGINT", () => shutdown(server, "SIGINT", 0));

  // Promise رد شده‌ای که هیچ catch ای نداشته. بدون این هندلر، Node
  // پروسه را بدون توضیح مفید می‌کشد.
  process.on("unhandledRejection", (reason) => {
    console.error("UNHANDLED REJECTION:", reason);

    shutdown(server, "unhandledRejection", 1);
  });

  // خطای همگام که هیچ‌جا گرفته نشده. برخلاف بقیه حالت‌ها اینجا
  // وضعیت برنامه دیگر قابل اعتماد نیست، پس تلاش برای ادامه دادن
  // یا خاموش شدن تدریجی می‌تواند داده خراب بنویسد — مستقیم خارج
  // می‌شویم و مدیریت restart با process manager است.
  process.on("uncaughtException", (error) => {
    console.error("UNCAUGHT EXCEPTION:", error);

    process.exit(1);
  });
};

startServer();
