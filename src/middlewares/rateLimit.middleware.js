import { rateLimit } from "express-rate-limit";

import AppError from "../utils/AppError.js";

const WINDOW_MS = 15 * 60 * 1000; // ۱۵ دقیقه

// خطا از مسیر همیشگی رد می‌شود تا شکل پاسخ با بقیه API یکسان بماند
const rejectWith = (message) => (req, res, next) => {
  next(new AppError(message, 429));
};

// محدودیت عمومی روی کل API
export const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rejectWith("تعداد درخواست‌های شما بیش از حد مجاز است."),
});

// محدودیت سخت‌گیرانه روی ورود، ثبت‌نام و تغییر رمز تا حمله Brute Force ممکن نباشد
export const authLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: rejectWith("تلاش‌های ناموفق زیاد بود. کمی بعد دوباره امتحان کنید."),
});
