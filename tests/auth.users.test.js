import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import { authLimiter } from "../src/middlewares/rateLimit.middleware.js";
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

const setTemporaryPassword = (id, user = admin) =>
  request(app)
    .post(`/api/auth/users/${id}/temporary-password`)
    .set("Authorization", user.token);

const logIn = (password) =>
  request(app)
    .post("/api/auth/login")
    .send({ phone: "09120000002", password });

const getCart = (user) =>
  request(app).get("/api/cart").set("Authorization", user.token);

beforeEach(async () => {
  // شمارنده در حافظه‌ی پروسه است و بین تست‌ها پاک نمی‌شود
  authLimiter.resetKey("127.0.0.1");

  admin = await register("Admin", "09120000001");
  customer = await register("Customer", "09120000002");

  await User.findByIdAndUpdate(admin.id, { role: "admin" });
});

afterEach(() => vi.restoreAllMocks());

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
      request(app).post(`/api/auth/users/${customer.id}/temporary-password`),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      401, 401, 401, 401,
    ]);
  });

  it("rejects a customer, who cannot promote themselves either", async () => {
    const responses = await Promise.all([
      listUsers(customer),
      setStatus(admin.id, false, customer),
      setRole(customer.id, "admin", customer),
      setTemporaryPassword(admin.id, customer),
    ]);

    expect(responses.map((response) => response.status)).toEqual([
      403, 403, 403, 403,
    ]);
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

describe("POST /api/auth/users/:id/temporary-password", () => {
  it("replaces the old password with the returned one", async () => {
    const response = await setTemporaryPassword(customer.id);

    expect(response.status).toBe(200);
    expect(response.body.temporaryPassword).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
    expect(response.body.user._id).toBe(customer.id);
    expect(response.body.user).not.toHaveProperty("password");
    expect(response.body.user).not.toHaveProperty("tokenVersion");

    expect((await logIn("secret123")).status).toBe(401);

    const login = await logIn(response.body.temporaryPassword);

    expect(login.status).toBe(200);
    expect(
      (await getCart({ token: `Bearer ${login.body.data.token}` })).status,
    ).toBe(200);
  });

  it("stores only a hash of the temporary password", async () => {
    const { body } = await setTemporaryPassword(customer.id);
    const user = await User.findById(customer.id);

    expect(await bcrypt.compare(body.temporaryPassword, user.password)).toBe(true);
    expect(JSON.stringify(user.toObject())).not.toContain(body.temporaryPassword);
  });

  it("makes a different password every time, and only the last one works", async () => {
    const first = await setTemporaryPassword(customer.id);
    const second = await setTemporaryPassword(customer.id);

    expect(second.body.temporaryPassword).not.toBe(first.body.temporaryPassword);
    expect((await logIn(first.body.temporaryPassword)).status).toBe(401);
    expect((await logIn(second.body.temporaryPassword)).status).toBe(200);
  });

  it("ends the user's sessions, and nobody else's", async () => {
    expect((await getCart(customer)).status).toBe(200);

    await setTemporaryPassword(customer.id);

    expect((await getCart(customer)).status).toBe(401);
    expect((await getCart(admin)).status).toBe(200);
  });

  it("rejects a token from a login that was still checking the old password", async () => {
    const realCompare = bcrypt.compare;

    // رمز قدیمی درست است، ولی پیش از صدور توکن، ادمین رمز را عوض می‌کند
    vi.spyOn(bcrypt, "compare").mockImplementationOnce(async (...args) => {
      const isMatch = await realCompare(...args);

      await setTemporaryPassword(customer.id);

      return isMatch;
    });

    const login = await logIn("secret123");

    expect(login.status).toBe(200);
    expect(
      (await getCart({ token: `Bearer ${login.body.data.token}` })).status,
    ).toBe(401);
  });

  it("keeps accounts and tokens from before tokenVersion working until a reset", async () => {
    await User.collection.updateOne(
      { phone: "09120000002" },
      { $unset: { tokenVersion: "" } },
    );

    const oldToken = jwt.sign(
      { id: customer.id, role: "user" },
      process.env.JWT_SECRET,
    );
    const oldSession = { token: `Bearer ${oldToken}` };

    expect((await getCart(oldSession)).status).toBe(200);

    await setTemporaryPassword(customer.id);

    expect((await getCart(oldSession)).status).toBe(401);
  });

  it("does not reactivate a deactivated user", async () => {
    await setStatus(customer.id, false);

    const { body } = await setTemporaryPassword(customer.id);

    expect((await logIn(body.temporaryPassword)).status).toBe(403);
  });

  it("does not let an admin use it on their own account", async () => {
    const before = await User.findById(admin.id);
    const response = await setTemporaryPassword(admin.id);

    expect(response.status).toBe(400);
    expect((await User.findById(admin.id)).password).toBe(before.password);
    expect((await listUsers()).status).toBe(200);
  });
});

describe.each([
  ["PATCH", "status", (id) => setStatus(id, false)],
  ["PATCH", "role", (id) => setRole(id, "admin")],
  ["POST", "temporary-password", (id) => setTemporaryPassword(id)],
])("%s /api/auth/users/:id/%s — bad ids", (_method, _path, send) => {
  it("answers 404 for a user that does not exist", async () => {
    const response = await send(new mongoose.Types.ObjectId());

    expect(response.status).toBe(404);
  });

  it("answers 400 for a malformed id", async () => {
    const response = await send("not-an-id");

    expect(response.status).toBe(400);
  });
});
