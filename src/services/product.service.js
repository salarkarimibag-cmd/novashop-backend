import productRepository from "../repositories/product.repository.js";
import AppError from "../utils/AppError.js";
import { generateSlug } from "../utils/slug.js";

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 60;
const ALLOWED_SORTS = ["newest", "price_asc", "price_desc", "rating"];

// عدد صحیح مثبت، وگرنه مقدار پیش‌فرض
const toPositiveInt = (value, fallback) => {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

// عدد غیرمنفی، وگرنه undefined (یعنی فیلتر اعمال نشود)
const toPrice = (value) => {
  if (value === undefined || value === "") return undefined;

  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

// "Nike,Adidas" یا ["Nike","Adidas"] را به آرایه تمیز تبدیل می‌کند
// و هر ورودی غیرمعتبری (مثل object) را دور می‌ریزد
const toList = (value) => {
  if (Array.isArray(value)) {
    return value.flatMap(toList);
  }

  if (typeof value !== "string") {
    return [];
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

const getProducts = async (query = {}) => {
  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT);
  const sort = ALLOWED_SORTS.includes(query.sort) ? query.sort : "newest";

  const { items, total } = await productRepository.findManyWithCount({
    brands: toList(query.brand),
    categories: toList(query.category),
    search: typeof query.search === "string" ? query.search.trim() : "",
    minPrice: toPrice(query.minPrice),
    maxPrice: toPrice(query.maxPrice),
    onlyDiscounted: query.discount === "true",
    onlyFeatured: query.featured === "true",
    sort,
    skip: (page - 1) * limit,
    limit,
  });

  return {
    products: items,
    total,
    page,
    pages: Math.ceil(total / limit),
  };
};

// برای فهرست‌های ویژه‌ی صفحه‌ی اول (featured/discounts/newest): بدون
// صفحه‌بندی، پس getProducts (که total/pages هم حساب می‌کند) اینجا
// مصرف اضافه است — productRepository.findMany فقط همان چیزی را که
// این فهرست‌ها واقعاً استفاده می‌کنند برمی‌گرداند.
const getSpecialList = async ({ onlyFeatured = false, onlyDiscounted = false, sort = "newest", limit }) => {
  return await productRepository.findMany({
    onlyFeatured,
    onlyDiscounted,
    sort,
    limit,
  });
};

const getProductById = async (id) => {
  const product = await productRepository.findById(id);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  return product;
};

const getBrands = async () => {
  return await productRepository.distinctValues("brand");
};

const getCategories = async () => {
  return await productRepository.distinctValues("category");
};

// data از productSchema می‌آید (src/validations/product.validation.js)،
// پس فیلد slug ندارد — اینجا تنها جای برنامه است (به‌جز اسکریپت seed)
// که یک محصول واقعاً ساخته می‌شود، پس تنها جایی هم هست که باید slug
// را تولید کند.
const createProduct = async (data) => {
  return await productRepository.create({
    ...data,
    slug: generateSlug(data.title),
  });
};

const updateProduct = async (id, data) => {
  const product = await productRepository.update(id, data);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  return product;
};

const removeProduct = async (id) => {
  const product = await productRepository.remove(id);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  return product;
};

export default {
  getProducts,
  getSpecialList,
  getProductById,
  getBrands,
  getCategories,
  createProduct,
  updateProduct,
  removeProduct,
};
