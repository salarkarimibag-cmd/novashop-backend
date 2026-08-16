import mongoose from "mongoose";
import * as yup from "yup";

import AppError from "../utils/AppError.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";

// هر درخواستی که به هیچ Route ای نخورده باشد به اینجا می‌رسد
export const notFoundHandler = (req, res, next) => {
  next(new AppError(`مسیر ${req.originalUrl} پیدا نشد`, 404));
};

// تنها جایی که خطا به پاسخ HTTP تبدیل می‌شود
export const errorHandler = (err, req, res, next) => {
  let error = err;

  // خطای اعتبارسنجی Yup
  if (err instanceof yup.ValidationError) {
    error = new AppError("اطلاعات ارسالی معتبر نیست", 400);
    error.details = err.errors;
  }

  // شناسه‌ای که فرمت ObjectId ندارد
  else if (err instanceof mongoose.Error.CastError) {
    error = new AppError("شناسه ارسال‌شده معتبر نیست", 400);
  }

  // خطای اعتبارسنجی خود Mongoose (required، enum، min و ...)
  else if (err instanceof mongoose.Error.ValidationError) {
    error = new AppError("اطلاعات ارسالی معتبر نیست", 400);
    error.details = Object.values(err.errors).map((item) => item.message);
  }

  // مقدار تکراری روی فیلد unique
  else if (isDuplicateKeyError(err)) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? "مقدار";
    error = new AppError(`${field} تکراری است`, 409);
  }

  // بدنه درخواست JSON معتبر نبوده (خطای express.json)
  else if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    error = new AppError("ساختار JSON ارسالی معتبر نیست", 400);
  }

  // هر خطای پیش‌بینی‌نشده‌ای: پیام واقعی را به کلاینت نمی‌دهیم
  else if (!(err instanceof AppError)) {
    console.error("UNEXPECTED ERROR:", err);
    error = new AppError("خطای داخلی سرور", 500);
  }

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.details && { details: error.details }),
  });
};
