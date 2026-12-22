import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../src/app.js";
import User from "../src/models/user.model.js";
import { register } from "./helpers.js";

let admin;
let customer;

const listUsers = (user = admin, query = {}) =>
  request(app)
    .get("/api/auth/users")
    .query(query)
    .set("Authorization", user.token);

const setStatus = (id, isActive, user = admin) =>
  request(app)
    .patch(`/api/auth/users/${id}/status`)
    .set("Authorization", user.token)
    .send({ isActive });

const setRole = (id, role, user = admin) =>
  request(app)
    .patch(`/api/auth/users/${id}/role`)
    .set("Authorization", user.token)
    .send({ role });

const getCart = (user) =>
  request(app).get("/api/cart").set("Authorization", user.token);

beforeEach(async () => {
  admin = await register("Admin", "09120000001");
  customer = await register("Customer", "09120000002");

  await User.findByIdAndUpdate(admin.id, { role: "admin" });
});

describe("user management — access", () => {
  it("rejects requests without a token", async () => {
    const responses = await Promise.all([
      request(app).get("/api/auth/users"),
      request(app)
        .patch(`/api/auth/users/${customer.id}/status`)
        .send({ isActive: false }),
      request(app)
        .patch(`/api/auth/users/${customer.id}/role`)
        .send({ role: "admin" }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([401, 401, 401]);
  });

  it("rejects a customer, who cannot promote themselves either", async () => {
    const responses = await Promise.all([
      listUsers(customer),
      setStatus(admin.id, false, customer),
      setRole(customer.id, "admin", customer),
    ]);

    expect(responses.map((response) => response.status)).toEqual([403, 403, 403]);
    expect((await User.findById(admin.id)).isActive).toBe(true);
    expect((await User.findById(customer.id)).role).toBe("user");
  });
});

describe("GET /api/auth/users", () => {
  it("lists users page by page without password hashes", async () => {
    const response = await listUsers(admin, { limit: 1, page: 2 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ count: 1, total: 2, page: 2, pages: 2 });
    expect(response.body.users[0].phone).toBe("09120000001");
    expect(response.body.users[0]).not.toHaveProperty("password");
  });
});

describe("PATCH /api/auth/users/:id/status", () => {
  it("cuts off the token a deactivated user already holds", async () => {
    expect((await getCart(customer)).status).toBe(200);

    const response = await setStatus(customer.id, false);

    expect(response.status).toBe(200);
    expect(response.body.user.isActive).toBe(false);
    expect(response.body.user).not.toHaveProperty("password");
    expect((await getCart(customer)).status).toBe(403);
  });

  it("lets the same token work again after reactivation", async () => {
    await setStatus(customer.id, false);
    await setStatus(customer.id, true);

    expect((await getCart(customer)).status).toBe(200);
  });

  it("does not let an admin deactivate their own account", async () => {
    const response = await setStatus(admin.id, false);

    expect(response.status).toBe(400);
    expect((await User.findById(admin.id)).isActive).toBe(true);
  });
});

describe("PATCH /api/auth/users/:id/role", () => {
  it("applies a promotion and a demotion to the token already issued", async () => {
    const promotion = await setRole(customer.id, "admin");

    expect(promotion.status).toBe(200);
    expect(promotion.body.user).not.toHaveProperty("password");
    expect((await listUsers(customer)).status).toBe(200);

    await setRole(customer.id, "user");

    expect((await listUsers(customer)).status).toBe(403);
  });

  it("ignores the role written inside the token", async () => {
    // این توکن وقتی صادر می‌شود که کاربر هنوز ادمین است
    await setRole(customer.id, "admin");

    const login = await request(app)
      .post("/api/auth/login")
      .send({ phone: "09120000002", password: "secret123" });

    const formerAdmin = { token: `Bearer ${login.body.data.token}` };

    expect((await listUsers(formerAdmin)).status).toBe(200);

    await setRole(customer.id, "user");

    expect((await listUsers(formerAdmin)).status).toBe(403);
  });

  it("does not let an admin change their own role", async () => {
    const response = await setRole(admin.id, "user");

    expect(response.status).toBe(400);
    expect((await User.findById(admin.id)).role).toBe("admin");
  });

  it("rejects an unknown role", async () => {
    const response = await setRole(customer.id, "owner");

    expect(response.status).toBe(400);
    expect((await User.findById(customer.id)).role).toBe("user");
  });
});

describe.each([
  ["status", (id) => setStatus(id, false)],
  ["role", (id) => setRole(id, "admin")],
])("PATCH /api/auth/users/:id/%s — bad ids", (_, send) => {
  it("answers 404 for a user that does not exist", async () => {
    const response = await send(new mongoose.Types.ObjectId());

    expect(response.status).toBe(404);
  });

  it("answers 400 for a malformed id", async () => {
    const response = await send("not-an-id");

    expect(response.status).toBe(400);
  });
});
