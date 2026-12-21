import Product from "../models/product.model.js";

// کاراکترهای خاص regex را بی‌اثر می‌کند تا ورودی کاربر
// به عنوان الگوی regex اجرا نشود
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ساخت شرط جستجوی MongoDB از روی گزینه‌های دامنه
const buildFilter = ({
  brands = [],
  categories = [],
  search = "",
  minPrice,
  maxPrice,
  onlyDiscounted = false,
  onlyFeatured = false,
}) => {
  const filter = {};

  if (brands.length) {
    filter.brand = { $in: brands };
  }

  if (categories.length) {
    filter.category = { $in: categories };
  }

  if (onlyDiscounted) {
    filter.discountPrice = { $ne: null };
  }

  if (onlyFeatured) {
    filter.isFeatured = true;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");

    filter.$or = [
      { title: pattern },
      { brand: pattern },
      { category: pattern },
    ];
  }

  // فیلتر قیمت روی «قیمت نهایی» انجام می‌شود:
  // اگر discountPrice داشته باشد همان، وگرنه price
  if (minPrice !== undefined || maxPrice !== undefined) {
    const effectivePrice = { $ifNull: ["$discountPrice", "$price"] };
    const conditions = [];

    if (minPrice !== undefined) {
      conditions.push({ $gte: [effectivePrice, minPrice] });
    }

    if (maxPrice !== undefined) {
      conditions.push({ $lte: [effectivePrice, maxPrice] });
    }

    filter.$expr = { $and: conditions };
  }

  return filter;
};

// مرتب‌سازی‌هایی که روی یک فیلد ذخیره‌شده‌اند و find().sort() با ایندکس
// انجامشان می‌دهد.
const SORT_MAP = {
  newest: { createdAt: -1 },
  rating: { rating: -1 },
};

// مرتب‌سازی قیمت روی «قیمت نهایی» است (همان قیمتی که کاربر می‌پردازد)،
// نه price خام: محصول ۱۰ میلیونی با تخفیف ۷ میلیون باید قبل از محصول
// ۸ میلیونی بی‌تخفیف بیاید. این مقدار در سند ذخیره نشده و find().sort()
// نمی‌تواند روی عبارت محاسبه‌شده مرتب کند، پس از aggregate استفاده می‌شود.
// _id دومین کلید است تا محصولات هم‌قیمت همیشه ترتیب ثابتی داشته باشند؛
// وگرنه یک محصول می‌تواند در دو صفحه تکرار شود یا از هر دو جا بیفتد.
const PRICE_SORT_MAP = {
  price_asc: { effectivePrice: 1, _id: 1 },
  price_desc: { effectivePrice: -1, _id: 1 },
};

// همان فرمول effectivePrice در src/utils/price.js، به زبان MongoDB
const EFFECTIVE_PRICE_EXPR = { $ifNull: ["$discountPrice", "$price"] };

const findSorted = async (filter, { sort, skip = 0, limit }) => {
  const priceSort = PRICE_SORT_MAP[sort];

  if (!priceSort) {
    return await Product.find(filter)
      .sort(SORT_MAP[sort] ?? SORT_MAP.newest)
      .skip(skip)
      .limit(limit);
  }

  const docs = await Product.aggregate([
    { $match: filter },
    { $addFields: { effectivePrice: EFFECTIVE_PRICE_EXPR } },
    { $sort: priceSort },
    { $skip: skip },
    { $limit: limit },
    { $project: { effectivePrice: 0 } },
  ]).allowDiskUse(true);

  // aggregate آبجکت ساده برمی‌گرداند، نه سند Mongoose؛ hydrate آن‌ها را
  // سند می‌کند تا خروجی JSON دقیقاً مثل شاخه‌ی find باشد.
  return docs.map((doc) => Product.hydrate(doc));
};

// لیست محصولات به همراه تعداد کل (برای صفحه‌بندی)
const findManyWithCount = async (options) => {
  const filter = buildFilter(options);

  // هر دو کوئری همزمان اجرا می‌شوند، نه پشت سر هم
  const [items, total] = await Promise.all([
    findSorted(filter, options),
    Product.countDocuments(filter),
  ]);

  return { items, total };
};

// لیست محصولات بدون شمارش کل — برای فهرست‌های ویژه (featured/discounts/
// newest) که صفحه‌بندی ندارند و total را هیچ‌وقت مصرف نمی‌کنند.
// findManyWithCount برای همین مصرف‌کننده‌ها یک countDocuments اضافه
// اجرا می‌کرد که نتیجه‌اش همیشه دور ریخته می‌شد؛ روی discounts که
// فیلترش { discountPrice: { $ne: null } } است (عمداً بدون ایندکس، طبق
// توضیح بالا)، آن count دورریز یعنی یک full collection scan اضافه در
// هر بار لود صفحه‌ی اول.
const findMany = async (options) => {
  return await findSorted(buildFilter(options), options);
};

const findById = async (id) => {
  return await Product.findById(id);
};

// مقادیر یکتای یک فیلد (برای ساخت لیست برندها و دسته‌ها)
const distinctValues = async (field) => {
  return await Product.distinct(field);
};

// کم کردن موجودی به صورت اتمیک.
// شرط stock >= quantity داخل خود کوئری است، پس بین «بررسی» و
// «کم کردن» هیچ فاصله‌ای وجود ندارد که درخواست دیگری وسطش بیفتد.
// اگر موجودی کافی نباشد هیچ سندی آپدیت نمی‌شود و null برمی‌گردد.
const decreaseStock = async (productId, quantity) => {
  return await Product.findOneAndUpdate(
    {
      _id: productId,
      stock: { $gte: quantity },
    },
    {
      $inc: { stock: -quantity },
    },
    {
      returnDocument: "after",
    },
  );
};

// برگرداندن موجودی (برای وقتی که ثبت سفارش نیمه‌کاره شکست بخورد)
const increaseStock = async (productId, quantity) => {
  return await Product.findByIdAndUpdate(productId, {
    $inc: { stock: quantity },
  });
};

const create = async (data) => {
  return await Product.create(data);
};

// slug عمداً هرچه data باشد دست‌نخورده می‌ماند: data از productSchema
// می‌آید که اصلاً فیلد slug ندارد (src/validations/product.validation.js)،
// پس این findByIdAndUpdate هیچ‌وقت آن را عوض نمی‌کند — یعنی slug یک
// آدرس ثابت می‌ماند، حتی وقتی عنوان محصول بعداً ویرایش شود.
const update = async (id, data) => {
  return await Product.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  });
};

const remove = async (id) => {
  return await Product.findByIdAndDelete(id);
};

export default {
  findManyWithCount,
  findMany,
  findById,
  distinctValues,
  decreaseStock,
  increaseStock,
  create,
  update,
  remove,
};
