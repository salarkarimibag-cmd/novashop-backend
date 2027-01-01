import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import { authLimiter } from "../src/middlewares/rateLimit.middleware.js";
import User from "../src/models/user.model.js";
import userRepository from "../src/repositories/user.repository.js";
import { register } from "./helpers.js";

const PHONE = "09120000001";
const OTHER_PHONE = "09120000002";
const PASSWORD = "secret123";
const PHONE_TAKEN = "این شماره قبلاً ثبت شده است";

const signUp = (body = {}) =>
  request(app)
    .post("/api/auth/register")
    .send({ name: "Customer", phone: PHONE, password: PASSWORD, ...body });

const logIn = (body = {}) =>
  request(app)
    .post("/api/auth/login")
    .send({ phone: PHONE, password: PASSWORD, ...body });

const getProfile = (authorization) => {
  const call = request(app).get("/api/auth/profile");

  return authorization ? call.set("Authorization", authorization) : call;
};

const updateProfile = (user, body) =>
  request(app)
    .put("/api/auth/profile")
    .set("Authorization", user.token)
    .send(body);

const NEW_PASSWORD = "new-secret456";

const changePassword = (user, body = {}) =>
  request(app)
    .put("/api/auth/password")
    .set("Authorization", user.token)
    .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD, ...body });

// شمارنده‌ی authLimiter در حافظه‌ی پروسه است، نه در دیتابیس، پس setup.js
// پاکش نمی‌کند. بدون این خط، خطاهای عمدی یک تست، تست‌های بعدی را ۴۲۹
// می‌کرد.
beforeEach(() => authLimiter.resetKey("127.0.0.1"));

afterEach(() => vi.restoreAllMocks());

describe("POST /api/auth/register", () => {
  it("creates the account and returns a token that works", async () => {
    const response = await signUp();

    expect(response.status).toBe(201);
    expect(response.body.data.user).toEqual({
      id: expect.any(String),
      name: "Customer",
      phone: PHONE,
      role: "user",
    });

    const profile = await getProfile(`Bearer ${response.body.data.token}`);

    expect(profile.status).toBe(200);
    expect(profile.body.data._id).toBe(response.body.data.user.id);
  });

  it("stores a hash, never the password itself", async () => {
    await signUp();

    const user = await User.findOne({ phone: PHONE });

    expect(user.password).toMatch(/^\$2b\$10\$/);
    expect(user.password).not.toContain(PASSWORD);
  });

  it("ignores a role or status sent by the client", async () => {
    const response = await signUp({ role: "admin", isActive: false });

    expect(response.status).toBe(201);

    const user = await User.findOne({ phone: PHONE });

    expect(user.role).toBe("user");
    expect(user.isActive).toBe(true);
  });

  it("refuses a phone that is already registered", async () => {
    await signUp();

    const response = await signUp({ name: "Someone else" });

    expect(response.status).toBe(409);
    expect(await User.countDocuments()).toBe(1);
  });

  it("creates one account when the same phone signs up concurrently", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => signUp()),
    );

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await User.countDocuments()).toBe(1);

    const messages = responses
      .filter((response) => response.status === 409)
      .map((response) => response.body.message);

    expect(new Set(messages)).toEqual(new Set([PHONE_TAKEN]));
  });

  it("reports any other database failure as 500, not as a taken phone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(userRepository, "create").mockRejectedValueOnce(
      new Error("connection lost"),
    );

    const response = await signUp();

    expect(response.status).toBe(500);
  });

  it.each([
    ["an invalid phone", { phone: "12345" }],
    ["a short password", { password: "12345" }],
    ["a blank name", { name: "   " }],
  ])("rejects %s", async (_, body) => {
    const response = await signUp(body);

    expect(response.status).toBe(400);
    expect(response.body.details).toHaveLength(1);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(() => signUp());

  it("returns a working token and no password hash", async () => {
    const response = await logIn();

    expect(response.status).toBe(200);
    expect(response.body.data.user).not.toHaveProperty("password");

    const profile = await getProfile(`Bearer ${response.body.data.token}`);

    expect(profile.status).toBe(200);
  });

  it("answers a wrong password and an unknown phone identically", async () => {
    const wrongPassword = await logIn({ password: "wrong-password" });
    const unknownPhone = await logIn({ phone: OTHER_PHONE });

    expect(wrongPassword.status).toBe(401);
    expect(unknownPhone.status).toBe(401);
    expect(unknownPhone.body).toEqual(wrongPassword.body);
  });

  // زمان واقعی اندازه گرفته نمی‌شود، چون روی سیستم شلوغ نتیجه‌اش تصادفی
  // است. به‌جایش خودِ علت بررسی می‌شود: هر دو حالت باید یک مقایسه‌ی bcrypt
  // با هزینه‌ی یکسان انجام دهند.
  it("does the same bcrypt work for a wrong password and an unknown phone", async () => {
    const compare = vi.spyOn(bcrypt, "compare");

    await logIn({ password: "wrong-password" });
    await logIn({ phone: OTHER_PHONE });

    const rounds = compare.mock.calls.map(([, hash]) => bcrypt.getRounds(hash));

    expect(rounds).toEqual([10, 10]);
  });

  it("keeps spaces in the password significant", async () => {
    await signUp({ phone: OTHER_PHONE, password: " secret123 " });

    const exact = await logIn({ phone: OTHER_PHONE, password: " secret123 " });
    const trimmed = await logIn({ phone: OTHER_PHONE, password: "secret123" });

    expect(exact.status).toBe(200);
    expect(trimmed.status).toBe(401);
  });

  it("tells a deactivated user so only when the password is right", async () => {
    await User.updateOne({ phone: PHONE }, { isActive: false });

    const rightPassword = await logIn();
    const wrongPassword = await logIn({ password: "wrong-password" });

    expect(rightPassword.status).toBe(403);
    expect(rightPassword.body.data).toBeUndefined();
    // اگر اینجا هم ۴۰۳ بود، مهاجم بدون دانستن رمز می‌فهمید حساب وجود دارد
    expect(wrongPassword.status).toBe(401);
  });
});

describe("token check", () => {
  let customer;

  const sign = (payload = {}, options = {}, secret = process.env.JWT_SECRET) =>
    `Bearer ${jwt.sign({ id: customer.id, role: "user", ...payload }, secret, options)}`;

  beforeEach(async () => {
    customer = await register("Customer", PHONE);
  });

  // بدون این تست، تست‌های بعدی حتی اگر sign توکن خراب بسازد هم پاس می‌شوند
  it("accepts a token signed with our secret", async () => {
    const response = await getProfile(sign());

    expect(response.status).toBe(200);
  });

  it.each([
    ["no token", () => undefined],
    ["a scheme other than Bearer", () => sign().replace("Bearer", "Basic")],
    ["a token that is not a JWT", () => "Bearer not-a-token"],
    ["an expired token", () => sign({}, { expiresIn: -1 })],
    ["a token signed with another secret", () => sign({}, {}, "other-secret")],
    ["an unsigned token", () => sign({}, { algorithm: "none" }, "")],
  ])("rejects %s", async (_, authorization) => {
    const response = await getProfile(authorization());

    expect(response.status).toBe(401);
    expect(response.body.data).toBeUndefined();
  });

  it("issues tokens that expire after seven days", () => {
    const { iat, exp } = jwt.decode(customer.token.replace("Bearer ", ""));

    expect(exp - iat).toBe(7 * 24 * 60 * 60);
  });

  it("rejects the token of a deleted user", async () => {
    await User.deleteOne({ _id: customer.id });

    const response = await getProfile(customer.token);

    expect(response.status).toBe(401);
  });

  it("reports a database failure as 500, not as a bad token", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(userRepository, "findById").mockRejectedValueOnce(
      new Error("connection lost"),
    );

    const response = await getProfile(customer.token);

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain("connection lost");
  });
});

describe("/api/auth/profile", () => {
  let customer;

  beforeEach(async () => {
    customer = await register("Customer", PHONE);
  });

  it("returns the user without the password hash", async () => {
    const response = await getProfile(customer.token);

    expect(response.body.data).toMatchObject({ name: "Customer", phone: PHONE });
    expect(response.body.data).not.toHaveProperty("password");
  });

  it("updates the name while keeping the same phone", async () => {
    const response = await updateProfile(customer, {
      name: "New Name",
      phone: PHONE,
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ name: "New Name", phone: PHONE });
    expect(response.body.data).not.toHaveProperty("password");
  });

  it("refuses a phone that belongs to another user", async () => {
    await register("Other", OTHER_PHONE);

    const response = await updateProfile(customer, {
      name: "Customer",
      phone: OTHER_PHONE,
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(PHONE_TAKEN);
    expect((await User.findById(customer.id)).phone).toBe(PHONE);
  });

  it("gives the same answer when the phone is taken after the check", async () => {
    await register("Other", OTHER_PHONE);

    // انگار کاربر دیگر درست بین بررسی شماره و ذخیره‌ی آن ثبت‌نام کرده است
    vi.spyOn(userRepository, "findByPhone").mockResolvedValueOnce(null);

    const response = await updateProfile(customer, {
      name: "Customer",
      phone: OTHER_PHONE,
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(PHONE_TAKEN);
    expect((await User.findById(customer.id)).phone).toBe(PHONE);
  });

  it("ignores a role or password sent by the client", async () => {
    const before = await User.findById(customer.id);

    const response = await updateProfile(customer, {
      name: "Customer",
      phone: PHONE,
      role: "admin",
      password: "changed123",
    });

    expect(response.status).toBe(200);

    const after = await User.findById(customer.id);

    expect(after.role).toBe("user");
    expect(after.password).toBe(before.password);
  });
});

describe("PUT /api/auth/password", () => {
  let customer;

  beforeEach(async () => {
    customer = await register("Customer", PHONE);
  });

  it("replaces the password", async () => {
    const response = await changePassword(customer);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      token: expect.any(String),
      user: { id: customer.id, name: "Customer", phone: PHONE, role: "user" },
    });

    expect((await logIn()).status).toBe(401);
    expect((await logIn({ password: NEW_PASSWORD })).status).toBe(200);

    const user = await User.findById(customer.id);

    expect(await bcrypt.compare(NEW_PASSWORD, user.password)).toBe(true);
  });

  it("ends the old sessions but keeps this device logged in", async () => {
    const response = await changePassword(customer);

    expect((await getProfile(customer.token)).status).toBe(401);
    expect(
      (await getProfile(`Bearer ${response.body.data.token}`)).status,
    ).toBe(200);
  });

  it("answers a wrong current password with 400 and changes nothing", async () => {
    const response = await changePassword(customer, {
      currentPassword: "wrong-password",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("رمز عبور فعلی اشتباه است");
    expect((await getProfile(customer.token)).status).toBe(200);
    expect((await logIn()).status).toBe(200);
  });

  it.each([
    ["a missing current password", { currentPassword: undefined }],
    ["a missing new password", { newPassword: undefined }],
    ["a short new password", { newPassword: "12345" }],
    ["the same password again", { newPassword: PASSWORD }],
  ])("refuses %s", async (_, body) => {
    const response = await changePassword(customer, body);

    expect(response.status).toBe(400);
    expect((await getProfile(customer.token)).status).toBe(200);
  });

  it("requires a token", async () => {
    const response = await request(app)
      .put("/api/auth/password")
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(401);
  });

  it("does not overwrite a password that was replaced after the check", async () => {
    const temporaryHash = await bcrypt.hash("temporary1", 4);
    const realCompare = bcrypt.compare;

    // رمز فعلی درست است، ولی پیش از ذخیره، ادمین رمز موقت می‌سازد
    vi.spyOn(bcrypt, "compare").mockImplementationOnce(async (...args) => {
      const isMatch = await realCompare(...args);

      await userRepository.replacePassword(customer.id, temporaryHash);

      return isMatch;
    });

    const response = await changePassword(customer);

    expect(response.status).toBe(409);
    expect((await User.findById(customer.id)).password).toBe(temporaryHash);
  });
});
