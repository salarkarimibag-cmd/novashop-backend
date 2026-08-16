import express from "express";

import orderController from "../controllers/order.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { orderSchema } from "../validations/order.validation.js";

const router = express.Router();

// POST /api/checkout دقیقاً همان سفارشی را می‌سازد که POST /api/orders
// می‌سازد و فقط یک نام دیگر برای همان عملیات است.
//
// قبلاً checkout سرویس و کنترلر جداگانه داشت که همان بررسی‌های
// orderService را تکرار می‌کرد، ولی با کدهای خطای متفاوت (۴۰۳/۴۰۴
// به‌جای ۴۰۰). آن تفاوت هم دو رفتار متناقض برای یک کار می‌ساخت و هم
// فاش می‌کرد که یک شناسه آدرس وجود دارد ولی مال کاربر دیگری است.
//
// حالا هر دو مسیر به یک کنترلر می‌رسند، پس امکان واگرایی وجود ندارد.
router.post(
  "/",
  authMiddleware,
  validate(orderSchema),
  orderController.createOrder,
);

export default router;
