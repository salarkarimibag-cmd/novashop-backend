import mongoose from "mongoose";
import request from "supertest";

import app from "../src/app.js";
import Order from "../src/models/order.model.js";

// کمک‌تابع‌های مشترک تست‌ها. این فایل .test.js نیست، پس Vitest آن را
// به‌عنوان تست اجرا نمی‌کند.

export const register = async (name, phone) => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ name, phone, password: "secret123" });

  const { token, user } = response.body.data;

  return { id: user.id, token: `Bearer ${token}` };
};

export const createOrder = (user, overrides = {}) =>
  Order.create({
    user: user.id,
    address: {
      fullName: "Test User",
      phone: "09120000000",
      province: "Tehran",
      city: "Tehran",
      street: "Test Street",
      plaque: "1",
      postalCode: "1234567890",
    },
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        title: "Product",
        price: 1_000_000,
        quantity: 1,
      },
    ],
    subtotal: 1_000_000,
    totalPrice: 1_000_000,
    ...overrides,
  });
