import request from "supertest";
import { describe, expect, it } from "vitest";

import app from "../src/app.js";
import Product from "../src/models/product.model.js";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_COST,
  getShippingCost,
} from "../src/utils/shipping.js";

describe("getShippingCost", () => {
  it("charges the flat rate just below the threshold", () => {
    expect(getShippingCost(FREE_SHIPPING_THRESHOLD - 1)).toBe(SHIPPING_COST);
  });

  it("is free exactly at the threshold", () => {
    expect(getShippingCost(FREE_SHIPPING_THRESHOLD)).toBe(0);
  });

  it("is free above the threshold", () => {
    expect(getShippingCost(FREE_SHIPPING_THRESHOLD + 1)).toBe(0);
  });

  // فرانت‌اند (src/constants/shipping.js در novashop) همین دو عدد را
  // جداگانه نگه می‌دارد. اگر این تست شکست خورد، یعنی سیاست ارسال
  // عوض شده: همان‌جا را هم به‌روز کن، وگرنه مبلغی که کاربر در checkout
  // می‌بیند با فاکتور نمی‌خواند.
  it("matches the policy the frontend mirrors", () => {
    expect({ FREE_SHIPPING_THRESHOLD, SHIPPING_COST }).toEqual({
      FREE_SHIPPING_THRESHOLD: 5_000_000,
      SHIPPING_COST: 150_000,
    });
  });
});

// تست‌های بالا فقط خود تابع را می‌سنجند؛ این‌ها مطمئن می‌شوند که سفارش
// واقعی هم هزینه‌ی ارسالش را از همان تابع می‌گیرد.
describe("POST /api/orders — shipping cost", () => {
  const ADDRESS = {
    fullName: "Test User",
    phone: "09120000000",
    province: "Tehran",
    city: "Tehran",
    street: "Test Street",
    plaque: "1",
    postalCode: "1234567890",
  };

  // یک کاربر، یک آدرس و یک سبد با محصولی به قیمت price می‌سازد و
  // سفارش ثبت می‌کند.
  const placeOrder = async ({ price, quantity }) => {
    const auth = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", phone: "09120000000", password: "secret123" });

    const token = `Bearer ${auth.body.data.token}`;

    const address = await request(app)
      .post("/api/addresses")
      .set("Authorization", token)
      .send(ADDRESS);

    const product = await Product.create({
      title: "Test Product",
      slug: "test-product",
      price,
      stock: 10,
    });

    await request(app)
      .post("/api/cart/add")
      .set("Authorization", token)
      .send({ productId: product.id, quantity });

    return request(app)
      .post("/api/orders")
      .set("Authorization", token)
      .send({ addressId: address.body.data._id });
  };

  it("adds the flat rate to an order below the threshold", async () => {
    const response = await placeOrder({ price: FREE_SHIPPING_THRESHOLD - 1, quantity: 1 });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      subtotal: FREE_SHIPPING_THRESHOLD - 1,
      shippingCost: SHIPPING_COST,
      totalPrice: FREE_SHIPPING_THRESHOLD - 1 + SHIPPING_COST,
    });
  });

  it("ships free when the subtotal reaches the threshold", async () => {
    const response = await placeOrder({ price: FREE_SHIPPING_THRESHOLD / 2, quantity: 2 });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      subtotal: FREE_SHIPPING_THRESHOLD,
      shippingCost: 0,
      totalPrice: FREE_SHIPPING_THRESHOLD,
    });
  });
});
