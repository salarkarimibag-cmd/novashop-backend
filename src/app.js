import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";

import productRoutes from "./routes/product.routes.js";
import authRoutes from "./routes/auth.routes.js";
import addressRoutes from "./routes/address.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import orderRoutes from "./routes/order.routes.js";
import checkoutRoutes from "./routes/checkout.routes.js";

import sanitizeBody from "./middlewares/sanitize.middleware.js";
import { apiLimiter } from "./middlewares/rateLimit.middleware.js";
import {
  notFoundHandler,
  errorHandler,
} from "./middlewares/error.middleware.js";

const app = express();

// در production باید CORS_ORIGIN ست شود؛ در غیر این صورت
// هر دامنه‌ای اجازه دسترسی دارد که فقط برای توسعه مناسب است
const allowedOrigins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// ترتیب middleware ها مهم است و از بالا به پایین اجرا می‌شوند
app.use(helmet());
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : true }));
app.use(compression());
app.use(express.json({ limit: "100kb" }));
app.use(sanitizeBody);
app.use(morgan("dev"));

app.use("/api", apiLimiter);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "NovaShop API is running 🚀",
  });
});

// Public routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);

// Protected modules
app.use("/api/addresses", addressRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/checkout", checkoutRoutes);

// 404 — باید بعد از همه Route ها و قبل از Error Handler باشد
app.use(notFoundHandler);

// Global Error Handler — همیشه آخرین middleware
app.use(errorHandler);

export default app;
