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
const cancel = async (id, userId) => {
  return await Order.findOneAndUpdate(
    {
      _id: id,
      user: userId,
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

export default {
  create,
  findByUser,
  findByIdAndUser,
  cancel,
};
