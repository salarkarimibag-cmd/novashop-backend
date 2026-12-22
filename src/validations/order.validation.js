import * as yup from "yup";

import { REQUIRED_STATUS } from "../utils/orderStatus.js";
import { objectId } from "./common.validation.js";

// همین اسکیما برای POST /api/orders و POST /api/checkout استفاده می‌شود،
// چون هر دو دقیقاً یک سفارش می‌سازند
export const orderSchema = yup.object({
  addressId: objectId("شناسه آدرس نامعتبر است.").required("آدرس الزامی است."),

  // تا وقتی درگاه بانکی وصل نشده، پرداخت در محل تنها روش واقعی است.
  // سفارش «online» هیچ راهی برای پرداخت شدن ندارد و برای همیشه در
  // paymentStatus: "pending" می‌ماند، پس همین‌جا رد می‌شود. "online"
  // عمداً در enum مدل باقی مانده تا با وصل شدن درگاه فقط این‌جا عوض شود.
  //
  // یک test به‌جای oneOf + notOneOf: با abortEarly: false هر دو پیام
  // با هم برمی‌گشتند؛ این‌طور همیشه دقیقاً یک پیام روشن برمی‌گردد.
  paymentMethod: yup
    .string()
    .default("cash")
    .test("payment-method", function checkPaymentMethod(value) {
      if (value === "cash") return true;

      return this.createError({
        message:
          value === "online"
            ? "پرداخت آنلاین هنوز فعال نیست؛ لطفاً پرداخت در محل را انتخاب کنید."
            : "روش پرداخت نامعتبر است.",
      });
    }),
});

// وضعیت‌هایی که ادمین می‌تواند سفارش را به آن‌ها ببرد. "pending" نقطه‌ی
// شروع است و "cancelled" مسیر جدا دارد، پس هیچ‌کدام پذیرفته نمی‌شوند.
// این‌که سفارش الان آماده‌ی این تغییر هست یا نه، قانون کسب‌وکار است و
// در سرویس بررسی می‌شود.
export const updateOrderStatusSchema = yup.object({
  status: yup
    .string()
    .oneOf(Object.keys(REQUIRED_STATUS), "وضعیت سفارش نامعتبر است.")
    .required("وضعیت سفارش الزامی است."),
});

// مسیرهایی که شناسه سفارش را از پارامتر آدرس می‌گیرند
export const orderIdParamSchema = yup.object({
  id: objectId("شناسه سفارش نامعتبر است.").required("شناسه سفارش الزامی است."),
});
