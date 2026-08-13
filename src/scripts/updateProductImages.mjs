// فقط فیلد images محصولات را به‌روز می‌کند.
//
// عمداً از seedProducts استفاده نمی‌شود: آن اسکریپت با deleteMany شروع
// می‌کند و محصولات را با _id تازه می‌سازد، که ارجاع سفارش‌های ثبت‌شده
// (order.items.product) را می‌شکند. اینجا سند موجود سر جایش می‌ماند.
import "dotenv/config";

import connectDB from "../config/db.js";
import Product from "../models/product.model.js";
import products from "../data/products.js";

const run = async () => {
  await connectDB();

  let updated = 0;
  const missing = [];

  for (const product of products) {
    const result = await Product.updateOne(
      { title: product.title },
      { $set: { images: product.images } },
    );

    if (result.matchedCount === 0) {
      missing.push(product.title);
    } else {
      updated += 1;
    }
  }

  console.log(`به‌روزرسانی شد: ${updated} از ${products.length}`);

  if (missing.length) {
    console.warn("در دیتابیس پیدا نشد:", missing.join(", "));
  }

  process.exit(0);
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
