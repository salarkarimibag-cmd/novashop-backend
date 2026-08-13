import * as yup from "yup";

export const registerSchema = yup.object({
  name: yup.string().required(),

  phone: yup
    .string()
    .matches(/^09\d{9}$/, "شماره موبایل معتبر نیست")
    .required(),

  password: yup.string().min(6).required(),
});

export const loginSchema = yup.object({
  phone: yup
    .string()
    .matches(/^09\d{9}$/)
    .required(),

  password: yup.string().required(),
});
