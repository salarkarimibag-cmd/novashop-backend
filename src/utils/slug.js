// اسلاگ محصول: نسخه‌ی خط‌تیره‌دارِ عنوان + یک پسوند تصادفیِ کوتاه.
//
// پسوند تصادفی لازم است چون slug روی مدل محصول unique است
// (src/models/product.model.js) ولی عنوان محصولات می‌تواند تکراری
// باشد (مثلاً دو رنگ از یک محصول با یک نام). این تنها مرجع تولید
// slug است؛ اسکریپت seed و سرویسِ ساخت محصول هر دو از همین
// استفاده می‌کنند تا فرمت slug در دو مسیر جدا از هم فاصله نگیرد.
export const generateSlug = (title) => {
  const slugified = title
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\w؀-ۿ-]/g, "");

  const suffix = Math.random().toString(36).substring(2, 7);

  return `${slugified}-${suffix}`;
};
