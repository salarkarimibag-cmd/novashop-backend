import AppError from "../utils/AppError.js";

// باید همیشه بعد از authMiddleware بیاید: به req.user نیاز دارد که
// authMiddleware از دیتابیس ساخته، نه از توکن — همان دلیلی که آنجا
// هست هم اینجا صدق می‌کند: نقش کاربر هم مثل isActive می‌تواند بین
// صدور توکن و همین درخواست عوض شده باشد (مثلاً یک ادمین دیگر او را
// از ادمین بودن خارج کرده)، و توکن قدیمی این تغییر را نشان نمی‌دهد.
const adminMiddleware = (req, res, next) => {
  if (req.user.role !== "admin") {
    return next(new AppError("شما اجازه دسترسی به این بخش را ندارید", 403));
  }

  next();
};

export default adminMiddleware;
