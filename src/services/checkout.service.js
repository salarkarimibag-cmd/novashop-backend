import cartRepository from "../repositories/cart.repository.js";
import addressRepository from "../repositories/address.repository.js";
import AppError from "../utils/AppError.js";
import orderService from "./order.service.js";

const createCheckout = async (userId, data) => {
  // Cart
  const cart = await cartRepository.findByUser(userId);

  if (!cart || cart.items.length === 0) {
    throw new AppError("سبد خرید خالی است", 400);
  }

  // Address
  const shippingAddress = await addressRepository.findById(data.addressId);

  if (!shippingAddress) {
    throw new AppError("آدرس پیدا نشد", 404);
  }

  // مالکیت آدرس
  if (shippingAddress.user.toString() !== userId.toString()) {
    throw new AppError("این آدرس متعلق به شما نیست", 403);
  }

  return await orderService.create(userId, data);
};

export default {
  createCheckout,
};
