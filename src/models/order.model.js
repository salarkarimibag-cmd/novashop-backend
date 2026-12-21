import mongoose from "mongoose";

// کپی آدرس در لحظه‌ی ثبت سفارش، نه ارجاع به سند Address.
//
// آدرس‌های کاربر همیشه قابل ویرایش و حذف‌اند. اگر سفارش فقط شناسه‌ی
// آدرس را نگه دارد، ویرایش آدرس، آدرسِ همه‌ی سفارش‌های قبلی را هم
// عوض می‌کند (سفارشی که به تهران ارسال شده ناگهان «اصفهان» نشان
// می‌دهد) و حذفش، آدرس سفارش را خالی می‌کند. سفارش یک سند تاریخی
// است و باید همان چیزی را نشان دهد که هنگام ثبت بوده — همان منطقی که
// title/image/price را در items کپی می‌کند.
//
// فیلدها عمداً همان نام‌های Address را دارند، پس شکل order.address در
// پاسخ API همان قبلی (آدرس populate‌شده) می‌ماند و فرانت تغییری
// لازم ندارد. _id: false چون این یک مقدار است، نه سندی با هویت مستقل.
const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    province: { type: String, required: true },
    city: { type: String, required: true },
    street: { type: String, required: true },
    plaque: { type: String, required: true },
    unit: { type: String, default: "" },
    postalCode: { type: String, required: true },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    address: {
      type: shippingAddressSchema,
      required: true,
    },

    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },

        title: {
          type: String,
          required: true,
        },

        image: {
          type: String,
        },

        price: {
          type: Number,
          required: true,
        },

        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
      },
    ],

    subtotal: {
      type: Number,
      required: true,
    },

    shippingCost: {
      type: Number,
      default: 0,
    },

    discount: {
      type: Number,
      default: 0,
    },

    totalPrice: {
      type: Number,
      required: true,
    },

    paymentMethod: {
      type: String,
      enum: ["cash", "online"],
      // هم‌راستا با order.validation.js: بدون درگاه، پرداخت در محل
      default: "cash",
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
    },

    status: {
      type: String,
      enum: ["pending", "processing", "shipped", "delivered", "cancelled"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  },
);

// تنها کوئری سفارش‌ها همیشه بر اساس کاربر است و همیشه با
// createdAt نزولی مرتب می‌شود (orderRepository.findByUser).
// ایندکس ترکیبی هر دو کار را با هم پوشش می‌دهد: هم فیلتر کاربر،
// هم مرتب‌سازی — بدون آن مونگو باید همه سفارش‌های سایت را بخواند
// و بعد در حافظه مرتب کند.
orderSchema.index({ user: 1, createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);

export default Order;
