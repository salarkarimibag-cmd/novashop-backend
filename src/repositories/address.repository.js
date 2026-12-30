import Address from "../models/address.model.js";

const create = async (data) => {
  return await Address.create(data);
};

const findByUser = async (userId) => {
  return await Address.find({ user: userId }).sort({
    isDefault: -1,
    createdAt: -1,
  });
};

const findByIdAndUser = async (id, userId) => {
  return await Address.findOne({
    _id: id,
    user: userId,
  });
};

const update = async (id, data) => {
  return await Address.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  });
};

// مالکیت داخل همین کوئری بررسی می‌شود. سند حذف‌شده را برمی‌گرداند، یا
// null اگر چنین آدرسی نبود یا مال کاربر دیگری بود.
const remove = async (id, userId) => {
  return await Address.findOneAndDelete({ _id: id, user: userId });
};

const clearDefault = async (userId) => {
  return await Address.updateMany({ user: userId }, { isDefault: false });
};

// چند آدرسِ مشخص را یک‌جا غیرپیش‌فرض می‌کند (مصرف‌کننده:
// src/scripts/fixAddressDefaults.js، برای آدرس‌های اضافیِ یک کاربر
// که هر کدام یک تعمیر جدا نمی‌خواهند).
const demoteMany = async (ids) => {
  return await Address.updateMany(
    { _id: { $in: ids } },
    { isDefault: false },
  );
};

const countByUser = async (userId) => {
  return await Address.countDocuments({
    user: userId,
  });
};

export default {
  create,
  findByUser,
  findByIdAndUser,
  update,
  remove,
  clearDefault,
  demoteMany,
  countByUser,
};
