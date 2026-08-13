import Cart from "../models/cart.model.js";

// پیدا کردن سبد خرید کاربر
const findByUser = async (userId) => {
  return await Cart.findOne({
    user: userId,
  }).populate("items.product");
};

// ساخت سبد خرید جدید
const create = async (data) => {
  const cart = await Cart.create(data);

  return await cart.populate("items.product");
};

// بروزرسانی کامل Cart
const update = async (cartId, data) => {
  return await Cart.findByIdAndUpdate(cartId, data, {
    returnDocument: "after",
  }).populate("items.product");
};

// پیدا کردن با ID
const findById = async (cartId) => {
  return await Cart.findById(cartId).populate("items.product");
};

// حذف کامل Cart
const remove = async (cartId) => {
  return await Cart.findByIdAndDelete(cartId);
};

// ذخیره تغییرات
const save = async (cart) => {
  return await cart.save();
};

// بروزرسانی آیتم‌های Cart
const updateItems = async (userId, items, totalPrice) => {
  return await Cart.findOneAndUpdate(
    {
      user: userId,
    },
    {
      items,
      totalPrice,
    },
    {
      returnDocument: "after",
    },
  ).populate("items.product");
};

// خالی کردن سبد خرید
const clearCart = async (userId) => {
  return await Cart.findOneAndUpdate(
    {
      user: userId,
    },
    {
      items: [],
      totalPrice: 0,
    },
    {
      returnDocument: "after",
    },
  ).populate("items.product");
};

export default {
  findByUser,
  create,
  update,
  updateItems,
  findById,
  remove,
  save,
  clearCart,
};
