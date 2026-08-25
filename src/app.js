import express from "express";
import mongoose from "mongoose";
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

// تعداد پروکسی‌های قابل اعتماد جلوی برنامه (nginx، لیارا، Vercel و ...).
// پشت پروکسی، آدرس IP که Express می‌بیند آدرس پروکسی است نه کاربر، پس
// rate limit همه کاربران را یک نفر می‌شمارد و عملاً بی‌اثر می‌شود.
//
// پیش‌فرض خاموش است و این عمدی است: اگر برنامه مستقیم در معرض اینترنت
// باشد و ما به X-Forwarded-For اعتماد کنیم، هر کسی می‌تواند آن هدر را
// خودش بفرستد و با هر درخواست یک IP جعلی جدید بسازد — یعنی rate limit
// را کامل دور بزند. پس فقط جایی روشن شود که واقعاً پروکسی وجود دارد.
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY) || 0;

if (TRUST_PROXY_HOPS > 0) {
  app.set("trust proxy", TRUST_PROXY_HOPS);
}

// ترتیب middleware ها مهم است و از بالا به پایین اجرا می‌شوند
app.use(helmet());
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : true }));
app.use(compression());
app.use(express.json({ limit: "100kb" }));
app.use(sanitizeBody);
// فرمت "dev" رنگی و برای خواندن روی ترمینال توسعه طراحی شده؛ روی
// production که لاگ‌ها معمولاً فایل/سرویس جمع‌آوری می‌شوند، "combined"
// (فرمت استاندارد Apache) خط‌به‌خط و بدون رنگ‌بندی خواناتر است.
app.use(
  morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"),
);

app.use("/api", apiLimiter);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "NovaShop API is running 🚀",
  });
});

// جدا از "/": آن فقط یعنی «پروسه‌ی Node بالاست»، این یعنی «اتصال
// دیتابیس هم برقرار است». readyState === 1 یعنی connected؛ بدون این
// بررسی، یک پلتفرم PaaS که فقط "/" را پروب می‌کند، حتی وقتی MongoDB
// قطع است هم اپ را healthy می‌بیند.
app.get("/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;

  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    db: dbConnected ? "connected" : "disconnected",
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
