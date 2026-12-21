import * as yup from "yup";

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

// مسیرهایی که شناسه سفارش را از پارامتر آدرس می‌گیرند
export const orderIdParamSchema = yup.object({
  id: objectId("شناسه سفارش نامعتبر است.").required("شناسه سفارش الزامی است."),
});
