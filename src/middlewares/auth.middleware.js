import jwtService from "../services/jwt.service.js";
import authService from "../services/auth.service.js";
import AppError from "../utils/AppError.js";

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("توکن ارسال نشده یا نامعتبر است", 401));
  }

  const token = authHeader.split(" ")[1];

  let payload;

  // این try فقط دور verify است. اگر کل بدنه را در بر می‌گرفت، خطای
  // دیتابیس هم به عنوان «توکن نامعتبر» گزارش می‌شد و دیباگ کردنش
  // تقریباً غیرممکن بود.
  try {
    payload = jwtService.verifyAccessToken(token);
  } catch {
    return next(new AppError("توکن نامعتبر یا منقضی شده است", 401));
  }

  try {
    // وضعیت کاربر از دیتابیس خوانده می‌شود، نه از محتوای توکن:
    // توکن یک عکس ثابت از لحظه ورود است و غیرفعال شدن یا تغییر نقش
    // کاربر را نشان نمی‌دهد.
    const user = await authService.getAuthenticatedUser(payload.id);

    // شکل req.user عمداً همان قبلی است ({ id, role })، فقط مقادیرش
    // به‌جای توکن از دیتابیس می‌آید. پس req.user.id همچنان معتبر است.
    req.user = {
      id: user._id.toString(),
      role: user.role,
    };

    // سند کاملِ کاربر هم همین‌جا نگه داشته می‌شود (کنار req.user، نه
    // به‌جایش) تا هندلرهایی مثل GET /api/auth/profile که به بیش از
    // id/role نیاز دارند، کاربر را برای دومین بار در همان درخواست از
    // دیتابیس نخوانند — همین چند خط بالاتر یک‌بار خوانده و اعتبارسنجی
    // شده (وجود دارد، isActive است).
    req.authenticatedUser = user;

    next();
  } catch (error) {
    next(error);
  }
};

export default authMiddleware;
