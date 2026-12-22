import express from "express";

import authMiddleware from "../middlewares/auth.middleware.js";
import adminMiddleware from "../middlewares/admin.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  orderSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from "../validations/order.validation.js";

import orderController from "../controllers/order.controller.js";

const router = express.Router();

// همه Route های سفارش نیاز به ورود کاربر دارند
router.use(authMiddleware);

// ایجاد سفارش
router.post("/", validate(orderSchema), orderController.createOrder);

// دریافت لیست سفارش‌های کاربر
router.get("/", orderController.getOrders);

// سفارش‌های همه‌ی کاربران، فقط ادمین. باید قبل از /:id بیاید، وگرنه
// Express کلمه‌ی admin را شناسه‌ی سفارش می‌گیرد و ۴۰۰ برمی‌گرداند.
router.get("/admin", adminMiddleware, orderController.getAllOrders);

// لغو سفارش — قبل از /:id بیاید تا با آن تداخل نکند
router.patch(
  "/:id/cancel",
  validate(orderIdParamSchema, "params"),
  orderController.cancelOrder,
);

// لغو سفارش هر کاربری، فقط ادمین. مسیر جدا از /cancel است تا آن مسیر
// همیشه شرط مالکیت داشته باشد، حتی وقتی ادمین صدایش می‌زند.
router.patch(
  "/:id/admin-cancel",
  adminMiddleware,
  validate(orderIdParamSchema, "params"),
  orderController.cancelOrderAsAdmin,
);

// تغییر وضعیت سفارش، فقط ادمین. اول پارامتر، بعد بدنه — همان ترتیب
// address.routes.js
router.patch(
  "/:id/status",
  adminMiddleware,
  validate(orderIdParamSchema, "params"),
  validate(updateOrderStatusSchema),
  orderController.updateOrderStatus,
);

// دریافت جزئیات یک سفارش
router.get(
  "/:id",
  validate(orderIdParamSchema, "params"),
  orderController.getOrderById,
);

export default router;
