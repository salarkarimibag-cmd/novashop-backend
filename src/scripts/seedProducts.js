import "dotenv/config";

import connectDB from "../config/db.js";
import Product from "../models/product.model.js";
import products from "../data/products.js";

const slugify = (text) =>
  text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\w\u0600-\u06FF-]/g, "");

const seedProducts = async () => {
  try {
    await connectDB();

    // حذف محصولات قبلی
    await Product.deleteMany();

    // تبدیل ساختار داده‌ها به مدل MongoDB
    const formattedProducts = products.map((product) => {
      const hasDiscount =
        product.discountPrice && product.discountPrice < product.price;

      return {
        title: product.title,
        slug: `${slugify(product.title)}-${Math.random()
          .toString(36)
          .substring(2, 7)}`,

        description: product.description,

        price: product.price,
        discountPrice:
          product.price > 3000000 ? Math.floor(product.price * 0.8) : null,
        images: product.images?.length
          ? product.images
          : product.image
            ? [product.image]
            : ["/images/product-placeholder.jpg"],
        brand: product.brand,
        category: product.category,

        colors: product.colors || [],
        sizes: product.sizes?.map(String) || [],

        specifications: product.specifications || {},

        stock: 20,
        rating: product.rating || 0,
        isFeatured: product.bestSeller || product.isFeatured || false,
      };
    });

    await Product.insertMany(formattedProducts);

    console.log(
      `✅ ${formattedProducts.length} products inserted successfully.`,
    );

    process.exit(0);
  } catch (error) {
    console.error(error);

    process.exit(1);
  }
};

seedProducts();
