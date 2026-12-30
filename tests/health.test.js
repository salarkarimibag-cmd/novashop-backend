import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// setup.js قبل از تست‌ها به دیتابیس وصل می‌شود، ولی اینجا خود اتصال موضوع
// تست است. پس هر تست با اتصال بسته و app تازه شروع می‌کند، مثل پروسه‌ای
// که روی Vercel تازه بالا آمده.
let app;

beforeEach(async () => {
  await mongoose.disconnect();

  // app تازه مدل‌ها را دوباره ثبت می‌کند و Mongoose نام تکراری نمی‌پذیرد
  mongoose.deleteModel(/.*/);
  vi.resetModules();

  ({ default: app } = await import("../src/app.js"));
});

// پاک‌سازی setup.js بعد از این اجرا می‌شود و به اتصال باز نیاز دارد
afterEach(async () => {
  vi.restoreAllMocks();

  await mongoose.connect(process.env.MONGODB_URI);
});

describe("GET /health", () => {
  it("connects to the database when it is the first request", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, db: "connected" });
  });

  it("reports 503 when the connection fails, and recovers afterwards", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(mongoose, "connect").mockRejectedValueOnce(
      new Error("database is down"),
    );

    const failed = await request(app).get("/health");

    expect(failed.status).toBe(503);
    expect(failed.body).toEqual({ success: false, db: "disconnected" });

    const recovered = await request(app).get("/health");

    expect(recovered.status).toBe(200);
  });

  it("reports 503 when an open connection is lost", async () => {
    await request(app).get("/health").expect(200);

    await mongoose.disconnect();

    const response = await request(app).get("/health");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ success: false, db: "disconnected" });
  });
});
