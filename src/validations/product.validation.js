import * as yup from "yup";

import { objectId } from "./common.validation.js";

// مسیرهایی که شناسه محصول را از پارامتر آدرس می‌گیرند.
//
// نام پارامتر اینجا id است (GET /api/products/:id)، در حالی که در
// cart.validation.js پارامتر productId نام دارد (DELETE /api/cart/:productId).
// چون نام پارامتر بخشی از اسکیماست، این دو قابل اشتراک نیستند.
export const productIdParamSchema = yup.object({
  id: objectId("شناسه محصول نامعتبر است").required("شناسه محصول الزامی است"),
});

// یک اسکیمای مشترک برای POST (ساخت) و PUT (ویرایش کامل) — درست مثل
// addressSchema و orderSchema در بقیه‌ی پروژه. یعنی ویرایش هم باید
// شیء کامل را بفرستد، نه فقط فیلدهای تغییریافته را؛ برای فرمی که همیشه
// از مقادیر فعلیِ محصول پر می‌شود (که حالت معمول یک پنل ادمین است)
// این طبیعی است. اگر بعداً واقعاً patch جزئی لازم شد، این باید یک
// اسکیمای دومِ صریح باشد، نه اختیاری‌کردنِ فیلدهای همین یکی — وگرنه
// «فیلد نیامده» و «کاربر عمداً پاکش کرده» دیگر قابل تشخیص نیستند
// (همان مشکلی که isDefault در addressSchema به‌خاطرش default ندارد).
//
// slug عمداً اینجا نیست: تنها مولدش اسکریپت seed است (عنوانِ
// slugify‌شده + پسوند تصادفی) و باید همان‌جا تنها منبع تولیدش بماند.
// چون این اسکیما فیلدهای ناشناخته را حذف می‌کند (stripUnknown در
// validate.middleware.js)، حتی اگر کسی slug را در بدنه بفرستد، بی‌صدا
// کنار گذاشته می‌شود — سرویس باید خودش آن را بسازد.
export const productSchema = yup.object({
  title: yup.string().trim().required("عنوان محصول الزامی است."),

  description: yup.string().trim().default(""),

  price: yup
    .number()
    .typeError("قیمت باید عدد باشد.")
    .positive("قیمت باید بزرگ‌تر از صفر باشد.")
    .required("قیمت الزامی است."),

  // null یعنی «بدون تخفیف» — همان مقداری که effectivePrice()
  // (src/utils/price.js) انتظار دارد. nullable() صراحتاً لازم است،
  // چون یوپ به‌طور پیش‌فرض null را رد می‌کند.
  discountPrice: yup
    .number()
    .typeError("قیمت تخفیف‌خورده باید عدد باشد.")
    .positive("قیمت تخفیف‌خورده باید بزرگ‌تر از صفر باشد.")
    .nullable()
    .default(null)
    .test(
      "less-than-price",
      "قیمت تخفیف‌خورده باید کمتر از قیمت اصلی باشد.",
      function (value) {
        if (value === null || value === undefined) return true;

        return value < this.parent.price;
      },
    ),

  images: yup
    .array()
    .of(yup.string().trim().url("آدرس تصویر معتبر نیست."))
    .default([]),

  brand: yup.string().trim().default(""),

  category: yup.string().trim().default(""),

  colors: yup.array().of(yup.string().trim()).default([]),

  sizes: yup.array().of(yup.string().trim()).default([]),

  // یوپ() ساده کافی نیست: چون هیچ فیلدی با shape() تعریف نشده، هر
  // کلیدی داخلش «ناشناخته» حساب می‌شود و stripUnknown (که در
  // validate.middleware.js همیشه فعال است) همه‌ی کلیدها را پاک
  // می‌کرد — یعنی هر specifications ای که ادمین می‌فرستاد، بی‌صدا
  // خالی ذخیره می‌شد. mixed() این مشکل را ندارد چون خودش مفهوم
  // «فیلدهای شناخته‌شده» ندارد، پس چیزی برای حذف کردن نمی‌بیند؛
  // در عوض با test() دستی مطمئن می‌شویم مقدار واقعاً یک نگاشتِ
  // ساده از رشته به رشته است (همان چیزی که specifications در مدل
  // محصول انتظار دارد: Map of String).
  specifications: yup
    .mixed()
    .test(
      "is-string-map",
      "specifications باید نگاشتی از رشته به رشته باشد.",
      (value) => {
        if (value === undefined) return true;

        if (typeof value !== "object" || value === null || Array.isArray(value)) {
          return false;
        }

        return Object.values(value).every((item) => typeof item === "string");
      },
    )
    .default({}),

  stock: yup
    .number()
    .typeError("موجودی باید عدد باشد.")
    .integer("موجودی باید عدد صحیح باشد.")
    .min(0, "موجودی نمی‌تواند منفی باشد.")
    .default(0),

  isFeatured: yup.boolean().default(false),
});
