import express from "express";

import validate from "../middlewares/validate.middleware.js";
import {
  productIdParamSchema,
  productSchema,
} from "../validations/product.validation.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import adminMiddleware from "../middlewares/admin.middleware.js";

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

// مسیرهای نوشتن، فقط ادمین. per-route نه router.use، چون بقیه‌ی این
// روتر (لیست/جزئیات محصول) باید عمومی بماند — همان الگویی که
// checkout.routes.js برای auth per-route استفاده می‌کند.
router.post(
  "/",
  authMiddleware,
  adminMiddleware,
  validate(productSchema),
  productController.createProduct,
);

// ترتیب مهم است: اول پارامتر، بعد بدنه — تا شناسه نامعتبر قبل از
// اعتبارسنجی بدنه رد شود (همان قرارداد address.routes.js)
router.put(
  "/:id",
  authMiddleware,
  adminMiddleware,
  validate(productIdParamSchema, "params"),
  validate(productSchema),
  productController.updateProduct,
);

router.delete(
  "/:id",
  authMiddleware,
  adminMiddleware,
  validate(productIdParamSchema, "params"),
  productController.removeProduct,
);

export default router;
