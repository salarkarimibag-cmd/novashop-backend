import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll } from "vitest";

import connectDB from "../src/config/db.js";

// هر فایل تست دیتابیس خودش را در حافظه می‌گیرد؛ تست‌ها هرگز به
// MONGODB_URI در .env (Atlas، دیتای واقعی) وصل نمی‌شوند.
//
// app.js خودش .env را نمی‌خواند و connectDB هم MONGODB_URI را فقط
// موقع اولین اتصال می‌خواند، پس کافی است اینجا قبل از اتصال مقدارش
// را عوض کنیم.

const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

// روی سیستم شلوغ بالا آمدن MongoDB گاهی از ۱۰ ثانیه‌ی پیش‌فرض کتابخانه
// بیشتر طول می‌کشد. باید کمتر از hookTimeout در vitest.config.js بماند،
// وگرنه به‌جای خطای روشن کتابخانه، فقط «hook timed out» دیده می‌شود.
const MONGO_LAUNCH_TIMEOUT_MS = 60_000;

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: MONGO_LAUNCH_TIMEOUT_MS },
  });

  const uri = mongo.getUri();

  // کمربند ایمنی: اگر روزی این فایل طوری تغییر کند که آدرس دیگری
  // برگرداند، تست به‌جای نوشتن روی دیتابیس واقعی همین‌جا متوقف شود.
  if (!LOCAL_HOSTS.includes(new URL(uri).hostname)) {
    throw new Error(`Refusing to run tests against a non-local database: ${uri}`);
  }

  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = "test-secret-at-least-32-characters-long";

  await connectDB();
});

// هر تست با دیتابیس خالی شروع می‌کند، پس ترتیب اجرای تست‌ها مهم نیست.
afterEach(async () => {
  const collections = Object.values(mongoose.connection.collections);

  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
