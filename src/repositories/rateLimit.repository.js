import RateLimit from "../models/rateLimit.model.js";

// شمردن و شروع پنجره‌ی تازه در یک کوئری انجام می‌شود تا درخواست‌های
// هم‌زمان، حتی از چند نسخه‌ی برنامه، همدیگر را بازنویسی نکنند. اگر دو
// درخواست با هم سند را بسازند، خود MongoDB دومی را دوباره اجرا می‌کند،
// چون فیلتر فقط برابری روی _id است؛ پس خطای 11000 به اینجا نمی‌رسد.
const increment = async (key, windowMs) => {
  const now = new Date();
  const isActive = { $gt: ["$expiresAt", now] };

  return await RateLimit.findOneAndUpdate(
    { _id: key },
    [
      {
        $set: {
          hits: { $cond: [isActive, { $add: ["$hits", 1] }, 1] },
          expiresAt: {
            $cond: [isActive, "$expiresAt", new Date(now.getTime() + windowMs)],
          },
        },
      },
    ],
    { upsert: true, returnDocument: "after", updatePipeline: true },
  ).lean();
};

const decrement = async (key) => {
  await RateLimit.updateOne(
    { _id: key, hits: { $gt: 0 }, expiresAt: { $gt: new Date() } },
    { $inc: { hits: -1 } },
  );
};

const remove = async (key) => {
  await RateLimit.deleteOne({ _id: key });
};

export default {
  increment,
  decrement,
  remove,
};
