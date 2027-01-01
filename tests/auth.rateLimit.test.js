import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import { authLimiter } from "../src/middlewares/rateLimit.middleware.js";
import User from "../src/models/user.model.js";

const PHONE = "09120000001";
const PASSWORD = "secret123";
const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;

const signUp = (body = {}) =>
  request(app)
    .post("/api/auth/register")
    .send({ name: "Customer", phone: PHONE, password: PASSWORD, ...body });

const logIn = (body = {}, server = app) =>
  request(server)
    .post("/api/auth/login")
    .send({ phone: PHONE, password: PASSWORD, ...body });

const wrongPassword = () => logIn({ password: "wrong-password" });

// شماره‌ی نامعتبر پیش از bcrypt رد می‌شود ولی مثل هر خطای دیگر شمرده
// می‌شود؛ پس برای پر کردن شمارنده سریع‌تر از رمز غلط است
const failedLogIn = (server) => logIn({ phone: "123" }, server);
const failedSignUp = () => signUp({ phone: "123" });

// send را times بار پشت سر هم اجرا می‌کند و کدهای پاسخ را برمی‌گرداند
const statusesOf = async (send, times) => {
  const statuses = [];

  for (let i = 0; i < times; i += 1) {
    const { status } = await send(i);

    statuses.push(status);
  }

  return statuses;
};

const repeated = (status, times) => Array(times).fill(status);

// شمارنده در حافظه‌ی پروسه است، نه در دیتابیس، پس setup.js پاکش نمی‌کند
beforeEach(() => authLimiter.resetKey("127.0.0.1"));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("POST /api/auth/login — rate limit", () => {
  beforeEach(() => signUp());

  it("blocks even the right password after too many failures", async () => {
    const failures = await statusesOf(wrongPassword, MAX_FAILURES);

    expect(failures).toEqual(repeated(401, MAX_FAILURES));

    const response = await logIn();

    expect(response.status).toBe(429);
    expect(response.body).toEqual({
      success: false,
      message: "تلاش‌های ناموفق زیاد بود. کمی بعد دوباره امتحان کنید.",
    });
  });

  it("does not count successful logins", async () => {
    const statuses = await statusesOf(() => logIn(), MAX_FAILURES + 1);

    expect(statuses).toEqual(repeated(200, MAX_FAILURES + 1));
  });

  it("does not let simultaneous guesses pass the limit", async () => {
    const responses = await Promise.all(
      Array.from({ length: MAX_FAILURES * 2 }, wrongPassword),
    );
    const checked = responses.filter(({ status }) => status === 401);

    expect(checked).toHaveLength(MAX_FAILURES);
  });

  it("allows logging in again when the 15 minutes are over", async () => {
    // فقط Date؛ تایمرهای واقعی را درایور MongoDB و Supertest لازم دارند
    vi.useFakeTimers({ toFake: ["Date"] });

    const start = Date.now();

    await statusesOf(() => failedLogIn(), MAX_FAILURES);

    vi.setSystemTime(start + WINDOW_MS - 1000);
    expect((await logIn()).status).toBe(429);

    vi.setSystemTime(start + WINDOW_MS + 1000);
    expect((await logIn()).status).toBe(200);
  });
});

describe("POST /api/auth/register — rate limit", () => {
  it("blocks a valid sign-up after too many failures", async () => {
    const failures = await statusesOf(failedSignUp, MAX_FAILURES);

    expect(failures).toEqual(repeated(400, MAX_FAILURES));

    const response = await signUp();

    expect(response.status).toBe(429);
    expect(await User.countDocuments()).toBe(0);
  });

  // پیام «این شماره قبلاً ثبت شده» می‌گوید چه کسی حساب دارد؛ محدودیت
  // نمی‌گذارد کسی فهرستی از شماره‌ها را این‌طور امتحان کند
  it("counts sign-ups with a phone that is already registered", async () => {
    await signUp();

    const statuses = await statusesOf(() => signUp(), MAX_FAILURES + 1);

    expect(statuses).toEqual([...repeated(409, MAX_FAILURES), 429]);
  });

  it("does not count successful sign-ups", async () => {
    const statuses = await statusesOf(
      (i) => signUp({ phone: `091200001${String(i).padStart(2, "0")}` }),
      MAX_FAILURES + 1,
    );

    expect(statuses).toEqual(repeated(201, MAX_FAILURES + 1));
  });
});

describe("what the limit covers", () => {
  it("counts login and sign-up failures together", async () => {
    await statusesOf(() => failedLogIn(), MAX_FAILURES / 2);
    await statusesOf(failedSignUp, MAX_FAILURES / 2);

    expect((await logIn()).status).toBe(429);
    expect((await signUp()).status).toBe(429);
  });

  it("leaves a user who is already logged in alone", async () => {
    const { token } = (await signUp()).body.data;

    await statusesOf(() => failedLogIn(), MAX_FAILURES);

    expect((await failedLogIn()).status).toBe(429);

    const profile = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`);

    expect(profile.status).toBe(200);
  });
});

describe("PUT /api/auth/password — rate limit", () => {
  let token;

  // بدنه‌ی خالی پیش از bcrypt رد می‌شود ولی مثل رمز غلط شمرده می‌شود
  const changePassword = (body = {}, authorization = `Bearer ${token}`) =>
    request(app)
      .put("/api/auth/password")
      .set("Authorization", authorization)
      .send(body);

  beforeEach(async () => {
    token = (await signUp()).body.data.token;
  });

  it("blocks even the right current password after too many failures", async () => {
    const failures = await statusesOf(() => changePassword(), MAX_FAILURES);

    expect(failures).toEqual(repeated(400, MAX_FAILURES));

    const response = await changePassword({
      currentPassword: PASSWORD,
      newPassword: "new-secret456",
    });

    expect(response.status).toBe(429);
  });

  it("does not count requests with a bad token", async () => {
    const failures = await statusesOf(
      () => changePassword({}, "Bearer bad"),
      MAX_FAILURES,
    );

    expect(failures).toEqual(repeated(401, MAX_FAILURES));
    expect((await logIn()).status).toBe(200);
  });
});

describe("X-Forwarded-For", () => {
  // هر بار با یک IP تازه در هدر
  const failedLogInFrom = (server) => (i) =>
    failedLogIn(server).set("X-Forwarded-For", `10.0.0.${i + 1}`);

  it("cannot be forged to get more attempts when there is no proxy", async () => {
    // خود express-rate-limit درباره‌ی این هدر در لاگ هشدار می‌دهد
    vi.spyOn(console, "error").mockImplementation(() => {});

    const statuses = await statusesOf(failedLogInFrom(app), MAX_FAILURES + 1);

    expect(statuses).toEqual([...repeated(400, MAX_FAILURES), 429]);
  });

  it("separates users behind a proxy when TRUST_PROXY is set", async () => {
    // app.js این متغیر را فقط موقع بارگذاری می‌خواند، پس app تازه لازم است
    vi.stubEnv("TRUST_PROXY", "1");
    mongoose.deleteModel(/.*/);
    vi.resetModules();

    const { default: proxiedApp } = await import("../src/app.js");

    await statusesOf(() => failedLogInFrom(proxiedApp)(0), MAX_FAILURES);

    const sameUser = await failedLogInFrom(proxiedApp)(0);
    const otherUser = await failedLogInFrom(proxiedApp)(1);

    expect(sameUser.status).toBe(429);
    expect(otherUser.status).toBe(400);
  });
});
