import express from "express";

import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  orderSchema,
  orderIdParamSchema,
} from "../validations/order.validation.js";

import {
  createOrder,
  getOrders,
  getOrderById,
} from "../controllers/order.controller.js";

const router = express.Router();

// همه Route های سفارش نیاز به ورود کاربر دارند
router.use(authMiddleware);

// ایجاد سفارش
router.post("/", validate(orderSchema), createOrder);

// دریافت لیست سفارش‌های کاربر
router.get("/", getOrders);

// دریافت جزئیات یک سفارش
router.get("/:id", validate(orderIdParamSchema, "params"), getOrderById);

export default router;
