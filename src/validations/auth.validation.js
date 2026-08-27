import * as yup from "yup";

// نکته: روی password عمداً trim() نیست.
// اگر ثبت‌نام رمز را trim کند ولی ورود نکند (یا برعکس)، کاربری که
// رمزش با فاصله شروع یا تمام می‌شود دیگر نمی‌تواند وارد شود. رمز عبور
// باید دقیقاً همان چیزی بماند که کاربر تایپ کرده.

export const registerSchema = yup.object({
  name: yup.string().trim().required("نام الزامی است"),

  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required("شماره موبایل الزامی است"),

  password: yup
    .string()
    .min(6, "رمز عبور باید حداقل ۶ کاراکتر باشد")
    .required("رمز عبور الزامی است"),
});

export const updateProfileSchema = yup.object({
  name: yup.string().trim().required("نام الزامی است"),

  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required("شماره موبایل الزامی است"),
});

export const loginSchema = yup.object({
  phone: yup
    .string()
    .trim()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required("شماره موبایل الزامی است"),

  password: yup.string().required("رمز عبور الزامی است"),
});
