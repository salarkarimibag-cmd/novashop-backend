import mongoose from "mongoose";

import { FREE_SHIPPING_THRESHOLD, getShippingCost } from "../utils/shipping.js";

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },

    price: {
      type: Number,
      required: true,
    },
  },
  {
    _id: false,
  },
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

cartSchema.virtual("itemsCount").get(function () {
  return this.items.reduce((total, item) => total + item.quantity, 0);
});

// totalPrice عمداً فیلد ذخیره‌شده نیست.
//
// وقتی ذخیره می‌شد، هر تغییری در items باید دستی آن را هم به‌روز
// می‌کرد — یعنی دو منبع حقیقت که می‌توانستند از هم فاصله بگیرند.
// مهم‌تر اینکه به‌روز کردنش نیاز به خواندن کل سبد داشت، و همین مانع
// استفاده از عملگرهای اتمیک مونگو ($inc) روی تعداد آیتم‌ها می‌شد.
//
// چون virtual در toJSON فعال است، شکل خروجی API عوض نمی‌شود.
cartSchema.virtual("totalPrice").get(function () {
  return this.items.reduce((total, item) => total + item.price * item.quantity, 0);
});

// مبلغ‌های checkout از همین‌جا به فرانت می‌رسند، نه از یک کپی فرمول
// در فرانت: سبد خرید همان getShippingCost را صدا می‌زند که
// order.service.js موقع ثبت سفارش صدا می‌زند، پس payable همان
// totalPrice سفارشی است که از این سبد ساخته می‌شود.
//
// برای سبد خالی هم فرمول عیناً اجرا می‌شود (shippingCost برابر نرخ
// ثابت)؛ سبد خالی قابل سفارش نیست و فرانت برایش صفحه‌ی «سبد خالی»
// نشان می‌دهد، پس استثنا قائل شدن فقط دو رفتار متفاوت می‌ساخت.
cartSchema.virtual("shippingCost").get(function () {
  return getShippingCost(this.totalPrice);
});

cartSchema.virtual("payable").get(function () {
  return this.totalPrice + this.shippingCost;
});

cartSchema.virtual("amountToFreeShipping").get(function () {
  return Math.max(0, FREE_SHIPPING_THRESHOLD - this.totalPrice);
});

cartSchema.set("toJSON", {
  virtuals: true,
});

export default mongoose.model("Cart", cartSchema);
