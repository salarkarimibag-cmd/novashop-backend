import express from "express";

import authController from "../controllers/auth.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { authLimiter } from "../middlewares/rateLimit.middleware.js";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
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

export default router;
