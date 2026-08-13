import express from "express";

import cartController from "../controllers/cart.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  addToCartSchema,
  productIdParamSchema,
} from "../validations/cart.validation.js";

const router = express.Router();

router.use(authMiddleware);

// دریافت سبد
router.get("/", cartController.getCart);

// تعداد
router.get("/count", cartController.getCartCount);

// افزودن
router.post("/add", validate(addToCartSchema), cartController.addToCart);

// پاک کردن کامل — باید قبل از /:productId بیاید
router.delete("/clear", cartController.clearCart);

// افزایش
router.patch(
  "/increase/:productId",
  validate(productIdParamSchema, "params"),
  cartController.increaseQuantity,
);

// کاهش
router.patch(
  "/decrease/:productId",
  validate(productIdParamSchema, "params"),
  cartController.decreaseQuantity,
);

// حذف محصول
router.delete(
  "/:productId",
  validate(productIdParamSchema, "params"),
  cartController.removeItem,
);

export default router;
