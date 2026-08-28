import * as yup from "yup";

import { objectId } from "./common.validation.js";

// افزودن محصول به سبد خرید
export const addToCartSchema = yup.object({
  productId: objectId("شناسه محصول نامعتبر است").required(
    "شناسه محصول الزامی است",
  ),

  quantity: yup
    .number()
    .typeError("تعداد باید عدد باشد.")
    .integer("تعداد باید عدد صحیح باشد")
    .min(1, "تعداد باید حداقل ۱ باشد")
    .default(1),
});

// مسیرهایی که productId را از پارامتر آدرس می‌گیرند
export const productIdParamSchema = yup.object({
  productId: objectId("شناسه محصول نامعتبر است").required(
    "شناسه محصول الزامی است",
  ),
});
