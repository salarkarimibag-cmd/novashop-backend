import productService from "../services/product.service.js";

const SPECIAL_LIST_LIMIT = 8;

// GET /api/products
const getProducts = async (req, res, next) => {
  try {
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
  } catch (error) {
    next(error);
  }
};

// GET /api/products/:id
const getProductById = async (req, res, next) => {
  try {
    const product = await productService.getProductById(req.params.id);

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/products/brands
const getBrands = async (req, res, next) => {
  try {
    const brands = await productService.getBrands();

    res.status(200).json({
      success: true,
      count: brands.length,
      brands,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/products/categories
const getCategories = async (req, res, next) => {
  try {
    const categories = await productService.getCategories();

    res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/products/featured
const getFeaturedProducts = async (req, res, next) => {
  try {
    const products = await productService.getSpecialList({
      onlyFeatured: true,
      limit: SPECIAL_LIST_LIMIT,
    });

    res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/products/discounts
const getDiscountProducts = async (req, res, next) => {
  try {
    const products = await productService.getSpecialList({
      onlyDiscounted: true,
      limit: SPECIAL_LIST_LIMIT,
    });

    res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/products/newest
const getNewestProducts = async (req, res, next) => {
  try {
    const products = await productService.getSpecialList({
      sort: "newest",
      limit: SPECIAL_LIST_LIMIT,
    });

    res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/products (ادمین)
const createProduct = async (req, res, next) => {
  try {
    const product = await productService.createProduct(req.body);

    res.status(201).json({
      success: true,
      message: "محصول با موفقیت ایجاد شد",
      product,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/products/:id (ادمین)
const updateProduct = async (req, res, next) => {
  try {
    const product = await productService.updateProduct(
      req.params.id,
      req.body,
    );

    res.status(200).json({
      success: true,
      message: "محصول با موفقیت ویرایش شد",
      product,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/products/:id (ادمین)
const removeProduct = async (req, res, next) => {
  try {
    await productService.removeProduct(req.params.id);

    res.status(200).json({
      success: true,
      message: "محصول با موفقیت حذف شد",
    });
  } catch (error) {
    next(error);
  }
};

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
