import Order from "../models/order.model.js";

const create = async (data) => {
  const order = await Order.create(data);

  // به‌جای یک کوئری جدا برای خواندن دوباره‌ی همین سند، خودِ سندِ
  // برگشته از create() را populate می‌کنیم — یک رفت‌وبرگشتِ کمتر به
  // دیتابیس، روی پرترددترین مسیر نوشتنِ برنامه (ثبت سفارش/checkout).
  return await order.populate(["address", "items.product"]);
};

const findByUser = async (userId) => {
  return await Order.find({
    user: userId,
  })
    .populate("address")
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
  })
    .populate("address")
    .populate("items.product");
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
  )
    .populate("address")
    .populate("items.product");
};

export default {
  create,
  findByUser,
  findByIdAndUser,
  cancel,
};
