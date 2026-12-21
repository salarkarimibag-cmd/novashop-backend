// سیاست ارسال: یک نرخ ثابت، و رایگان از یک سقف به بالا.
//
// این فایل تنها مرجع این فرمول در بک‌اند است (مثل effectivePrice در
// price.js)؛ order.service.js هزینه‌ی ارسال سفارش را فقط از اینجا
// می‌گیرد. فرانت‌اند فعلاً یک کپی از همین اعداد در
// src/constants/shipping.js دارد که باید با اینجا یکی بماند.

export const FREE_SHIPPING_THRESHOLD = 5_000_000;

export const SHIPPING_COST = 150_000;

// >= است نه >: خرید دقیقاً به اندازه‌ی سقف هم ارسال رایگان دارد،
// همان‌طور که بنر سایت می‌گوید («برای خرید بالای ۵ میلیون تومان»).
export const getShippingCost = (subtotal) =>
  subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;
