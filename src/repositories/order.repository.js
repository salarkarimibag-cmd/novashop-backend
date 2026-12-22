import Order from "../models/order.model.js";

const create = async (data) => {
  const order = await Order.create(data);

  // به‌جای یک کوئری جدا برای خواندن دوباره‌ی همین سند، خودِ سندِ
  // برگشته از create() را populate می‌کنیم — یک رفت‌وبرگشتِ کمتر به
  // دیتابیس، روی پرترددترین مسیر نوشتنِ برنامه (ثبت سفارش/checkout).
  // address خودش داخل سفارش ذخیره شده (shippingAddressSchema)، پس
  // populate نمی‌خواهد؛ فقط محصولات ارجاع‌اند
  return await order.populate("items.product");
};

const findByUser = async (userId) => {
  return await Order.find({
    user: userId,
  })
    .populate("items.product")
    .sort({
      createdAt: -1,
    });
};

// فهرست همه‌ی سفارش‌ها برای ادمین، همراه تعداد کل (برای صفحه‌بندی).
//
// از کاربر فقط نام و شماره populate می‌شود؛ بدون این محدودیت، هش رمز
// عبور هم داخل هر سفارش به پاسخ می‌رفت. items.product عمداً populate
// نمی‌شود: عنوان، تصویر و قیمت از قبل داخل خود سفارش کپی شده‌اند.
//
// _id کلید دوم مرتب‌سازی است تا سفارش‌هایی با createdAt یکسان ترتیب
// ثابتی داشته باشند و بین دو صفحه تکرار یا گم نشوند.
const findAllWithCount = async ({ status, skip, limit }) => {
  const filter = status ? { status } : {};

  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate("user", "name phone")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  return { items, total };
};

// همیشه همراه با userId، تا سفارش یک کاربر برای کاربر دیگر
// قابل خواندن نباشد
const findByIdAndUser = async (id, userId) => {
  return await Order.findOne({
    _id: id,
    user: userId,
  }).populate("items.product");
};

// بعد از ارسال شدن سفارش، لغو دیگر معنا ندارد
const CANCELLABLE_STATUSES = ["pending", "processing"];

// لغو سفارش به صورت اتمیک.
//
// شرط وضعیت داخل خود کوئری است، نه در جاوااسکریپت قبل از آن. برای همین
// از دو درخواست لغو همزمان، فقط یکی سند را تغییر می‌دهد و دیگری null
// می‌گیرد — و این تضمین می‌کند releaseStock دقیقاً یک بار اجرا شود.
// اگر اول می‌خواندیم و بعد وضعیت را چک می‌کردیم، هر دو درخواست شرط را
// برقرار می‌دیدند و موجودی دو برابر برمی‌گشت.
//
// null یعنی یکی از این‌ها: سفارش وجود ندارد، مال کاربر دیگری است، یا
// در وضعیتی است که قابل لغو نیست. تفکیکشان کار لایه سرویس است.
//
// عمداً اینجا populate نمی‌شود: orderService.cancel قبل از populate کردن
// به items.product خام (همان ObjectId ذخیره‌شده) نیاز دارد تا موجودی را
// برای هر آیتم برگرداند — حتی آیتمی که محصولش بعداً حذف شده. اگر همین‌جا
// populate می‌شد، آن ObjectId برای همیشه از بین می‌رفت و برای محصول
// حذف‌شده چیزی جز null باقی نمی‌ماند (همان مشکلی که در توضیح
// snapshotCartItems در CLAUDE.md آمده). سرویس خودش، بعد از برگرداندن
// موجودی، سند را برای پاسخ به کلاینت populate می‌کند — دقیقاً همان الگویی
// که create() با order.populate([...]) استفاده می‌کند.
const cancelMatching = async (filter) => {
  return await Order.findOneAndUpdate(
    {
      ...filter,
      status: { $in: CANCELLABLE_STATUSES },
    },
    {
      $set: { status: "cancelled" },
    },
    {
      returnDocument: "after",
    },
  );
};

// دو متد جدا، نه یک userId اختیاری: با پارامتر اختیاری، اگر روزی کسی
// فراموش کند userId را بفرستد، شرط مالکیت بی‌صدا حذف می‌شود و هر مشتری
// می‌تواند سفارش دیگران را لغو کند.
const cancel = async (id, userId) => {
  return await cancelMatching({ _id: id, user: userId });
};

// بدون شرط مالکیت، پس فقط برای مسیرهای ادمین
const cancelAsAdmin = async (id) => {
  return await cancelMatching({ _id: id });
};

// تغییر وضعیت توسط ادمین، به صورت اتمیک.
//
// وضعیت فعلی (from) داخل خود کوئری است، مثل cancel: اگر مشتری در همین
// لحظه سفارش را لغو کند یا ادمین دیگری زودتر جلو ببردش، شرط دیگر
// برقرار نیست و null برمی‌گردد. با «خواندن، بررسی، نوشتن» ممکن بود
// سفارشی که همین الان لغو شده و موجودی‌اش برگشته، «ارسال شده» شود.
//
// settleCash: سفارش پرداخت در محل را هم‌زمان paid می‌کند. در همین یک
// کوئری است، نه یک نوشتن دوم؛ وگرنه با خطای بین دو نوشتن، سفارش
// «تحویل‌شده ولی پرداخت‌نشده» می‌ماند. مقدار به paymentMethod خود سند
// بستگی دارد، پس $cond لازم است و آن هم فقط در update pipeline (آرایه)
// کار می‌کند که Mongoose 9 اجازه‌ی صریح updatePipeline می‌خواهد.
const updateStatus = async (id, { from, to, settleCash = false }) => {
  const changes = { status: to };

  if (settleCash) {
    changes.paymentStatus = {
      $cond: [{ $eq: ["$paymentMethod", "cash"] }, "paid", "$paymentStatus"],
    };
  }

  return await Order.findOneAndUpdate(
    { _id: id, status: from },
    [{ $set: changes }],
    { returnDocument: "after", updatePipeline: true },
  ).populate("user", "name phone");
};

// بدون شرط کاربر، پس فقط برای مسیرهای ادمین
const findById = async (id) => {
  return await Order.findById(id);
};

export default {
  create,
  findByUser,
  findAllWithCount,
  findByIdAndUser,
  findById,
  cancel,
  cancelAsAdmin,
  updateStatus,
};
