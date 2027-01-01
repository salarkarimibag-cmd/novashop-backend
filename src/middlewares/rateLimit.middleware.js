import { rateLimit } from "express-rate-limit";

import rateLimitRepository from "../repositories/rateLimit.repository.js";
import AppError from "../utils/AppError.js";

const WINDOW_MS = 15 * 60 * 1000; // ۱۵ دقیقه

// خطا از مسیر همیشگی رد می‌شود تا شکل پاسخ با بقیه API یکسان بماند
const rejectWith = (message) => (req, res, next) => {
  next(new AppError(message, 429));
};

// محدودیت عمومی روی کل API. شمارنده‌اش در حافظه‌ی همین پروسه است: نوشتن
// در دیتابیس به ازای هر درخواست، گران‌تر از چیزی است که جلویش را می‌گیرد.
export const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rejectWith("تعداد درخواست‌های شما بیش از حد مجاز است."),
});

// شمارنده‌ی مشترک بین همه‌ی نسخه‌های برنامه. روی Vercel چند نسخه هم‌زمان
// اجرا می‌شوند و با شمارنده‌ی حافظه‌ای، هر کدام سقف جداگانه‌ای می‌داد.
const sharedStore = {
  localKeys: false,

  increment: async (key) => {
    const { hits, expiresAt } = await rateLimitRepository.increment(
      key,
      WINDOW_MS,
    );

    return { totalHits: hits, resetTime: expiresAt };
  },

  decrement: (key) => rateLimitRepository.decrement(key),

  resetKey: (key) => rateLimitRepository.remove(key),
};

const authAttemptLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: sharedStore,
  handler: rejectWith("تلاش‌های ناموفق زیاد بود. کمی بعد دوباره امتحان کنید."),
});

// هر تلاش از همان اول شمرده می‌شود تا حدس‌های هم‌زمان از سقف رد نشوند؛
// تلاش موفق اینجا پس داده می‌شود. skipSuccessfulRequests خود کتابخانه همین
// کار را بعد از ارسال پاسخ می‌کند، ولی Vercel ممکن است پروسه را بعد از
// پاسخ متوقف کند و آن وقت ورودهای موفق هم کاربر را قفل می‌کردند.
const refundSuccessfulAttempt = (req, res, next) => {
  const sendJson = res.json.bind(res);

  res.json = (body) => {
    if (res.statusCode >= 400) return sendJson(body);

    sharedStore
      .decrement(req.rateLimit.key)
      // ورود انجام شده؛ خطای شمارنده نباید آن را به خطا تبدیل کند
      .catch((error) => console.error("Rate limit refund failed:", error))
      .then(() => sendJson(body))
      .catch(next);

    return res;
  };

  next();
};

// محدودیت سخت‌گیرانه روی ورود، ثبت‌نام و تغییر رمز تا حمله Brute Force ممکن نباشد
export const authLimiter = [authAttemptLimiter, refundSuccessfulAttempt];
