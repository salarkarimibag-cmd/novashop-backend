import express from "express";

import {
  getProducts,
  getProductById,
  getBrands,
  getCategories,
  getFeaturedProducts,
  getDiscountProducts,
  getNewestProducts,
} from "../controllers/product.controller.js";

const router = express.Router();

// لیست محصولات
router.get("/", getProducts);

// فیلترها
router.get("/brands", getBrands);

router.get("/categories", getCategories);

// صفحات ویژه
router.get("/featured", getFeaturedProducts);

router.get("/discounts", getDiscountProducts);

router.get("/newest", getNewestProducts);

// محصول تکی (همیشه آخر)
router.get("/:id", getProductById);

export default router;
