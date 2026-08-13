import * as yup from "yup";

import { objectId } from "./common.validation.js";

// همین اسکیما برای POST /api/orders و POST /api/checkout استفاده می‌شود،
// چون هر دو دقیقاً یک سفارش می‌سازند
export const orderSchema = yup.object({
  addressId: objectId("شناسه آدرس نامعتبر است.").required("آدرس الزامی است."),

  paymentMethod: yup
    .string()
    .oneOf(["cash", "online"], "روش پرداخت نامعتبر است.")
    .default("online"),
});

// مسیرهایی که شناسه سفارش را از پارامتر آدرس می‌گیرند
export const orderIdParamSchema = yup.object({
  id: objectId("شناسه سفارش نامعتبر است.").required("شناسه سفارش الزامی است."),
});
