import mongoose from "mongoose";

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

cartSchema.set("toJSON", {
  virtuals: true,
});

export default mongoose.model("Cart", cartSchema);
