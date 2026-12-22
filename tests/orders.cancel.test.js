import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../src/app.js";
import Order from "../src/models/order.model.js";
import Product from "../src/models/product.model.js";
import User from "../src/models/user.model.js";
import { createOrder, register } from "./helpers.js";

const STOCK = 5;
const QUANTITY = 2;

let admin;
let customer;
let product;

const cancel = (path) => (orderId, user) =>
  request(app)
    .patch(`/api/orders/${orderId}/${path}`)
    .set("Authorization", user.token);

const cancelAsAdmin = cancel("admin-cancel");
const cancelAsCustomer = cancel("cancel");

// سفارشی که موجودی‌اش قبلاً از انبار کم شده (STOCK موجودیِ باقی‌مانده است)
const orderProduct = (user, status = "pending") =>
  createOrder(user, {
    status,
    items: [
      { product: product.id, title: "Product", price: 1_000_000, quantity: QUANTITY },
    ],
  });

const statusOf = async (order) => (await Order.findById(order.id)).status;
const currentStock = async () => (await Product.findById(product.id)).stock;

beforeEach(async () => {
  admin = await register("Admin", "09120000001");
  customer = await register("Customer", "09120000002");

  await User.findByIdAndUpdate(admin.id, { role: "admin" });

  product = await Product.create({
    title: "Product",
    slug: "product",
    price: 1_000_000,
    stock: STOCK,
  });
});

describe("PATCH /api/orders/:id/admin-cancel", () => {
  it("rejects a request without a token", async () => {
    const order = await orderProduct(customer);

    const response = await request(app).patch(
      `/api/orders/${order.id}/admin-cancel`,
    );

    expect(response.status).toBe(401);
  });

  it("rejects a customer, even for their own order", async () => {
    const order = await orderProduct(customer);

    const response = await cancelAsAdmin(order.id, customer);

    expect(response.status).toBe(403);
    expect(await statusOf(order)).toBe("pending");
    expect(await currentStock()).toBe(STOCK);
  });

  it.each(["pending", "processing"])(
    "cancels a customer's %s order and returns its stock",
    async (status) => {
      const order = await orderProduct(customer, status);

      const response = await cancelAsAdmin(order.id, admin);

      expect(response.status).toBe(200);
      expect(response.body.order).toMatchObject({
        _id: order.id,
        status: "cancelled",
      });
      expect(response.body.order.user).toEqual({
        _id: customer.id,
        name: "Customer",
        phone: "09120000002",
      });
      expect(await currentStock()).toBe(STOCK + QUANTITY);
    },
  );

  it.each(["shipped", "delivered", "cancelled"])(
    "refuses a %s order and leaves the stock alone",
    async (status) => {
      const order = await orderProduct(customer, status);

      const response = await cancelAsAdmin(order.id, admin);

      expect(response.status).toBe(400);
      expect(await statusOf(order)).toBe(status);
      expect(await currentStock()).toBe(STOCK);
    },
  );

  it("answers 400 for a malformed id and 404 for an unknown one", async () => {
    const malformed = await cancelAsAdmin("not-an-id", admin);
    const unknown = await cancelAsAdmin(new mongoose.Types.ObjectId(), admin);

    expect(malformed.status).toBe(400);
    expect(unknown.status).toBe(404);
  });

  it("returns the stock once when the customer and admins cancel together", async () => {
    const order = await orderProduct(customer);

    const responses = await Promise.all([
      cancelAsCustomer(order.id, customer),
      cancelAsAdmin(order.id, admin),
      cancelAsCustomer(order.id, customer),
      cancelAsAdmin(order.id, admin),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 400, 400, 400,
    ]);
    expect(await currentStock()).toBe(STOCK + QUANTITY);
  });
});

// این مسیر قبلاً تست نداشت و کدش با مسیر ادمین مشترک شد
describe("PATCH /api/orders/:id/cancel", () => {
  it("cancels the customer's own order and returns its stock", async () => {
    const order = await orderProduct(customer);

    const response = await cancelAsCustomer(order.id, customer);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("cancelled");
    expect(response.body.data.items[0].product._id).toBe(product.id);
    expect(await currentStock()).toBe(STOCK + QUANTITY);
  });

  it("refuses a shipped order", async () => {
    const order = await orderProduct(customer, "shipped");

    const response = await cancelAsCustomer(order.id, customer);

    expect(response.status).toBe(400);
    expect(await currentStock()).toBe(STOCK);
  });

  it("answers 404 for someone else's order, even to an admin", async () => {
    const order = await orderProduct(customer);

    const response = await cancelAsCustomer(order.id, admin);

    expect(response.status).toBe(404);
    expect(await statusOf(order)).toBe("pending");
    expect(await currentStock()).toBe(STOCK);
  });
});
