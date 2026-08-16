import * as yup from "yup";

import { objectId } from "./common.validation.js";

// مسیرهایی که شناسه آدرس را از پارامتر آدرس می‌گیرند
export const addressIdParamSchema = yup.object({
  id: objectId("شناسه آدرس نامعتبر است.").required("شناسه آدرس الزامی است."),
});

export const addressSchema = yup.object({
  fullName: yup.string().trim().required("نام و نام خانوادگی الزامی است."),

  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست.")
    .required("شماره موبایل الزامی است."),

  province: yup.string().trim().required("استان الزامی است."),

  city: yup.string().trim().required("شهر الزامی است."),

  street: yup.string().trim().required("آدرس الزامی است."),

  plaque: yup.string().trim().required("پلاک الزامی است."),

  unit: yup.string().trim().default(""),

  postalCode: yup
    .string()
    .trim()
    .matches(/^\d{10}$/, "کد پستی باید ۱۰ رقم باشد.")
    .required("کد پستی الزامی است."),

  // بدون default عمدی: باید «نفرستادن» از «false فرستادن» قابل تشخیص باشد.
  // در ویرایش، نفرستادن یعنی «به پیش‌فرض بودن کاری ندارم» — اگر اینجا
  // default(false) بگذاریم، هر ویرایشِ ساده آدرس را از پیش‌فرض درمی‌آورد.
  isDefault: yup.boolean(),
});
