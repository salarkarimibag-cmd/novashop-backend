import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    setupFiles: ["tests/setup.js"],
    // اولین اجرا باینری MongoDB را دانلود می‌کند (حدود ۷۰ مگابایت)؛
    // ۱۰ ثانیه‌ی پیش‌فرض برای beforeAll کافی نیست.
    hookTimeout: 120_000,
  },
});
