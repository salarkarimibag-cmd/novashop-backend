import productRepository from "../repositories/product.repository.js";
import AppError from "../utils/AppError.js";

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

export default {
  getProducts,
  getProductById,
  getBrands,
  getCategories,
};
