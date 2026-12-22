import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../src/app.js";
import Order from "../src/models/order.model.js";
import User from "../src/models/user.model.js";

let admin;
let customer;

const register = async (name, phone) => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ name, phone, password: "secret123" });

  const { token, user } = response.body.data;

  return { id: user.id, token: `Bearer ${token}` };
};

const createOrder = (user, overrides = {}) =>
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

const listOrders = (query = {}, user = admin) =>
  request(app)
    .get("/api/orders/admin")
    .query(query)
    .set("Authorization", user.token);

const idsOf = (response) => response.body.orders.map((order) => order._id);

beforeEach(async () => {
  admin = await register("Admin", "09120000001");
  customer = await register("Customer", "09120000002");

  await User.findByIdAndUpdate(admin.id, { role: "admin" });
});

describe("GET /api/orders/admin — access", () => {
  it("rejects a request without a token", async () => {
    const response = await request(app).get("/api/orders/admin");

    expect(response.status).toBe(401);
  });

  it("rejects a logged-in customer", async () => {
    await createOrder(customer);

    const response = await listOrders({}, customer);

    expect(response.status).toBe(403);
    expect(response.body.orders).toBeUndefined();
  });
});

describe("GET /api/orders/admin — list", () => {
  it("returns every user's orders, newest first", async () => {
    const older = await createOrder(customer, { createdAt: new Date("2026-01-01") });
    const newer = await createOrder(admin, { createdAt: new Date("2026-01-02") });

    const response = await listOrders();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ count: 2, total: 2, page: 1, pages: 1 });
    expect(idsOf(response)).toEqual([newer.id, older.id]);
  });

  it("includes the customer's name and phone, and nothing else about them", async () => {
    await createOrder(customer);

    const response = await listOrders();

    expect(response.body.orders[0].user).toEqual({
      _id: customer.id,
      name: "Customer",
      phone: "09120000002",
    });
  });

  it("filters by status, and counts only the matches", async () => {
    await createOrder(customer);
    const shipped = await createOrder(customer, { status: "shipped" });

    const response = await listOrders({ status: "shipped" });

    expect(response.body.total).toBe(1);
    expect(idsOf(response)).toEqual([shipped.id]);
  });

  it("falls back to the defaults for invalid query values", async () => {
    await createOrder(customer);

    const response = await listOrders({ status: "nope", page: "-1", limit: "abc" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 1, page: 1, pages: 1 });
  });

  it("pages through orders created at the same moment without repeating or skipping any", async () => {
    const createdAt = new Date("2026-01-01");
    const orders = await Promise.all(
      Array.from({ length: 5 }, () => createOrder(customer, { createdAt })),
    );

    const pages = await Promise.all(
      [1, 2, 3].map((page) => listOrders({ page, limit: 2 })),
    );

    expect(pages.map((page) => page.body.count)).toEqual([2, 2, 1]);
    expect(pages[0].body).toMatchObject({ total: 5, pages: 3 });
    expect(pages.flatMap(idsOf)).toEqual(
      orders.map((order) => order.id).sort().reverse(),
    );
  });
});

describe("GET /api/orders", () => {
  it("still returns only the caller's own orders, even to an admin", async () => {
    await createOrder(customer);
    const own = await createOrder(admin);

    const response = await request(app)
      .get("/api/orders")
      .set("Authorization", admin.token);

    expect(response.body.data.map((order) => order._id)).toEqual([own.id]);
  });
});
