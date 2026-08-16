// اسکریپت تعمیر یک‌باره: حذف فیلد totalPrice از اسناد قدیمی سبد خرید.
//
// totalPrice زمانی یک فیلد ذخیره‌شده بود، ولی چون کاملاً از items
// قابل محاسبه است به virtual تبدیل شد (src/models/cart.model.js).
// اسنادی که قبل از آن تغییر نوشته شده‌اند هنوز مقدار ذخیره‌شده را
// دارند. چون دیگر در schema نیست، Mongoose نادیده‌اش می‌گیرد و
// virtual مقدار درست را می‌دهد — پس این داده صرفاً مرده است و
// هیچ اثری بر رفتار برنامه ندارد، فقط هر کسی که مستقیم به دیتابیس
// نگاه کند گیج می‌شود.
//
//   npm run fix:cart-totals -- --dry-run   فقط گزارش
//   npm run fix:cart-totals                اعمال

import "dotenv/config";

import Cart from "../models/cart.model.js";
import { runScript, isDryRun } from "./runScript.js";

const dropStoredCartTotals = async () => {
  // مستقیم روی collection کار می‌کنیم، نه از طریق مدل: فیلدی که
  // می‌خواهیم حذف کنیم دیگر در schema نیست و Mongoose آن را
  // در کوئری‌های معمولی نمی‌بیند.
  const stale = await Cart.collection
    .find({ totalPrice: { $exists: true } })
    .toArray();

  console.log(`سبدهای دارای totalPrice ذخیره‌شده: ${stale.length}`);

  if (stale.length === 0) {
    console.log("\nهیچ داده قدیمی‌ای پیدا نشد.");

    return;
  }

  // قبل از حذف مطمئن می‌شویم مقدار ذخیره‌شده با مقدار محاسبه‌شده
  // یکی است. اگر جایی فرق داشت یعنی آن مقدار اطلاعاتی دارد که با
  // حذفش از بین می‌رود، و باید قبلش بررسی شود.
  const mismatched = stale.filter((cart) => {
    const computed = cart.items.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );

    return cart.totalPrice !== computed;
  });

  if (mismatched.length > 0) {
    console.error(
      `\n⚠️  ${mismatched.length} سبد مقدار ذخیره‌شده‌ای دارند که با items نمی‌خواند:`,
    );

    for (const cart of mismatched) {
      console.error(`   ${cart._id} → ذخیره‌شده ${cart.totalPrice}`);
    }

    console.error("\nبرای جلوگیری از حذف داده، هیچ تغییری اعمال نشد.");

    process.exitCode = 1;

    return;
  }

  console.log("همه مقادیر ذخیره‌شده با items هم‌خوانی دارند.");

  if (isDryRun) {
    console.log(`\n${stale.length} سند آماده پاک‌سازی است.`);
    console.log("برای اعمال، بدون --dry-run اجرا کن.");

    return;
  }

  const result = await Cart.collection.updateMany(
    { totalPrice: { $exists: true } },
    { $unset: { totalPrice: "" } },
  );

  console.log(`\n✅ ${result.modifiedCount} سند پاک‌سازی شد.`);
};

runScript("خطا در پاک‌سازی totalPrice:", dropStoredCartTotals);
