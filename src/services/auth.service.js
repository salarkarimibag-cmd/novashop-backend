import bcrypt from "bcrypt";

import jwtService from "./jwt.service.js";
import userRepository from "../repositories/user.repository.js";
import AppError from "../utils/AppError.js";

const SALT_ROUNDS = 10;

// شکل یکسان پاسخ ثبت‌نام و ورود، تا فرانت‌اند با یک ساختار کار کند
const buildAuthResult = (user) => ({
  token: jwtService.generateAccessToken(user),
  user: {
    id: user._id,
    name: user.name,
    phone: user.phone,
    role: user.role,
  },
});

const register = async (data) => {
  const existingUser = await userRepository.findByPhone(data.phone);

  if (existingUser) {
    throw new AppError("این شماره قبلاً ثبت شده است", 409);
  }

  const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

  // فقط فیلدهای مجاز به مدل داده می‌شوند تا کاربر نتواند
  // فیلدهایی مثل role را از طریق body تعیین کند (Mass Assignment)
  const user = await userRepository.create({
    name: data.name,
    phone: data.phone,
    password: hashedPassword,
  });

  return buildAuthResult(user);
};

const login = async (phone, password) => {
  const user = await userRepository.findByPhone(phone);

  // پیام «کاربر پیدا نشد» و «رمز اشتباه» عمداً یکسان است تا مهاجم
  // نتواند بفهمد کدام شماره‌ها در سایت ثبت‌نام کرده‌اند
  if (!user) {
    throw new AppError("شماره موبایل یا رمز عبور اشتباه است", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    throw new AppError("شماره موبایل یا رمز عبور اشتباه است", 401);
  }

  // بررسی غیرفعال بودن عمداً بعد از تأیید رمز است: اگر قبل از آن باشد،
  // مهاجم بدون دانستن رمز می‌فهمد این شماره در سایت حساب دارد
  if (!user.isActive) {
    throw new AppError("حساب کاربری شما غیرفعال شده است", 403);
  }

  return buildAuthResult(user);
};

// اعتبارسنجی کاربرِ پشت توکن، در هر درخواست.
//
// توکن ۷ روز اعتبار دارد و محتوایش در لحظه صدور ثابت می‌شود. اگر فقط
// موقع ورود isActive را چک کنیم، کاربری که همین حالا غیرفعال شده تا
// یک هفته با توکن قدیمی‌اش دسترسی کامل دارد — یعنی «غیرفعال کردن
// کاربر» عملاً کار نمی‌کند. پس وضعیت باید از دیتابیس خوانده شود.
const getAuthenticatedUser = async (userId) => {
  const user = await userRepository.findById(userId);

  // توکن معتبر است ولی کاربرش دیگر وجود ندارد (حذف شده)
  if (!user) {
    throw new AppError("توکن نامعتبر یا منقضی شده است", 401);
  }

  if (!user.isActive) {
    throw new AppError("حساب کاربری شما غیرفعال شده است", 403);
  }

  return user;
};

// دیگر خودش کاربر را نمی‌خواند: authMiddleware همین چند خط بالاتر در
// درخواست، کاربر را یک‌بار خوانده و اعتبارسنجی کرده (وجود دارد،
// isActive است) و به req.authenticatedUser داده. خواندنش برای دومین
// بار در همان درخواست فقط یک رفت‌وبرگشت اضافه به دیتابیس بود.
const getProfile = async (user) => user;

const updateProfile = async (userId, data) => {
  const existingUser = await userRepository.findByPhone(data.phone);

  // اگر شماره متعلق به کاربر دیگری باشد نمی‌شود آن را گرفت؛ اگر متعلق
  // به خودِ همین کاربر باشد (یعنی شماره‌اش را عوض نکرده) مشکلی نیست
  if (existingUser && existingUser._id.toString() !== userId.toString()) {
    throw new AppError("این شماره قبلاً ثبت شده است", 409);
  }

  return await userRepository.updateById(userId, {
    name: data.name,
    phone: data.phone,
  });
};

export default {
  register,
  login,
  getAuthenticatedUser,
  getProfile,
  updateProfile,
};
