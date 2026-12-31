import User from "../models/user.model.js";

const create = async (data) => {
  return await User.create(data);
};

const findByPhone = async (phone) => {
  return await User.findOne({ phone });
};

// بدون فیلد password، چون این متد برای نمایش و بررسی وضعیت کاربر
// استفاده می‌شود نه برای احراز هویت
const findById = async (id) => {
  return await User.findById(id).select("-password");
};

// فقط هش رمز، برای بررسی رمز فعلی. null یعنی کاربر دیگر وجود ندارد
const findPasswordHash = async (id) => {
  const user = await User.findById(id).select("password").lean();

  return user?.password ?? null;
};

const updateById = async (id, data) => {
  return await User.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  }).select("-password");
};

// رمز و tokenVersion در یک کوئری عوض می‌شوند، تا هیچ‌وقت رمز تازه با
// توکن‌های قدیمیِ هنوز معتبر کنار هم نماند.
const replaceMatchingPassword = async (filter, hashedPassword) => {
  return await User.findOneAndUpdate(
    filter,
    { $set: { password: hashedPassword }, $inc: { tokenVersion: 1 } },
    { returnDocument: "after", runValidators: true },
  ).select("-password");
};

const replacePassword = async (id, hashedPassword) =>
  await replaceMatchingPassword({ _id: id }, hashedPassword);

// فقط وقتی می‌نویسد که رمز هنوز همان رمزِ بررسی‌شده باشد. وگرنه کسی که رمز
// قدیمی را دارد، می‌توانست رمز موقتی را که ادمین همان لحظه ساخته پاک کند.
const changePassword = async (id, currentHash, hashedPassword) =>
  await replaceMatchingPassword({ _id: id, password: currentHash }, hashedPassword);

// بدون password، برای فهرست ادمین. هر دو کوئری همزمان اجرا می‌شوند،
// نه پشت سر هم — همان الگوی productRepository.findManyWithCount
const findAllWithCount = async ({ skip, limit }) => {
  const [items, total] = await Promise.all([
    User.find().select("-password").sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(),
  ]);

  return { items, total };
};

export default {
  create,
  findByPhone,
  findById,
  findPasswordHash,
  updateById,
  replacePassword,
  changePassword,
  findAllWithCount,
};
