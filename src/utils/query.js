// کمک‌تابع‌های خواندن query string.
//
// در Express 5 مقدار req.query قابل جایگزینی نیست، پس validate() روی آن
// کار نمی‌کند و سرویس‌ها خودشان ورودی را نرمال می‌کنند.

// عدد صحیح مثبت، وگرنه مقدار پیش‌فرض
export const toPositiveInt = (value, fallback) => {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};
