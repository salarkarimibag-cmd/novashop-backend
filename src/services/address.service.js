import addressRepository from "../repositories/address.repository.js";
import AppError from "../utils/AppError.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";

// ایندکس یکتای شرطی روی { user, isDefault: true } جلوی دو آدرس
// پیش‌فرض همزمان را می‌گیرد. رسیدن این خطا یعنی درخواست دیگری در
// همان لحظه زودتر پیش‌فرض شده — نه اینکه ورودی کاربر ایراد داشته.
// نامش (نه فقط isDuplicateKeyError خام) همین معنای مخصوصِ آدرس را در
// محل فراخوانی‌هایش مستند می‌کند.
const isDuplicateDefault = (error) => isDuplicateKeyError(error);

// ارتقا به پیش‌فرض دو نوشتن جدا لازم دارد (پایین آوردن بقیه، بالا بردن
// این یکی) و ایندکس یکتا اجازه نمی‌دهد لحظه‌ای دو پیش‌فرض وجود داشته
// باشد. اگر بین این دو نوشتن، درخواست همزمان دیگری پیش‌فرض شود، نوشتن
// ما رد می‌شود و باید از اول تلاش کنیم. چند تلاش، چون یک بار برای
// رقابت‌های چندطرفه کافی نیست.
const PROMOTION_ATTEMPTS = 3;

const getAll = async (userId) => {
  return await addressRepository.findByUser(userId);
};

const getById = async (id, userId) => {
  const address = await addressRepository.findByIdAndUser(id, userId);

  if (!address) {
    throw new AppError("آدرس مورد نظر یافت نشد.", 404);
  }

  return address;
};

const create = async (userId, data) => {
  const addressCount = await addressRepository.countByUser(userId);

  let isDefault = data.isDefault ?? false;

  // اولین آدرس کاربر همیشه پیش‌فرض می‌شود
  if (addressCount === 0) {
    isDefault = true;
  }

  // اگر کاربر آدرس جدید را پیش‌فرض انتخاب کرده باشد
  if (isDefault) {
    await addressRepository.clearDefault(userId);
  }

  try {
    return await addressRepository.create({
      ...data,
      user: userId,
      isDefault,
    });
  } catch (error) {
    // بین clearDefault و insert ما، درخواست همزمان دیگری پیش‌فرض شد.
    // آدرس باید ساخته شود — فقط بدون پیش‌فرض بودن. اینجا خطا دادن به
    // کاربر بی‌معنی است، چون ورودی‌اش هیچ ایرادی نداشت.
    if (isDuplicateDefault(error) && isDefault) {
      return await addressRepository.create({
        ...data,
        user: userId,
        isDefault: false,
      });
    }

    throw error;
  }
};

// یک آدرسِ غیرپیش‌فرض را پیش‌فرض می‌کند.
const promoteToDefault = async (id, userId, data) => {
  for (let attempt = 1; attempt <= PROMOTION_ATTEMPTS; attempt++) {
    await addressRepository.clearDefault(userId);

    try {
      const updated = await addressRepository.update(id, {
        ...data,
        isDefault: true,
      });

      // addressRepository.update با findByIdAndUpdate کار می‌کند و روی
      // user فیلتر نمی‌کند (مالکیت را چند خط بالاتر در update() همین
      // فایل، با findByIdAndUser، بررسی کرده‌ایم). پس null فقط یک
      // معنی دارد: بین آن بررسی و همین نوشتن، آدرس توسط یک درخواست
      // همزمان حذف شده. بدون این چک، null بی‌سروصدا تا کنترلر بالا
      // می‌رفت و پاسخ 200 با data: null می‌داد به‌جای 404.
      if (!updated) {
        throw new AppError("آدرس مورد نظر یافت نشد.", 404);
      }

      return updated;
    } catch (error) {
      // هر خطای دیگری واقعاً خطاست و نباید بلعیده شود
      if (!isDuplicateDefault(error)) {
        throw error;
      }
    }
  }

  // خطای عمومی 11000 پیام «user تکراری است» می‌داد که برای کاربر
  // بی‌معنی است؛ اینجا پیام قابل فهم می‌دهیم
  throw new AppError(
    "تغییر آدرس پیش‌فرض همزمان با درخواست دیگری انجام شد. دوباره تلاش کنید.",
    409,
  );
};

const update = async (id, userId, data) => {
  const address = await addressRepository.findByIdAndUser(id, userId);

  if (!address) {
    throw new AppError("آدرس مورد نظر یافت نشد.", 404);
  }

  // پیش‌فرض بودن با ویرایش از بین نمی‌رود. تنها راه عوض شدنِ آدرس
  // پیش‌فرض، پیش‌فرض کردن یک آدرس دیگر است؛ وگرنه کاربر می‌تواند
  // با یک ویرایش ساده به حالتی برسد که هیچ آدرس پیش‌فرضی ندارد.
  const isDefault = data.isDefault === true || address.isDefault;

  // اگر از قبل پیش‌فرض است، ارتقا لازم نیست: خودش تنها دارنده ایندکس
  // است و clearDefault فقط دو نوشتن بی‌فایده اضافه می‌کرد.
  if (!isDefault || address.isDefault) {
    return await addressRepository.update(id, { ...data, isDefault });
  }

  return await promoteToDefault(id, userId, data);
};

const remove = async (id, userId) => {
  const address = await addressRepository.findByIdAndUser(id, userId);

  if (!address) {
    throw new AppError("آدرس مورد نظر یافت نشد.", 404);
  }

  await addressRepository.remove(id);

  // اگر آدرس حذف‌شده پیش‌فرض بود،
  // اولین آدرس باقی‌مانده را پیش‌فرض کن.
  if (address.isDefault) {
    const addresses = await addressRepository.findByUser(userId);

    if (addresses.length > 0) {
      try {
        await addressRepository.update(addresses[0]._id, {
          isDefault: true,
        });
      } catch (error) {
        // اگر همزمان آدرس دیگری پیش‌فرض شده باشد، قرارداد از قبل
        // برقرار است و جانشین لازم نیست
        if (!isDuplicateDefault(error)) {
          throw error;
        }
      }
    }
  }

  return address;
};

export default {
  getAll,
  getById,
  create,
  update,
  remove,
};
