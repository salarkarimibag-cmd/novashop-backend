import express from "express";

import checkoutController from "../controllers/checkout.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { orderSchema } from "../validations/order.validation.js";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  validate(orderSchema),
  checkoutController.createCheckout,
);

export default router;
