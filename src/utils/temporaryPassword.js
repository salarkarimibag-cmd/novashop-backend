import { randomInt } from "node:crypto";

// بدون 0/o و 1/l/i و بدون حرف بزرگ: این رمز معمولاً تلفنی خوانده می‌شود و
// این‌ها با هم اشتباه گرفته می‌شوند.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const LENGTH = 10;

// randomInt از crypto، نه Math.random: خروجی Math.random قابل پیش‌بینی است
// و برای رمز عبور امن نیست.
export const generateTemporaryPassword = () =>
  Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
