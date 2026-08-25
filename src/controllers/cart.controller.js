import cartService from "../services/cart.service.js";
import asyncHandler from "../middlewares/asyncHandler.middleware.js";

// دریافت Cart
const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.id);

  res.status(200).json({
    success: true,
    message: "سبد خرید دریافت شد",
    data: cart,
  });
});

// افزودن محصول
const addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity } = req.body;

  const cart = await cartService.addToCart(req.user.id, productId, quantity);

  res.status(200).json({
    success: true,
    message: "محصول به سبد اضافه شد",
    data: cart,
  });
});

// افزایش تعداد
const increaseQuantity = asyncHandler(async (req, res) => {
  const cart = await cartService.increaseQuantity(
    req.user.id,
    req.params.productId,
  );

  res.status(200).json({
    success: true,
    message: "تعداد محصول افزایش یافت",
    data: cart,
  });
});

// کاهش تعداد
const decreaseQuantity = asyncHandler(async (req, res) => {
  const cart = await cartService.decreaseQuantity(
    req.user.id,
    req.params.productId,
  );

  res.status(200).json({
    success: true,
    message: "تعداد محصول کاهش یافت",
    data: cart,
  });
});

// حذف محصول
const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(
    req.user.id,
    req.params.productId,
  );

  res.status(200).json({
    success: true,
    message: "محصول حذف شد",
    data: cart,
  });
});

// پاک کردن Cart
const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearCart(req.user.id);

  res.status(200).json({
    success: true,
    message: "سبد خرید خالی شد",
    data: cart,
  });
});

// تعداد آیتم‌های سبد خرید
const getCartCount = asyncHandler(async (req, res) => {
  const count = await cartService.getCartCount(req.user.id);

  res.status(200).json({
    success: true,
    data: { count },
  });
});

export default {
  getCart,
  addToCart,
  increaseQuantity,
  decreaseQuantity,
  removeItem,
  clearCart,
  getCartCount,
};
