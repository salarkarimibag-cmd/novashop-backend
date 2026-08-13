// اعتبارسنجی ورودی در لایه Route، قبل از رسیدن به Controller.
// مقدار تمیزشده جایگزین ورودی خام می‌شود تا لایه‌های بعدی
// همیشه با داده معتبر کار کنند.
//
// فقط "body" و "params" پشتیبانی می‌شوند؛ req.query در Express 5
// فقط‌خواندنی است و قابل جایگزینی نیست — پارامترهای query را
// سرویس مربوطه خودش نرمال می‌کند (نمونه: product.service.js).
const validate =
  (schema, source = "body") =>
  async (req, res, next) => {
    try {
      req[source] = await schema.validate(req[source], {
        abortEarly: false,
        stripUnknown: true,
      });

      next();
    } catch (error) {
      next(error);
    }
  };

export default validate;
