import mongoose from "mongoose";

// اتصال یک‌بار ساخته می‌شود و Promise آن نگه داشته می‌شود.
//
// روی سرور معمولی (npm start) این تابع فقط یک‌بار، موقع بوت در server.js
// صدا زده می‌شود. ولی روی Vercel هر درخواست از یک تابع serverless رد
// می‌شود و ممکن است server.js اصلاً اجرا نشود؛ برای همین middleware
// ابتدای app.js هم آن را صدا می‌زند. نگه داشتن Promise باعث می‌شود
// درخواست‌های هم‌زمان همه منتظر همان یک اتصال بمانند، نه اینکه هر کدام
// اتصال جدیدی باز کنند.
let connection = null;

const connectDB = () => {
  if (!connection) {
    connection = mongoose
      // پیش‌فرض Mongoose ۳۰ ثانیه منتظر سرور می‌ماند؛ اگر دیتابیس در
      // دسترس نباشد، کاربر نباید نیم دقیقه به صفحه‌ی خالی نگاه کند
      .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 })
      .then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host}`);

        return conn;
      })
      .catch((error) => {
        // اتصال ناموفق نباید cache بماند؛ درخواست بعدی دوباره تلاش می‌کند
        connection = null;

        console.error("MongoDB connection failed:", error.message);

        // به‌جای process.exit خطا را پرتاب می‌کنیم: server.js و اسکریپت‌ها
        // خودشان آن را می‌گیرند و خارج می‌شوند، ولی روی serverless کشتن
        // پروسه یعنی خطای مبهم برای همه‌ی درخواست‌ها.
        throw error;
      });
  }

  return connection;
};

export default connectDB;
