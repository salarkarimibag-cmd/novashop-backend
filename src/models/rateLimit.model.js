import mongoose from "mongoose";

// یک سند برای هر کاربر ناشناس، با کلیدی که express-rate-limit از IP می‌سازد
const rateLimitSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    hits: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

// ایندکس TTL: خود MongoDB سندهای منقضی را پاک می‌کند. این کار حدوداً هر
// ۶۰ ثانیه اجرا می‌شود، پس کوئری‌ها هم باید expiresAt را بررسی کنند.
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit = mongoose.model("RateLimit", rateLimitSchema);

export default RateLimit;
