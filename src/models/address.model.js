import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    province: {
      type: String,
      required: true,
      trim: true,
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    street: {
      type: String,
      required: true,
      trim: true,
    },

    plaque: {
      type: String,
      required: true,
      trim: true,
    },

    unit: {
      type: String,
      default: "",
      trim: true,
    },

    postalCode: {
      type: String,
      required: true,
      trim: true,
    },

    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// همه کوئری‌های آدرس بر اساس کاربر فیلتر می‌شوند.
//
// مرتب‌سازی { isDefault: -1, createdAt: -1 } عمداً وارد ایندکس نشده:
// هر کاربر نهایتاً چند آدرس دارد، پس مرتب‌سازی آن تعداد کم در حافظه
// عملاً رایگان است و ایندکس باریک‌تر، نوشتن را ارزان‌تر نگه می‌دارد.
addressSchema.index({ user: 1 }, { name: "user_lookup" });

// قرارداد «هر کاربر حداکثر یک آدرس پیش‌فرض» را خودِ دیتابیس تضمین
// می‌کند، نه انضباط کد.
//
// partialFilterExpression یعنی این ایندکس فقط شامل اسنادی می‌شود که
// isDefault: true دارند. پس یکتا بودنِ user فقط بین آدرس‌های پیش‌فرض
// اعمال می‌شود و کاربر می‌تواند هر تعداد آدرسِ غیرپیش‌فرض داشته باشد.
//
// بدون این، الگوی «بشمار، تصمیم بگیر، بنویس» در addressService.create
// بین خواندن و نوشتن یک شکاف داشت: چند درخواست همزمان همگی «هیچ
// آدرس پیش‌فرضی نیست» را می‌دیدند و همه خودشان را پیش‌فرض می‌کردند.
//
// نکته عملیاتی: اگر داده موجود این شرط را نقض کند، ساخت ایندکس شکست
// می‌خورد. قبل از دیپلوی npm run fix:address-defaults اجرا شود.
// نام صریح لازم است: هر دو ایندکس روی کلید { user: 1 } هستند و مونگو
// برای هر دو نام خودکار "user_1" می‌سازد، که با خطای IndexKeySpecsConflict
// شکست می‌خورد. نام متفاوت، دو ایندکس مستقل می‌سازد — یکی برای جستجو
// روی همه آدرس‌های کاربر، یکی برای تضمین یکتایی پیش‌فرض.
addressSchema.index(
  { user: 1 },
  {
    unique: true,
    name: "user_single_default",
    partialFilterExpression: { isDefault: true },
  },
);

const Address = mongoose.model("Address", addressSchema);

export default Address;
