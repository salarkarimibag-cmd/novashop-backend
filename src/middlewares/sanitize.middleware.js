// کلیدهایی که در MongoDB معنای عملگر دارند و نباید از سمت کاربر بیایند
const FORBIDDEN_KEY = /^\$|\./;

const sanitizeValue = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value === null || typeof value !== "object") {
    return value;
  }

  const clean = {};

  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEY.test(key)) continue;

    clean[key] = sanitizeValue(item);
  }

  return clean;
};

// جلوگیری از NoSQL Injection در بدنه درخواست.
// req.query در Express 5 فقط‌خواندنی است و با query parser پیش‌فرض
// («simple») اصلاً آبجکت تولید نمی‌کند، پس نیازی به پاکسازی ندارد.
const sanitizeBody = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }

  next();
};

export default sanitizeBody;
