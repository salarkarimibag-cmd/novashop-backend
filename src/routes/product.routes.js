import express from "express";

import validate from "../middlewares/validate.middleware.js";
import { productIdParamSchema } from "../validations/product.validation.js";

import productController from "../controllers/product.controller.js";

const router = express.Router();

// لیست محصولات
router.get("/", productController.getProducts);

// فیلترها
router.get("/brands", productController.getBrands);

router.get("/categories", productController.getCategories);

// صفحات ویژه
router.get("/featured", productController.getFeaturedProducts);

router.get("/discounts", productController.getDiscountProducts);

router.get("/newest", productController.getNewestProducts);

// محصول تکی (همیشه آخر)
router.get(
  "/:id",
  validate(productIdParamSchema, "params"),
  productController.getProductById,
);

export default router;
