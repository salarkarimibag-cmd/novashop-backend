import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
    },

    description: {
      type: String,
      default: "",
    },

    price: {
      type: Number,
      required: true,
    },

    discountPrice: {
      type: Number,
      default: null,
    },

    images: [
      {
        type: String,
      },
    ],

    brand: {
      type: String,
      default: "",
    },

    category: {
      type: String,
      default: "",
    },

    colors: [
      {
        type: String,
      },
    ],

    sizes: [
      {
        type: String,
      },
    ],
    specifications: {
      type: Map,
      of: String,
      default: {},
    },

    stock: {
      type: Number,
      default: 0,
    },

    rating: {
      type: Number,
      default: 0,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// ایندکس‌ها بر اساس کوئری‌های واقعی product.repository.js چیده شده‌اند.
// محصولات خواندن‌محورند (فقط اسکریپت seed می‌نویسد)، پس هزینه نگهداری
// ایندکس در برابر سود خواندن ناچیز است.

// مرتب‌سازی پیش‌فرض هر لیست محصول
productSchema.index({ createdAt: -1 });

// فیلتر brand و category، و همچنین distinct() برای ساخت لیست فیلترها
productSchema.index({ brand: 1 });
productSchema.index({ category: 1 });

// endpoint محصولات ویژه: هم فیلتر می‌کند هم با createdAt مرتب می‌کند
productSchema.index({ isFeatured: 1, createdAt: -1 });

// sort=rating. بدون آن مونگو باید کل نتیجه را در حافظه مرتب کند و روی
// کاتالوگ بزرگ با خطای «Sort exceeded memory limit» شکست می‌خورد.
//
// sort=price_asc | price_desc ایندکس ندارد: روی قیمت نهایی
// (discountPrice ?? price) مرتب می‌شود که در سند ذخیره نشده و هیچ
// ایندکسی نمی‌تواند پوشش دهد. aggregate در product.repository.js
// با allowDiskUse از سقف حافظه‌ی sort عبور می‌کند.
productSchema.index({ rating: -1 });

// عمداً روی discountPrice ایندکس نساختیم: کوئری آن { $ne: null } است
// و مونگو برای نفی، ایندکس را به‌شکل مؤثر استفاده نمی‌کند.

const Product = mongoose.model("Product", productSchema);

export default Product;
