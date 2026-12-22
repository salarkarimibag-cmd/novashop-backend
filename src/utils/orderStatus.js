// تنها مرجع وضعیت‌های سفارش: enum مدل و فیلتر فهرست ادمین هر دو از
// همین‌جا می‌خوانند تا با اضافه شدن یک وضعیت، یکی از دیگری جا نماند.
export const ORDER_STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

// مسیر مجاز سفارش: هر وضعیت فقط از یک وضعیت مشخص قابل رسیدن است.
//
//   pending → processing → shipped → delivered
//
// کلید، وضعیت مقصد است و مقدار، تنها وضعیتی که سفارش باید همین حالا
// داشته باشد. پس پرش (pending → delivered) و برگشت (shipped → pending)
// ممکن نیست. "cancelled" عمداً اینجا نیست: لغو باید موجودی انبار را هم
// برگرداند، پس فقط از مسیر لغو انجام می‌شود، نه با عوض کردن status.
export const REQUIRED_STATUS = {
  processing: "pending",
  shipped: "processing",
  delivered: "shipped",
};
