import express from "express";

import authController from "../controllers/auth.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import adminMiddleware from "../middlewares/admin.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { authLimiter } from "../middlewares/rateLimit.middleware.js";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  userIdParamSchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
} from "../validations/auth.validation.js";

const router = express.Router();

router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  authController.register,
);

router.post(
  "/login",
  authLimiter,
  validate(loginSchema),
  authController.login,
);

router.get("/profile", authMiddleware, authController.profile);

router.put(
  "/profile",
  authMiddleware,
  validate(updateProfileSchema),
  authController.updateProfile,
);

// authLimiter بعد از authMiddleware است تا فقط حدس رمز شمرده شود، نه
// درخواستی که توکنش منقضی شده
router.put(
  "/password",
  authMiddleware,
  authLimiter,
  validate(changePasswordSchema),
  authController.changePassword,
);

// فقط ادمین — همان الگوی per-route که product.routes.js برای
// مسیرهای نوشتن استفاده می‌کند
router.get("/users", authMiddleware, adminMiddleware, authController.getUsers);

// ترتیب اعتبارسنجی مثل product.routes.js: اول پارامتر، بعد بدنه — تا
// شناسه‌ی نامعتبر قبل از اعتبارسنجی بدنه رد شود
router.patch(
  "/users/:id/status",
  authMiddleware,
  adminMiddleware,
  validate(userIdParamSchema, "params"),
  validate(updateUserStatusSchema),
  authController.updateUserStatus,
);

router.patch(
  "/users/:id/role",
  authMiddleware,
  adminMiddleware,
  validate(userIdParamSchema, "params"),
  validate(updateUserRoleSchema),
  authController.updateUserRole,
);

// POST، نه PATCH: هر بار صدا زدنش یک رمز تازه می‌سازد
router.post(
  "/users/:id/temporary-password",
  authMiddleware,
  adminMiddleware,
  validate(userIdParamSchema, "params"),
  authController.setTemporaryPassword,
);

export default router;
