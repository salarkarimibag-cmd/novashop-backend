import * as yup from "yup";

import { objectId } from "./common.validation.js";

// مسیرهایی که شناسه محصول را از پارامتر آدرس می‌گیرند.
//
// نام پارامتر اینجا id است (GET /api/products/:id)، در حالی که در
// cart.validation.js پارامتر productId نام دارد (DELETE /api/cart/:productId).
// چون نام پارامتر بخشی از اسکیماست، این دو قابل اشتراک نیستند.
export const productIdParamSchema = yup.object({
  id: objectId("شناسه محصول نامعتبر است").required("شناسه محصول الزامی است"),
});
