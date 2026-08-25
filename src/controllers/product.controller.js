import productService from "../services/product.service.js";
import asyncHandler from "../middlewares/asyncHandler.middleware.js";

const SPECIAL_LIST_LIMIT = 8;

// GET /api/products
const getProducts = asyncHandler(async (req, res) => {
  const { products, total, page, pages } = await productService.getProducts(
    req.query,
  );

  res.status(200).json({
    success: true,
    count: products.length,
    total,
    page,
    pages,
    products,
  });
});

// GET /api/products/:id
const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.params.id);

  res.status(200).json({
    success: true,
    product,
  });
});

// GET /api/products/brands
const getBrands = asyncHandler(async (req, res) => {
  const brands = await productService.getBrands();

  res.status(200).json({
    success: true,
    count: brands.length,
    brands,
  });
});

// GET /api/products/categories
const getCategories = asyncHandler(async (req, res) => {
  const categories = await productService.getCategories();

  res.status(200).json({
    success: true,
    count: categories.length,
    categories,
  });
});

// getFeaturedProducts/getDiscountProducts/getNewestProducts فقط در
// گزینه‌ای که به getSpecialList می‌دهند فرق دارند؛ خودِ صدا زدن سرویس و
// شکل پاسخ در هر سه یکی است. specialList این بخش مشترک را یک‌بار پیاده
// می‌کند و هر route handler را با یک تابع بستن‌شده روی گزینه‌های خودش
// می‌سازد.
const specialList = (options) =>
  asyncHandler(async (req, res) => {
    const products = await productService.getSpecialList({
      ...options,
      limit: SPECIAL_LIST_LIMIT,
    });

    res.status(200).json({
      success: true,
      products,
    });
  });

// GET /api/products/featured
const getFeaturedProducts = specialList({ onlyFeatured: true });

// GET /api/products/discounts
const getDiscountProducts = specialList({ onlyDiscounted: true });

// GET /api/products/newest
const getNewestProducts = specialList({ sort: "newest" });

// POST /api/products (ادمین)
const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);

  res.status(201).json({
    success: true,
    message: "محصول با موفقیت ایجاد شد",
    product,
  });
});

// PUT /api/products/:id (ادمین)
const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.params.id,
    req.body,
  );

  res.status(200).json({
    success: true,
    message: "محصول با موفقیت ویرایش شد",
    product,
  });
});

// DELETE /api/products/:id (ادمین)
const removeProduct = asyncHandler(async (req, res) => {
  await productService.removeProduct(req.params.id);

  res.status(200).json({
    success: true,
    message: "محصول با موفقیت حذف شد",
  });
});

export default {
  getProducts,
  getProductById,
  getBrands,
  getCategories,
  getFeaturedProducts,
  getDiscountProducts,
  getNewestProducts,
  createProduct,
  updateProduct,
  removeProduct,
};
