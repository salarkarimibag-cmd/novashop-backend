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

const notFoundError = () => new AppError("آدرس مورد نظر یافت نشد.", 404);

// ایندکس یکتا فقط «حداکثر یک پیش‌فرض» را تضمین می‌کند؛ «حداقل یکی» با
// این تابع است. هر کاری که ممکن است کاربر را بدون پیش‌فرض بگذارد باید
// بعد از نوشتنش آن را صدا بزند، تا وضعیت از دیتابیس خوانده شود نه از
// چیزی که قبل از نوشتن دیده بودیم. آدرسی را که پیش‌فرض کرد برمی‌گرداند،
// یا null اگر لازم نبود.
const ensureDefault = async (userId) => {
  // پیش‌فرض اول می‌آید و بعد از آن جدیدترین‌ها
  const addresses = await addressRepository.findByUser(userId);

  if (addresses[0]?.isDefault) {
    return null;
  }

  for (const address of addresses) {
    try {
      const promoted = await addressRepository.update(address._id, {
        isDefault: true,
      });

      // null یعنی این آدرس همین حالا حذف شد؛ نوبت بعدی است
      if (promoted) {
        return promoted;
      }
    } catch (error) {
      if (!isDuplicateDefault(error)) {
        throw error;
      }

      // درخواست همزمان دیگری آدرسی را پیش‌فرض کرد، پس قرارداد برقرار است
      return null;
    }
  }

  return null;
};

// آدرس غیرپیش‌فرض می‌سازد. اگر آدرس پیش‌فرض کاربر در همین فاصله حذف شده
// باشد، کسی جز این درخواست نیست که آدرس جدید را پیش‌فرض کند.
const createNonDefault = async (userId, data) => {
  const address = await addressRepository.create({
    ...data,
    user: userId,
    isDefault: false,
  });

  const promoted = await ensureDefault(userId);

  // پاسخ باید وضعیت نهایی را نشان دهد، نه وضعیت قبل از ارتقا را
  return promoted?.id === address.id ? promoted : address;
};

const getAll = async (userId) => {
  return await addressRepository.findByUser(userId);
};

const getById = async (id, userId) => {
  const address = await addressRepository.findByIdAndUser(id, userId);

  if (!address) {
    throw notFoundError();
  }

  return address;
};

const create = async (userId, data) => {
  const addressCount = await addressRepository.countByUser(userId);

  // اولین آدرس کاربر همیشه پیش‌فرض می‌شود
  if (addressCount > 0 && !data.isDefault) {
    return await createNonDefault(userId, data);
  }

  await addressRepository.clearDefault(userId);

  try {
    return await addressRepository.create({
      ...data,
      user: userId,
      isDefault: true,
    });
  } catch (error) {
    // بین clearDefault و insert ما، درخواست همزمان دیگری پیش‌فرض شد.
    // آدرس باید ساخته شود — فقط بدون پیش‌فرض بودن. اینجا خطا دادن به
    // کاربر بی‌معنی است، چون ورودی‌اش هیچ ایرادی نداشت.
    if (isDuplicateDefault(error)) {
      return await createNonDefault(userId, data);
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
      //
      // clearDefault بالا پیش‌فرض قبلی را برداشته و جایگزینش هم حذف شده،
      // پس قبل از 404 باید یک آدرس دیگر پیش‌فرض شود.
      if (!updated) {
        await ensureDefault(userId);

        throw notFoundError();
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
    throw notFoundError();
  }

  // پیش‌فرض بودن با ویرایش از بین نمی‌رود. تنها راه عوض شدنِ آدرس
  // پیش‌فرض، پیش‌فرض کردن یک آدرس دیگر است؛ وگرنه کاربر می‌تواند
  // با یک ویرایش ساده به حالتی برسد که هیچ آدرس پیش‌فرضی ندارد.
  const { isDefault, ...fields } = data;

  if (isDefault === true && !address.isDefault) {
    return await promoteToDefault(id, userId, fields);
  }

  // isDefault عمداً نوشته نمی‌شود، حتی با مقدار فعلی‌اش: address چند لحظه
  // قبل خوانده شده و نوشتن دوباره‌اش پیش‌فرض شدن همزمان را خنثی می‌کرد.
  const updated = await addressRepository.update(id, fields);

  if (!updated) {
    throw notFoundError();
  }

  return updated;
};

const remove = async (id, userId) => {
  // سند حذف‌شده از خودِ عملیات حذف می‌آید، پس isDefault آن مقدار لحظه‌ی
  // حذف است، نه مقداری که یک کوئری قبل‌تر خوانده باشیم
  const address = await addressRepository.remove(id, userId);

  if (!address) {
    throw notFoundError();
  }

  if (address.isDefault) {
    await ensureDefault(userId);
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
