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

const updateById = async (id, data) => {
  return await User.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  }).select("-password");
};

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
  updateById,
  findAllWithCount,
};
