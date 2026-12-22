import orderRepository from "../repositories/order.repository.js";
import addressRepository from "../repositories/address.repository.js";
import cartRepository from "../repositories/cart.repository.js";
import productRepository from "../repositories/product.repository.js";
import AppError from "../utils/AppError.js";
import { ORDER_STATUSES, REQUIRED_STATUS } from "../utils/orderStatus.js";
import { effectivePrice } from "../utils/price.js";
import { toPositiveInt } from "../utils/query.js";
import { getShippingCost } from "../utils/shipping.js";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 60;

// موجودی همه محصولات را رزرو می‌کند.
// اگر حتی یکی کم بیاورد، رزروهای موفق برگردانده می‌شوند.
//
// عمداً Promise.allSettled است، نه Promise.all: اگر یکی از فراخوانی‌ها
// به‌جای برگرداندن null واقعاً throw کند (مثلاً قطعی موقت دیتابیس)،
// Promise.all بلافاصله reject می‌شد و اجرای این تابع را بدون رسیدن به
// شاخه‌ی releaseStock متوقف می‌کرد — درحالی‌که فراخوانی‌های موازی
// دیگری که تا آن لحظه با موفقیت موجودی را کم کرده بودند، دیگر هرگز
// برگردانده نمی‌شدند: یک نشتِ موجودی. allSettled تضمین می‌کند همه‌ی
// فراخوانی‌ها تا انتها منتظر می‌مانند، پس هرچه واقعاً کم شده همیشه
// قابل شناسایی و برگرداندن است.
const reserveStock = async (items) => {
  const outcomes = await Promise.allSettled(
    items.map((item) =>
      productRepository.decreaseStock(item.product, item.quantity),
    ),
  );

  const reserved = [];
  const insufficientStock = [];
  let queryError = null;

  outcomes.forEach((outcome, index) => {
    if (outcome.status === "rejected") {
      queryError ??= outcome.reason;

      return;
    }

    if (outcome.value) {
      reserved.push(items[index]);
    } else {
      insufficientStock.push(items[index]);
    }
  });

  if (queryError || insufficientStock.length > 0) {
    await releaseStock(reserved);

    // خطای واقعی دیتابیس را همان‌طور که هست بالا می‌فرستیم، نه
    // به‌عنوان «موجودی کافی نیست» — این دو دلیل شکست کاملاً متفاوت‌اند
    // و پنهان کردن خطای واقعی زیر یک پیام کسب‌وکاری گمراه‌کننده است.
    if (queryError) {
      throw queryError;
    }

    const titles = insufficientStock.map((item) => item.title).join("، ");

    throw new AppError(`موجودی این محصولات کافی نیست: ${titles}`, 400);
  }
};

// برگرداندن موجودی رزروشده
const releaseStock = async (items) => {
  await Promise.all(
    items.map((item) =>
      productRepository.increaseStock(item.product, item.quantity),
    ),
  );
};

const getAll = async (userId) => {
  return await orderRepository.findByUser(userId);
};

// فقط ادمین (روت پشت adminMiddleware است): سفارش‌های همه‌ی کاربران.
// مقدار نامعتبر در query خطا نمی‌دهد و به پیش‌فرض برمی‌گردد، مثل فهرست
// محصولات؛ status ناشناخته یعنی بدون فیلتر.
const getAllForAdmin = async (query = {}) => {
  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT);
  const status = ORDER_STATUSES.includes(query.status)
    ? query.status
    : undefined;

  const { items, total } = await orderRepository.findAllWithCount({
    status,
    skip: (page - 1) * limit,
    limit,
  });

  return {
    orders: items,
    total,
    page,
    pages: Math.ceil(total / limit),
  };
};

const getById = async (id, userId) => {
  const order = await orderRepository.findByIdAndUser(id, userId);

  if (!order) {
    throw new AppError("سفارش مورد نظر یافت نشد.", 404);
  }

  return order;
};

// آیتم‌های سبد را به آیتم‌های سفارش تبدیل می‌کند.
//
// قیمت‌ها از خود محصول خوانده می‌شوند، نه از snapshot سبد خرید،
// تا کاربر نتواند با قیمت قدیمیِ داخل سبد خرید کند.
// عنوان و تصویر و قیمت داخل سفارش snapshot می‌شوند تا فاکتور با
// تغییرات بعدی محصول عوض نشود.
const buildOrderItems = (cartItems) => {
  return cartItems.map((item) => {
    if (!item.product) {
      throw new AppError("یکی از محصولات سبد خرید دیگر موجود نیست.", 400);
    }

    const product = item.product;

    return {
      product: product._id,
      title: product.title,
      image: product.images?.[0] || "",
      price: effectivePrice(product),
      quantity: item.quantity,
    };
  });
};

// عکس خام آیتم‌های سبد، برای برگرداندن در صورت شکست.
// product اینجا populate شده است ولی سبد به شناسه نیاز دارد.
//
// آیتمی که محصولش حذف شده را کنار می‌گذاریم، نه فقط رد نمی‌کنیم: بعد
// از populate شدن، item.product برای چنین آیتمی null است و شناسه‌ی
// اصلی محصول دیگر در دسترس نیست، پس چیزی برای برگرداندن نداریم. حتی
// اگر شناسه در دسترس بود، آن محصول دیگر وجود ندارد؛ healCart همین
// آیتم را در اولین خواندنِ بعدیِ سبد حذف می‌کرد (pruneMissingProducts)،
// پس نگه نداشتنش همان رفتار را زودتر اعمال می‌کند و از نوشتن یک آیتم
// با product: null در دیتابیس جلوگیری می‌کند — چیزی که schema اجازه‌اش
// را نمی‌دهد (cartItemSchema.product دارای required است) اما چون
// restoreItems با findOneAndUpdate می‌نویسد، validator ها اجرا
// نمی‌شوند و بدون این فیلتر، رکورد نامعتبر مستقیم ذخیره می‌شد.
const snapshotCartItems = (cartItems) => {
  return cartItems
    .filter((item) => item.product)
    .map((item) => ({
      product: item.product._id,
      quantity: item.quantity,
      price: item.price,
    }));
};

// کپی فیلدهای آدرس برای ذخیره داخل سفارش (shippingAddressSchema).
// فیلدها تک‌تک و صریح برداشته می‌شوند، نه با spread کل سند: سند
// Address فیلدهایی مثل _id، user، isDefault و timestamps هم دارد که
// به سفارش ربطی ندارند و نباید در هر سفارش تکرار شوند.
const snapshotAddress = (address) => ({
  fullName: address.fullName,
  phone: address.phone,
  province: address.province,
  city: address.city,
  street: address.street,
  plaque: address.plaque,
  unit: address.unit,
  postalCode: address.postalCode,
});

const create = async (userId, data) => {
  // آدرس باید وجود داشته باشد و متعلق به همین کاربر باشد
  const address = await addressRepository.findByIdAndUser(
    data.addressId,
    userId,
  );

  if (!address) {
    throw new AppError("آدرس انتخاب شده معتبر نیست.", 400);
  }

  // سبد در همین یک عملیات خالی می‌شود و محتوای قبلی‌اش تحویل داده
  // می‌شود. از این لحظه سبد خالی است، پس درخواست همزمان دیگری
  // نمی‌تواند همان سبد را دوباره سفارش کند و null می‌گیرد.
  const cart = await cartRepository.claimForOrder(userId);

  if (!cart) {
    throw new AppError("سبد خرید خالی است.", 400);
  }

  // سبد از دست کاربر خارج شده، پس هر شکستی از این به بعد باید آن را
  // برگرداند — وگرنه کاربر بدون سفارش، سبدش را هم از دست می‌دهد.
  const claimedItems = snapshotCartItems(cart.items);

  try {
    const items = buildOrderItems(cart.items);

    const subtotal = items.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );

    const shippingCost = getShippingCost(subtotal);

    const discount = 0;
    const totalPrice = subtotal + shippingCost - discount;

    // از این نقطه به بعد موجودی انبار کم شده است
    await reserveStock(items);

    try {
      return await orderRepository.create({
        user: userId,
        address: snapshotAddress(address),
        items,
        subtotal,
        shippingCost,
        discount,
        totalPrice,
        paymentMethod: data.paymentMethod,
        paymentStatus: "pending",
        status: "pending",
      });
    } catch (error) {
      // سفارش ثبت نشد، پس موجودی نباید کم بماند
      await releaseStock(items);

      throw error;
    }
  } catch (error) {
    // این بازگرداندن فقط یک اقدام جبرانی است؛ خطای اصلی (کمبود موجودی،
    // آدرس نامعتبر و ...) همیشه باید به کاربر برسد. اگر همین
    // restoreItems هم شکست بخورد (مثلاً یک خطای موقت دیتابیس)، بدون
    // try/catch جدا، آن خطای جدید جای error اصلی را می‌گرفت و throw
    // error پایین هرگز اجرا نمی‌شد — کاربر به‌جای پیام واقعی («آدرس
    // انتخاب‌شده معتبر نیست» یا کمبود موجودی) فقط یک ۵۰۰ عمومی می‌دید.
    try {
      await cartRepository.restoreItems(userId, claimedItems);
    } catch (restoreError) {
      console.error("بازگرداندن سبد خرید بعد از شکست ثبت سفارش ناموفق بود:", restoreError);
    }

    throw error;
  }
};

// چرا لغو ناموفق بوده را مشخص می‌کند.
// فقط در مسیر خطا صدا زده می‌شود، پس هزینه‌اش روی لغو موفق صفر است.
//
// order سفارشی است که فراخواننده اجازه‌ی دیدنش را دارد: مسیر مشتری آن را
// با شرط مالکیت می‌خواند و مسیر ادمین بدون آن.
const explainCancelFailure = (order) => {
  // پیام «یافت نشد» برای سفارش کاربر دیگر هم همین است، تا کسی نتواند
  // با فرستادن شناسه‌های تصادفی بفهمد کدام سفارش‌ها واقعی‌اند
  if (!order) {
    throw new AppError("سفارش مورد نظر یافت نشد.", 404);
  }

  if (order.status === "cancelled") {
    throw new AppError("این سفارش قبلاً لغو شده است.", 400);
  }

  throw new AppError("سفارش در این مرحله دیگر قابل لغو نیست.", 400);
};

// موجودی سفارشی را که همین الان لغو شده برمی‌گرداند؛ لغو مشتری و لغو
// ادمین هر دو از همین‌جا می‌گذرند.
const releaseCancelledStock = async (cancelled) => {
  // فقط درخواستی که واقعاً وضعیت را عوض کرد به اینجا می‌رسد، پس
  // موجودی دقیقاً یک بار برمی‌گردد — حتی اگر کاربر همزمان چند بار
  // دکمه لغو را بزند.
  //
  // orderRepository.cancel عمداً populate نمی‌کند، پس اینجا
  // item.product هنوز همان ObjectId خام است — حتی برای آیتمی که
  // محصولش بعداً حذف شده. اگر اینجا از سند populate‌شده استفاده
  // می‌شد، برای چنین آیتمی item.product می‌شد null و موجودی‌اش هرگز
  // برنمی‌گشت، بدون این‌که هیچ خطایی گزارش شود.
  await releaseStock(
    cancelled.items.map((item) => ({
      product: item.product,
      quantity: item.quantity,
    })),
  );
};

const cancel = async (id, userId) => {
  const cancelled = await orderRepository.cancel(id, userId);

  if (!cancelled) {
    return explainCancelFailure(
      await orderRepository.findByIdAndUser(id, userId),
    );
  }

  await releaseCancelledStock(cancelled);

  return await cancelled.populate("items.product");
};

// فقط ادمین (روت پشت adminMiddleware است): لغو سفارش هر کاربری، با همان
// محدودیت مشتری. سفارش ارسال‌شده در انبار نیست، پس لغوش موجودی را
// اشتباه بالا می‌برد؛ مرجوعی فرایند جداگانه‌ای می‌خواهد.
const cancelAsAdmin = async (id) => {
  const cancelled = await orderRepository.cancelAsAdmin(id);

  if (!cancelled) {
    return explainCancelFailure(await orderRepository.findById(id));
  }

  await releaseCancelledStock(cancelled);

  return await cancelled.populate("user", "name phone");
};

// چرا تغییر وضعیت ناموفق بوده را مشخص می‌کند (فقط در مسیر خطا).
const explainStatusFailure = async (id, status) => {
  const order = await orderRepository.findById(id);

  if (!order) {
    throw new AppError("سفارش مورد نظر یافت نشد.", 404);
  }

  if (order.status === status) {
    throw new AppError("سفارش از قبل در همین وضعیت است.", 400);
  }

  throw new AppError(
    "تغییر سفارش از وضعیت فعلی به این وضعیت مجاز نیست.",
    400,
  );
};

// فقط ادمین (روت پشت adminMiddleware است): سفارش را یک مرحله جلو می‌برد.
//
// در پرداخت در محل، پول هنگام تحویل گرفته می‌شود، پس ثبت تحویل یعنی
// سفارش پرداخت شده است.
const updateStatus = async (id, status) => {
  const order = await orderRepository.updateStatus(id, {
    from: REQUIRED_STATUS[status],
    to: status,
    settleCash: status === "delivered",
  });

  return order ?? (await explainStatusFailure(id, status));
};

export default {
  getAll,
  getAllForAdmin,
  getById,
  create,
  cancel,
  cancelAsAdmin,
  updateStatus,
};
