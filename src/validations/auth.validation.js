import * as yup from "yup";

import { objectId } from "./common.validation.js";

// نکته: روی password عمداً trim() نیست.
// اگر ثبت‌نام رمز را trim کند ولی ورود نکند (یا برعکس)، کاربری که
// رمزش با فاصله شروع یا تمام می‌شود دیگر نمی‌تواند وارد شود. رمز عبور
// باید دقیقاً همان چیزی بماند که کاربر تایپ کرده.

// قانون رمز تازه، مشترک بین ثبت‌نام و تغییر رمز
const newPassword = () =>
  yup
    .string()
    .min(6, "رمز عبور باید حداقل ۶ کاراکتر باشد")
    .required("رمز عبور الزامی است");

export const registerSchema = yup.object({
  name: yup.string().trim().required("نام الزامی است"),

  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required("شماره موبایل الزامی است"),

  password: newPassword(),
});

export const updateProfileSchema = yup.object({
  name: yup.string().trim().required("نام الزامی است"),

  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required("شماره موبایل الزامی است"),
});

export const changePasswordSchema = yup.object({
  currentPassword: yup.string().required("رمز عبور فعلی الزامی است"),

  newPassword: newPassword().notOneOf(
    [yup.ref("currentPassword")],
    "رمز عبور جدید باید با رمز فعلی فرق داشته باشد",
  ),
});

export const loginSchema = yup.object({
  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required("شماره موبایل الزامی است"),

  password: yup.string().required("رمز عبور الزامی است"),
});

// مسیرهای ادمین که شناسه‌ی کاربر را از پارامتر آدرس می‌گیرند
// (PATCH /api/auth/users/:id/...)
export const userIdParamSchema = yup.object({
  id: objectId("شناسه کاربر نامعتبر است").required("شناسه کاربر الزامی است"),
});

// دو اسکیمای جدا برای وضعیت و نقش، نه یک PATCH ترکیبی: این دو کنترل
// از نظر UI و معنایی مستقل‌اند (یک دکمه‌ی toggle در برابر یک select)،
// و اگر یک بدنه‌ی مشترک اختیاری می‌ساختیم، «فیلد نیامده» و «کاربر
// عمداً نخواسته تغییرش بدهد» قابل تشخیص نبود — همان استدلالی که
// productSchema برای اجباری‌بودنِ فیلدها به‌جای پارشیال دارد.
export const updateUserStatusSchema = yup.object({
  isActive: yup.boolean().required("فیلد isActive الزامی است"),
});

export const updateUserRoleSchema = yup.object({
  role: yup
    .string()
    .oneOf(["user", "admin"], "نقش نامعتبر است")
    .required("نقش الزامی است"),
});
