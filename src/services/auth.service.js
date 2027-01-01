import { randomUUID } from "node:crypto";

import bcrypt from "bcrypt";

import jwtService from "./jwt.service.js";
import userRepository from "../repositories/user.repository.js";
import AppError from "../utils/AppError.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";
import { toPositiveInt } from "../utils/query.js";
import { generateTemporaryPassword } from "../utils/temporaryPassword.js";

const SALT_ROUNDS = 10;

// هش یک مقدار تصادفی که هیچ‌کس رمزش را نمی‌داند. ورود با شماره‌ی ناشناس
// با این مقایسه می‌شود تا به اندازه‌ی «رمز اشتباه» طول بکشد. اینجا ساخته
// می‌شود، نه به شکل یک رشته‌ی ثابت، تا هزینه‌اش همیشه با SALT_ROUNDS یکی باشد.
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), SALT_ROUNDS);

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 60;

const phoneTakenError = () => new AppError("این شماره قبلاً ثبت شده است", 409);

// بین findByPhone و ذخیره فاصله هست و درخواست دیگری می‌تواند همان شماره
// را در این فاصله بگیرد. آن وقت ایندکس یکتای phone خطای 11000 می‌دهد و
// اینجا همان پیام بررسی اولیه جایش را می‌گیرد. phone تنها فیلد یکتای User
// است؛ بقیه‌ی خطاها دست‌نخورده رد می‌شوند.
const rethrowTakenPhone = (error) => {
  throw isDuplicateKeyError(error) ? phoneTakenError() : error;
};

// شکل یکسان پاسخ ثبت‌نام، ورود و تغییر رمز، تا فرانت‌اند با یک ساختار کار کند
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
    throw phoneTakenError();
  }

  const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

  // فقط فیلدهای مجاز به مدل داده می‌شوند تا کاربر نتواند
  // فیلدهایی مثل role را از طریق body تعیین کند (Mass Assignment)
  const user = await userRepository
    .create({
      name: data.name,
      phone: data.phone,
      password: hashedPassword,
    })
    .catch(rethrowTakenPhone);

  return buildAuthResult(user);
};

const login = async (phone, password) => {
  const user = await userRepository.findByPhone(phone);

  // پیام «کاربر پیدا نشد» و «رمز اشتباه» عمداً یکسان است تا مهاجم
  // نتواند بفهمد کدام شماره‌ها در سایت ثبت‌نام کرده‌اند. زمان پاسخ هم باید
  // یکسان باشد، پس bcrypt.compare حتی وقتی کاربری پیدا نشده اجرا می‌شود
  const isMatch = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);

  if (!user || !isMatch) {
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
const getAuthenticatedUser = async ({ id, tokenVersion }) => {
  const user = await userRepository.findById(id);

  // توکن معتبر است ولی کاربرش دیگر وجود ندارد (حذف شده)
  if (!user) {
    throw new AppError("توکن نامعتبر یا منقضی شده است", 401);
  }

  // رمز بعد از صدور این توکن عوض شده است. توکن‌هایی که پیش از اضافه شدن
  // tokenVersion صادر شده‌اند این فیلد را ندارند و نسخه‌ی صفر حساب می‌شوند
  if ((tokenVersion ?? 0) !== user.tokenVersion) {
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
    throw phoneTakenError();
  }

  return await userRepository
    .updateById(userId, {
      name: data.name,
      phone: data.phone,
    })
    .catch(rethrowTakenPhone);
};

// رمز فعلی لازم است تا کسی که فقط توکن یا گوشیِ بازِ کاربر را دارد نتواند
// حساب را تصاحب کند.
const changePassword = async (userId, { currentPassword, newPassword }) => {
  const currentHash = await userRepository.findPasswordHash(userId);

  // کاربر بعد از authMiddleware حذف شده است
  if (!currentHash) {
    throw new AppError("توکن نامعتبر یا منقضی شده است", 401);
  }

  // ۴۰۰، نه ۴۰۱: توکن معتبر است و فقط ورودی فرم اشتباه است. فرانت‌اند با
  // ۴۰۱ نشست را پاک می‌کند و کاربر با یک اشتباه تایپی بیرون می‌افتاد.
  if (!(await bcrypt.compare(currentPassword, currentHash))) {
    throw new AppError("رمز عبور فعلی اشتباه است", 400);
  }

  const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

  const user = await userRepository.changePassword(
    userId,
    currentHash,
    hashedPassword,
  );

  if (!user) {
    throw new AppError("رمز عبور هم‌زمان تغییر کرده است. دوباره وارد شوید", 409);
  }

  // توکن همین دستگاه هم باطل شده، پس توکن تازه برمی‌گردد
  return buildAuthResult(user);
};

// فقط ادمین (روت پشت adminMiddleware است)، برای مدیریت کاربران
const getUsers = async (query = {}) => {
  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT);

  const { items, total } = await userRepository.findAllWithCount({
    skip: (page - 1) * limit,
    limit,
  });

  return {
    users: items,
    total,
    page,
    pages: Math.ceil(total / limit),
  };
};

// هر دو تابع زیر عمداً adminId را می‌گیرند، نه فقط userId: یک ادمین
// که خودش را غیرفعال یا از نقش ادمین خارج کند، ممکن است بلافاصله
// دسترسی پنل را از دست بدهد و دیگر هیچ ادمینی نتواند برش گرداند —
// همان کلاس ریسکی که removeProduct یا هر عملیات مخرب دیگر ندارد، چون
// آنجا کاربر اجراکننده هیچ‌وقت خودِ سوژه‌ی عملیات نیست.
const updateUserStatus = async (adminId, userId, isActive) => {
  if (adminId.toString() === userId.toString()) {
    throw new AppError("نمی‌توانید حساب خودتان را غیرفعال کنید", 400);
  }

  const user = await userRepository.updateById(userId, { isActive });

  if (!user) {
    throw new AppError("کاربر پیدا نشد", 404);
  }

  return user;
};

const updateUserRole = async (adminId, userId, role) => {
  if (adminId.toString() === userId.toString()) {
    throw new AppError("نمی‌توانید نقش خودتان را تغییر دهید", 400);
  }

  const user = await userRepository.updateById(userId, { role });

  if (!user) {
    throw new AppError("کاربر پیدا نشد", 404);
  }

  return user;
};

// برای کاربری که رمزش را فراموش کرده. رمز را سرور می‌سازد، نه ادمین، تا
// رمز ساده یا تکراری انتخاب نشود. متن رمز فقط در همین پاسخ برمی‌گردد و در
// دیتابیس فقط هش آن می‌ماند. ادمین برای حساب خودش از این راه استفاده
// نمی‌کند: توکن دزدیده‌شده‌ی او نباید بدون رمز فعلی، رمز را عوض کند.
const setTemporaryPassword = async (adminId, userId) => {
  if (adminId.toString() === userId.toString()) {
    throw new AppError("نمی‌توانید برای حساب خودتان رمز موقت بسازید", 400);
  }

  const temporaryPassword = generateTemporaryPassword();
  const hashedPassword = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

  const user = await userRepository.replacePassword(userId, hashedPassword);

  if (!user) {
    throw new AppError("کاربر پیدا نشد", 404);
  }

  return { user, temporaryPassword };
};

export default {
  register,
  login,
  getAuthenticatedUser,
  getProfile,
  updateProfile,
  changePassword,
  getUsers,
  updateUserStatus,
  updateUserRole,
  setTemporaryPassword,
};
