// هر تابع کنترلر async همین سه خط را عیناً تکرار می‌کرد: try، await
// سرویس، و catch (error) { next(error); }. اینجا فقط یک‌بار نوشته
// شده؛ کنترلر دیگر لازم نیست خودش try/catch بنویسد، فقط باید به‌جای
// throw کردن، خطا را به next بدهد — که همین رفتار پیش‌فرض یک تابع
// async است.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
