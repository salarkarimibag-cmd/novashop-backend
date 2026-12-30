import cartRepository from "../repositories/cart.repository.js";
import productRepository from "../repositories/product.repository.js";
import AppError from "../utils/AppError.js";
import { effectivePrice } from "../utils/price.js";

// آیتم‌هایی که محصولشان از دیتابیس حذف شده را دور می‌ریزد.
// populate برای محصول حذف‌شده مقدار null می‌گذارد، پس این آیتم‌ها با
// هیچ productId ای قابل تطبیق نیستند و از مسیر حذف عادی هرگز از سبد
// بیرون نمی‌روند.
//
// شناسه‌ی اصلی این آیتم‌ها را برمی‌گرداند تا همان‌ها در دیتابیس هم حذف
// شوند. populated() شناسه‌های قبل از populate را به ترتیب آیتم‌ها دارد.
// item?.product چون نسخه‌ی قبلی تعمیر گاهی آیتم null جا گذاشته است.
const pruneMissingProducts = (cart) => {
  const productIds = cart.populated("items.product") ?? [];

  const missingIds = productIds.filter(
    (_, index) => !cart.items[index]?.product,
  );

  if (missingIds.length > 0) {
    cart.items = cart.items.filter((item) => item?.product);
  }

  return missingIds;
};

// قیمت هر آیتم را با قیمت فعلی محصول هماهنگ می‌کند.
// قیمت داخل سبد یک عکس فوری از لحظه افزودن است و اگر قیمت محصول
// عوض شود بیات می‌ماند؛ در حالی که سفارش همیشه قیمت زنده را حساب
// می‌کند. بدون این تازه‌سازی، مبلغ سبد با مبلغ فاکتور فرق می‌کند.
//
// آیتم‌های یتیم قبل از این تابع پاک شده‌اند، پس item.product
// همیشه یک محصول populate شده است.
//
// قیمت‌های عوض‌شده را برمی‌گرداند تا همان‌ها در دیتابیس هم نوشته شوند.
const refreshPrices = (cart) => {
  const newPrices = [];

  for (const item of cart.items) {
    const currentPrice = effectivePrice(item.product);

    if (item.price !== currentPrice) {
      item.price = currentPrice;

      newPrices.push({ productId: item.product._id, price: currentPrice });
    }
  }

  return newPrices;
};

// تعمیر سبدِ خوانده‌شده: آیتم یتیم و قیمت بیات.
// فقط وقتی در دیتابیس می‌نویسد که واقعاً چیزی عوض شده باشد.
//
// cart در حافظه تعمیر می‌شود تا در پاسخ برود، ولی عمداً save نمی‌شود:
// save آیتم‌ها را با شماره‌ی ردیف یا یک‌جا می‌نویسد و اگر در این فاصله
// سفارشی ثبت یا آیتمی عوض شده باشد، آن را خراب می‌کند. به‌جایش فقط همان
// آیتم‌ها، با شناسه‌ی محصولشان، در دیتابیس عوض می‌شوند.
const healCart = async (cart) => {
  const missingIds = pruneMissingProducts(cart);
  const newPrices = refreshPrices(cart);

  if (missingIds.length > 0) {
    await cartRepository.dropMissingProducts(cart.user, missingIds);
  }

  if (newPrices.length > 0) {
    await cartRepository.updatePrices(cart.user, newPrices);
  }

  return cart;
};

// خواندن سبد موجود. اگر کاربر سبدی نداشته باشد null می‌دهد و
// چیزی نمی‌سازد.
const loadCart = async (userId) => {
  const cart = await cartRepository.findByUser(userId);

  return cart ? await healCart(cart) : null;
};

// دریافت Cart کاربر
const getCart = async (userId) => {
  const cart = await loadCart(userId);

  // یک درخواست GET نباید در دیتابیس بنویسد. اگر کاربر هنوز سبدی
  // نساخته، یک سبد خالیِ ذخیره‌نشده برمی‌گردانیم؛ سبد واقعی موقع
  // اولین افزودن محصول ساخته می‌شود.
  return cart ?? cartRepository.buildEmpty(userId);
};

// تلاش برای افزودن محصول، بدون اینکه فرض کند سبد از قبل وجود دارد.
// اگر هیچ مرحله‌ای نگیرد null برمی‌گرداند.
//
// ترتیب مراحل عمدی است: پرتکرارترین حالت (سبد هست و محصول هم در آن
// هست) با یک کوئری تمام می‌شود، و ساختن سبد فقط وقتی انجام می‌شود که
// واقعاً لازم باشد — نه در هر بار افزودن.
const addItemAtomically = async (userId, productId, quantity, product) => {
  const price = effectivePrice(product);

  // ۱: محصول از قبل در سبد است → افزایش اتمیک تا سقف موجودی
  const incremented = await cartRepository.incrementItemQuantity(
    userId,
    productId,
    quantity,
    product.stock,
  );

  if (incremented) return incremented;

  // ۲: سبد هست ولی این محصول در آن نیست
  const pushed = await cartRepository.pushItem(
    userId,
    productId,
    quantity,
    price,
  );

  if (pushed) return pushed;

  // ۳: احتمالاً کاربر هنوز هیچ سبدی ندارد؛ می‌سازیم و دوباره تلاش
  // می‌کنیم. نه populate لازم است نه healCart، چون سند نهایی را همان
  // عملیات بعدی برمی‌گرداند.
  await cartRepository.ensureExists(userId);

  const pushedAfterCreate = await cartRepository.pushItem(
    userId,
    productId,
    quantity,
    price,
  );

  if (pushedAfterCreate) return pushedAfterCreate;

  // ۴: سبد وجود داشت و درخواست دیگری بین مرحله ۱ و ۲ همین محصول را
  // اضافه کرده. اگر این هم نگیرد یعنی تعداد به سقف موجودی رسیده.
  return await cartRepository.incrementItemQuantity(
    userId,
    productId,
    quantity,
    product.stock,
  );
};

// افزودن محصول به Cart
const addToCart = async (userId, productId, quantity = 1) => {
  const product = await productRepository.findById(productId);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  if (product.stock < quantity) {
    throw new AppError("موجودی محصول کافی نیست", 400);
  }

  const cart = await addItemAtomically(userId, productId, quantity, product);

  if (!cart) {
    throw new AppError("تعداد انتخابی بیشتر از موجودی است", 400);
  }

  return await healCart(cart);
};

// چرا یک عملیات اتمیک ناموفق بوده را مشخص می‌کند.
// فقط در مسیر خطا صدا زده می‌شود، پس هزینه‌اش روی مسیر عادی صفر است.
//
// عمداً از loadCart استفاده نمی‌کند: این یک خواندنِ تشخیصی است، نه
// نقطه‌ای برای تعمیر سبد. loadCart از healCart عبور می‌کند که آیتمِ
// محصولِ حذف‌شده را از سبد پاک و ذخیره می‌کند — یعنی یک درخواستِ صرفاً
// «چرا شکست خورد» به‌صورت جانبی سبد کاربر را تغییر می‌داد. بدتر اینکه
// چون populate برای آن آیتم product را null می‌گذارد، مقایسه با
// productId هم هرگز برابر نمی‌شد، پس حتی بدون اثر جانبیِ حذف، جستجو
// باز هم آن آیتم را پیدا نمی‌کرد و پیام غلط
// «محصول داخل سبد نیست» برمی‌گشت — درحالی‌که دلیل واقعی چیز دیگری بود
// (مثلاً تعداد نمی‌تواند کمتر از ۱ شود). findRawItems مقدار خامِ
// items.product را می‌دهد (populate نشده)، پس این مقایسه حتی برای
// محصولِ حذف‌شده هم درست کار می‌کند.
const explainItemFailure = async (userId, productId, reason) => {
  const cart = await cartRepository.findRawItems(userId);

  if (!cart) {
    throw new AppError("سبد خرید وجود ندارد", 404);
  }

  const inCart = cart.items.some(
    (item) => item.product.toString() === productId,
  );

  if (!inCart) {
    throw new AppError("محصول داخل سبد نیست", 404);
  }

  throw reason;
};

// افزایش تعداد
const increaseQuantity = async (userId, productId) => {
  const product = await productRepository.findById(productId);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  const updated = await cartRepository.incrementItemQuantity(
    userId,
    productId,
    1,
    product.stock,
  );

  if (updated) return await healCart(updated);

  return await explainItemFailure(
    userId,
    productId,
    new AppError("موجودی محصول کافی نیست", 400),
  );
};

// کاهش تعداد
const decreaseQuantity = async (userId, productId) => {
  // شرط «تعداد بیشتر از ۱ باشد» داخل خود کوئری است، پس رسیدن به صفر
  // ممکن نیست. رسیدن به صفر یعنی حذف محصول، که endpoint خودش را دارد.
  const updated = await cartRepository.decrementItemQuantity(
    userId,
    productId,
  );

  if (updated) return await healCart(updated);

  return await explainItemFailure(
    userId,
    productId,
    new AppError(
      "تعداد نمی‌تواند کمتر از ۱ باشد. برای حذف محصول از گزینه حذف استفاده کنید",
      400,
    ),
  );
};

// حذف محصول
const removeItem = async (userId, productId) => {
  const cart = await cartRepository.pullItem(userId, productId);

  if (cart) return await healCart(cart);

  // مثل increase و decrease: عملیات روی چیزی که در سبد نیست ۴۰۴ است،
  // نه پاسخ موفقی که هیچ کاری نکرده
  return await explainItemFailure(
    userId,
    productId,
    new AppError("محصول داخل سبد نیست", 404),
  );
};

// پاک کردن Cart
const clearCart = async (userId) => {
  // findOneAndUpdate در یک رفت‌وبرگشت هم سبد را پیدا می‌کند هم خالی،
  // و اگر سبدی نباشد null می‌دهد. نیازی به loadCart نیست چون سبدِ
  // خالی نه آیتم یتیم دارد نه قیمتی برای تازه‌سازی.
  const cart = await cartRepository.clearCart(userId);

  if (!cart) {
    throw new AppError("سبد خرید وجود ندارد", 404);
  }

  return cart;
};

// تعداد آیتم‌های Cart
//
// عمداً از loadCart استفاده نمی‌کند: برای شمردن، نه به محصولات
// populate شده نیاز است نه به تعمیر سبد. در عوض ممکن است آیتمی که
// محصولش حذف شده هنوز در این عدد شمرده شود، تا وقتی خودِ سبد خوانده
// و تعمیر شود. برای یک نشانِ عددی، این معامله به‌صرفه است.
const getCartCount = async (userId) => {
  const cart = await cartRepository.findRawItems(userId);

  if (!cart) return 0;

  return cart.items.reduce((count, item) => count + item.quantity, 0);
};

export default {
  getCart,

  addToCart,

  increaseQuantity,

  decreaseQuantity,

  removeItem,

  clearCart,

  getCartCount,
};
