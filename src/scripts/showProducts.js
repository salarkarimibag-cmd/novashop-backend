// اسکریپت کمکی توسعه: نمایش محصولات از دیتابیس
//
//   npm run products
//   npm run products -- --limit=5
//   npm run products -- --discounted
//   npm run products -- --featured --limit=3

import "dotenv/config";

import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Product from "../models/product.model.js";

const args = process.argv.slice(2);

const hasFlag = (name) => args.includes(`--${name}`);

const getOption = (name, fallback) => {
  const match = args.find((arg) => arg.startsWith(`--${name}=`));

  if (!match) return fallback;

  const value = Number(match.split("=")[1]);

  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const showProducts = async () => {
  try {
    await connectDB();

    const filter = {};

    if (hasFlag("discounted")) {
      filter.discountPrice = { $ne: null };
    }

    if (hasFlag("featured")) {
      filter.isFeatured = true;
    }

    const limit = getOption("limit", 3);

    const products = await Product.find(filter).limit(limit);

    console.log(JSON.stringify(products, null, 2));
    console.log(`\n${products.length} محصول نمایش داده شد.`);
  } catch (error) {
    console.error("خطا در خواندن محصولات:", error.message);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

showProducts();
