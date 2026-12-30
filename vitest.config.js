import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    // دانلود باینری MongoDB، یک بار و قبل از همه‌ی فایل‌های تست
    globalSetup: ["tests/globalSetup.js"],
    setupFiles: ["tests/setup.js"],
    // بالا آمدن همزمان چند MongoDB روی ماشین کند ممکن است از ۱۰ ثانیه‌ی
    // پیش‌فرض beforeAll بیشتر طول بکشد.
    hookTimeout: 120_000,
    // تست‌هایی که چند bcrypt دارند روی سیستم شلوغ از ۵ ثانیه‌ی پیش‌فرض رد
    // می‌شوند. این فقط سقف است و تست سالم را کندتر نمی‌کند.
    testTimeout: 30_000,
  },
});
