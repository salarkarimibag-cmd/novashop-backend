import Cart from "../models/cart.model.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";

// پیدا کردن سبد خرید کاربر
const findByUser = async (userId) => {
  return await Cart.findOne({
    user: userId,
  }).populate("items.product");
};

// تضمین می‌کند کاربر یک سند سبد دارد؛ اگر نداشته باشد می‌سازد.
//
// عملیات اتمیک آیتم‌ها (پایین همین فایل) روی سبدِ موجود کار می‌کنند،
// پس قبل از آن‌ها باید مطمئن شویم سبد وجود دارد.
//
// الگوی «اول بخوان، اگر نبود بساز» بین خواندن و نوشتن یک شکاف دارد که
// دو درخواست همزمان از یک کاربر می‌توانند هر دو داخلش بیفتند و هر دو
// تصمیم به ساختن بگیرند. چون user روی Cart یکتاست، دومی با خطای 11000
// شکست می‌خورد و کاربر پیام بی‌ربط «user تکراری است» می‌گیرد.
//
// upsert هر دو کار را در یک درخواست به مونگو انجام می‌دهد.
// $setOnInsert یعنی این مقادیر فقط هنگام ساختن نوشته شوند — اگر سبد
// از قبل وجود داشته باشد، محتوایش دست‌نخورده می‌ماند.
//
// عمداً populate ندارد: خروجی‌اش استفاده نمی‌شود و فقط وجودِ سند مهم
// است. سند کامل را همان عملیات بعدی برمی‌گرداند.
const ensureExists = async (userId) => {
  try {
    return await Cart.findOneAndUpdate(
      { user: userId },
      {
        $setOnInsert: {
          user: userId,
          items: [],
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      },
    );
  } catch (error) {
    // خود upsert هم در حالت کاملاً همزمان می‌تواند 11000 بدهد
    // (رفتار شناخته‌شده مونگو). در آن حالت رقیب سبد را ساخته است،
    // یعنی هدف این تابع محقق شده و کاری لازم نیست.
    if (isDuplicateKeyError(error)) {
      return null;
    }

    throw error;
  }
};

// آیتم‌های خامِ سبد (product همان ObjectId ذخیره‌شده، نه populate شده)
// بدون بقیه فیلدها.
//
// دو مصرف‌کننده دارد: GET /api/cart/count در هر بارگذاری صفحه صدا زده
// می‌شود (نشانِ کنار آیکن سبد)، پس خواندن کل سبد و populate کردن همه
// محصولات — که یک کوئری جداگانه به کالکشن محصولات است — برای شمردن
// گران است. explainItemFailure هم برای پیدا کردن آیتم به همین شناسه
// خام نیاز دارد: اگر populate می‌شد، آیتمی که محصولش حذف شده
// product: null می‌گرفت و دیگر با هیچ productId قابل تطبیق نبود.
// lean() هم سند Mongoose نمی‌سازد و آبجکت ساده برمی‌گرداند.
const findRawItems = async (userId) => {
  return await Cart.findOne({ user: userId })
    .select("items.product items.quantity")
    .lean();
};

// یک سند سبدِ خالی که در دیتابیس ذخیره نشده است.
//
// برای پاسخ به GET وقتی کاربر هنوز هیچ سبدی نساخته. سند Mongoose است
// نه آبجکت ساده، تا شکل خروجی (شامل virtual های itemsCount و id)
// دقیقاً همان سبد واقعی باشد.
const buildEmpty = (userId) => {
  return new Cart({
    user: userId,
    items: [],
  });
};

// ---------------------------------------------------------------
// عملیات اتمیک روی آیتم‌های سبد.
//
// همه اینها به‌جای «بخوان، در حافظه عوض کن، بنویس» کار را در یک
// دستور به مونگو می‌سپارند. آن الگو بین خواندن و نوشتن یک شکاف
// دارد که دو درخواست همزمان می‌توانند داخلش بیفتند و تغییر
// یکدیگر را پاک کنند (lost update).
//
// هر کدام اگر شرطشان برقرار نباشد null برمی‌گردانند؛ تفسیر این
// null کار لایه سرویس است.
// ---------------------------------------------------------------

// findOneAndUpdate + populate("items.product") مشترکِ همه‌ی عملیات
// پایین همین بخش. هرکدام فقط filter/update/returnDocument خودشان را
// دارند؛ خودِ الگوی «آپدیت اتمیک بعد پر کردن محصول» یک‌بار همین‌جا
// نوشته شده تا هر تغییری در شکل populate (مثلاً افزودن select) فقط
// یک‌جا لازم باشد، نه در هر تابع جداگانه.
const updateCart = async (filter, update, returnDocument = "after") => {
  return await Cart.findOneAndUpdate(filter, update, {
    returnDocument,
  }).populate("items.product");
};

// افزایش تعداد یک آیتم موجود، به شرط اینکه از سقف عبور نکند.
//
// $elemMatch لازم است: اگر شرط‌ها را جدا بنویسیم
// ({ "items.product": x, "items.quantity": {...} })، مونگو اجازه
// می‌دهد هر شرط با یک آیتم *متفاوت* برقرار شود. $elemMatch اجبار
// می‌کند هر دو شرط روی یک آیتم صدق کنند — و همان آیتم است که
// عملگر موقعیتی $ به آن اشاره می‌کند.
const incrementItemQuantity = async (
  userId,
  productId,
  amount,
  maxQuantity,
) => {
  return await updateCart(
    {
      user: userId,
      items: {
        $elemMatch: {
          product: productId,
          quantity: { $lte: maxQuantity - amount },
        },
      },
    },
    {
      $inc: { "items.$.quantity": amount },
    },
  );
};

// کاهش یک واحد، فقط تا وقتی تعداد بیشتر از ۱ است.
// رسیدن به صفر یعنی حذف، که مسیر جداگانه خودش را دارد.
const decrementItemQuantity = async (userId, productId) => {
  return await updateCart(
    {
      user: userId,
      items: {
        $elemMatch: {
          product: productId,
          quantity: { $gt: 1 },
        },
      },
    },
    {
      $inc: { "items.$.quantity": -1 },
    },
  );
};

// افزودن آیتم جدید، فقط اگر محصول از قبل در سبد نباشد.
// شرط $ne جلوی ساخته شدن دو ردیف از یک محصول را می‌گیرد وقتی دو
// درخواست همزمان هر دو تصمیم به افزودن بگیرند.
const pushItem = async (userId, productId, quantity, price) => {
  return await updateCart(
    {
      user: userId,
      "items.product": { $ne: productId },
    },
    {
      $push: {
        items: { product: productId, quantity, price },
      },
    },
  );
};

// حذف آیتم از سبد. $pull خودش اتمیک است.
//
// شرط "items.product" لازم است: بدون آن، حذف محصولی که در سبد نیست
// هم سند را match می‌کرد و پاسخ موفق می‌گرفت، در حالی که هیچ چیزی
// حذف نشده بود. با این شرط، null یعنی «یا سبدی نیست یا این محصول
// در آن نیست» — همان تفکیکی که سرویس انجام می‌دهد.
//
// فیلتر روی مقدار خامِ داخل دیتابیس اجرا می‌شود نه روی نتیجه
// populate، پس آیتمی که محصولش حذف شده هم با همین مسیر پاک می‌شود.
const pullItem = async (userId, productId) => {
  return await updateCart(
    {
      user: userId,
      "items.product": productId,
    },
    {
      $pull: { items: { product: productId } },
    },
  );
};

// سبد را برای تبدیل شدن به سفارش «تصاحب» می‌کند: در یک عملیات اتمیک
// خالی‌اش می‌کند و محتوای *قبل از خالی شدن* را برمی‌گرداند.
//
// بدون این، ثبت سفارش الگوی «بخوان، کار کن، خالی کن» داشت و بین
// خواندن سبد و خالی کردنش یک پنجره بزرگ (رزرو موجودی + ساخت سفارش)
// باز بود. پنج درخواست همزمان — مثلاً دابل‌کلیک روی دکمه پرداخت —
// همه سبد پر را می‌دیدند و پنج سفارش جدا می‌ساختند؛ کاربر پنج برابر
// بدهکار می‌شد و موجودی پنج برابر کم.
//
// شرط "items.0" یعنی «حداقل یک آیتم داشته باشد»، پس سبد خالی اصلاً
// match نمی‌شود و درخواست دوم null می‌گیرد.
//
// تنها فراخوانیِ updateCart که returnDocument را صریح "before" می‌دهد:
// محتوای سبد *قبل از* خالی شدن لازم است، نه بعدش.
const claimForOrder = async (userId) => {
  return await updateCart(
    {
      user: userId,
      "items.0": { $exists: true },
    },
    {
      $set: { items: [] },
    },
    "before",
  );
};

// برگرداندن آیتم‌های تصاحب‌شده، وقتی ثبت سفارش نیمه‌کاره شکست بخورد.
//
// عمداً $set است نه $push: اگر کاربر در همان چند میلی‌ثانیه چیزی به
// سبد اضافه کرده باشد، $push دو ردیف از یک محصول می‌ساخت و قرارداد
// «هر محصول یک ردیف» را می‌شکست. با $set حداکثر یک افزودنِ همزمان
// از دست می‌رود، ولی سبد اصلی کاربر سالم برمی‌گردد.
const restoreItems = async (userId, items) => {
  return await Cart.findOneAndUpdate(
    { user: userId },
    { $set: { items } },
    { returnDocument: "after" },
  );
};

// آیتم‌هایی را که محصولشان حذف شده از سبد برمی‌دارد.
//
// فقط شناسه‌های داده‌شده حذف می‌شوند، نه «هر چه محصولش پیدا نشد»: محصولی
// که همین حالا به سبد اضافه شده در این فهرست نیست و دست نمی‌خورد.
//
// null در فهرست، آیتم‌های بدون محصول و آیتم‌های null را هم برمی‌دارد.
// $pull آیتم null را پیدا نمی‌کند، برای همین از $filter استفاده شده.
// Mongoose مقدارهای pipeline را تبدیل نمی‌کند، پس productIds باید
// ObjectId باشد نه رشته.
const dropMissingProducts = async (userId, productIds) => {
  return await Cart.updateOne(
    { user: userId },
    [
      {
        $set: {
          items: {
            $filter: {
              input: "$items",
              as: "item",
              cond: {
                $not: {
                  $in: [
                    { $ifNull: ["$$item.product", null] },
                    [null, ...productIds],
                  ],
                },
              },
            },
          },
        },
      },
    ],
    { updatePipeline: true },
  );
};

// قیمت آیتم‌ها را به‌روز می‌کند. هر آیتم با شناسه‌ی محصولش پیدا می‌شود، نه
// با شماره‌ی ردیف؛ اگر دیگر در سبد نباشد، چیزی نوشته نمی‌شود.
const updatePrices = async (userId, prices) => {
  return await Cart.bulkWrite(
    prices.map(({ productId, price }) => ({
      updateOne: {
        filter: { user: userId, "items.product": productId },
        update: { $set: { "items.$.price": price } },
      },
    })),
  );
};

// خالی کردن سبد خرید
const clearCart = async (userId) => {
  return await updateCart({ user: userId }, { items: [] });
};

export default {
  findByUser,
  findRawItems,
  ensureExists,
  buildEmpty,
  claimForOrder,
  restoreItems,
  dropMissingProducts,
  updatePrices,
  clearCart,
  incrementItemQuantity,
  decrementItemQuantity,
  pushItem,
  pullItem,
};
