import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../src/app.js";
import Order from "../src/models/order.model.js";
import Product from "../src/models/product.model.js";
import User from "../src/models/user.model.js";
import { createOrder, register } from "./helpers.js";

let admin;
let customer;

const setStatus = (orderId, status, user = admin) =>
  request(app)
    .patch(`/api/orders/${orderId}/status`)
    .set("Authorization", user.token)
    .send({ status });

const statusOf = async (order) => (await Order.findById(order.id)).status;

beforeEach(async () => {
  admin = await register("Admin", "09120000001");
  customer = await register("Customer", "09120000002");

  await User.findByIdAndUpdate(admin.id, { role: "admin" });
});

describe("PATCH /api/orders/:id/status — access and input", () => {
  it("rejects a request without a token", async () => {
    const order = await createOrder(customer);

    const response = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .send({ status: "processing" });

    expect(response.status).toBe(401);
  });

  it("rejects a customer, even for their own order", async () => {
    const order = await createOrder(customer);

    const response = await setStatus(order.id, "processing", customer);

    expect(response.status).toBe(403);
    expect(await statusOf(order)).toBe("pending");
  });

  // cancelled باید موجودی را برگرداند، پس از این مسیر پذیرفته نمی‌شود
  it.each(["cancelled", "pending", "nope", undefined])(
    "rejects %s as a target status",
    async (status) => {
      const order = await createOrder(customer);

      const response = await setStatus(order.id, status);

      expect(response.status).toBe(400);
      expect(await statusOf(order)).toBe("pending");
    },
  );

  it("answers 400 for a malformed id and 404 for an unknown one", async () => {
    const malformed = await setStatus("not-an-id", "processing");
    const unknown = await setStatus(new mongoose.Types.ObjectId(), "processing");

    expect(malformed.status).toBe(400);
    expect(unknown.status).toBe(404);
  });
});

describe("PATCH /api/orders/:id/status — transitions", () => {
  it.each([
    ["pending", "processing"],
    ["processing", "shipped"],
    ["shipped", "delivered"],
  ])("moves an order from %s to %s", async (from, to) => {
    const order = await createOrder(customer, { status: from });

    const response = await setStatus(order.id, to);

    expect(response.status).toBe(200);
    expect(response.body.order).toMatchObject({
      _id: order.id,
      status: to,
      user: { _id: customer.id, name: "Customer", phone: "09120000002" },
    });
    expect(response.body.order.user).not.toHaveProperty("password");
    expect(await statusOf(order)).toBe(to);
  });

  it.each([
    ["skipping a step", "pending", "shipped"],
    ["skipping two steps", "pending", "delivered"],
    ["going back", "shipped", "processing"],
    ["repeating a step", "processing", "processing"],
    ["leaving delivered", "delivered", "shipped"],
    ["reviving a cancelled order", "cancelled", "processing"],
  ])("refuses %s (%s to %s)", async (_, from, to) => {
    const order = await createOrder(customer, { status: from });

    const response = await setStatus(order.id, to);

    expect(response.status).toBe(400);
    expect(await statusOf(order)).toBe(from);
  });
});

describe("PATCH /api/orders/:id/status — payment", () => {
  it("marks a cash order as paid on delivery", async () => {
    const order = await createOrder(customer, { status: "shipped" });

    const response = await setStatus(order.id, "delivered");

    expect(response.body.order.paymentStatus).toBe("paid");
    expect((await Order.findById(order.id)).paymentStatus).toBe("paid");
  });

  it.each([
    ["pending", "processing"],
    ["processing", "shipped"],
  ])("leaves a cash order unpaid from %s to %s", async (from, to) => {
    const order = await createOrder(customer, { status: from });

    const response = await setStatus(order.id, to);

    expect(response.body.order.paymentStatus).toBe("pending");
  });

  // تحویل، پرداخت آنلاینِ انجام‌نشده را پرداخت‌شده نمی‌کند
  it.each(["pending", "failed", "paid"])(
    "keeps an online order's %s payment status on delivery",
    async (paymentStatus) => {
      const order = await createOrder(customer, {
        status: "shipped",
        paymentMethod: "online",
        paymentStatus,
      });

      const response = await setStatus(order.id, "delivered");

      expect(response.body.order).toMatchObject({
        status: "delivered",
        paymentStatus,
      });
    },
  );

  it("does not mark an order as paid when the delivery is refused", async () => {
    const order = await createOrder(customer, { status: "cancelled" });

    await setStatus(order.id, "delivered");

    expect((await Order.findById(order.id)).paymentStatus).toBe("pending");
  });

  // pipeline از مسیر دیگری در Mongoose می‌گذرد؛ timestamps باید کار کند
  it("still updates updatedAt", async () => {
    const order = await createOrder(customer, { status: "shipped" });

    await setStatus(order.id, "delivered");

    const { updatedAt } = await Order.findById(order.id);

    expect(updatedAt).toBeInstanceOf(Date);
    expect(updatedAt.getTime()).toBeGreaterThan(order.updatedAt.getTime());
  });
});

describe("PATCH /api/orders/:id/status — concurrency", () => {
  it("lets exactly one of several identical requests through", async () => {
    const order = await createOrder(customer);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => setStatus(order.id, "processing")),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 400, 400, 400, 400,
    ]);
  });

  // چند سفارش، چون برنده‌ی هر مسابقه تصادفی است
  it("never ships an order whose cancellation released the stock", async () => {
    const product = await Product.create({
      title: "Product",
      slug: "product",
      price: 1_000_000,
      stock: 0,
    });

    const orders = await Promise.all(
      Array.from({ length: 8 }, () =>
        createOrder(customer, {
          status: "processing",
          items: [
            { product: product.id, title: "Product", price: 1_000_000, quantity: 1 },
          ],
        }),
      ),
    );

    const results = await Promise.all(
      orders.map(async (order) => {
        const [shipped, cancelled] = await Promise.all([
          setStatus(order.id, "shipped"),
          request(app)
            .patch(`/api/orders/${order.id}/cancel`)
            .set("Authorization", customer.token),
        ]);

        return [shipped.status, cancelled.status].sort();
      }),
    );

    expect(results).toEqual(orders.map(() => [200, 400]));

    const cancelledCount = await Order.countDocuments({ status: "cancelled" });

    expect((await Product.findById(product.id)).stock).toBe(cancelledCount);
  });
});
