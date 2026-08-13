import cartService from "../services/cart.service.js";

// دریافت Cart
const getCart = async (req, res, next) => {
  try {
    const cart = await cartService.getCart(req.user.id);

    res.status(200).json({
      success: true,
      message: "سبد خرید دریافت شد",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
};

// افزودن محصول
const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;

    const cart = await cartService.addToCart(req.user.id, productId, quantity);

    res.status(200).json({
      success: true,
      message: "محصول به سبد اضافه شد",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
};

// افزایش تعداد
const increaseQuantity = async (req, res, next) => {
  try {
    const cart = await cartService.increaseQuantity(
      req.user.id,
      req.params.productId,
    );

    res.status(200).json({
      success: true,
      message: "تعداد محصول افزایش یافت",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
};

// کاهش تعداد
const decreaseQuantity = async (req, res, next) => {
  try {
    const cart = await cartService.decreaseQuantity(
      req.user.id,
      req.params.productId,
    );

    res.status(200).json({
      success: true,
      message: "تعداد محصول کاهش یافت",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
};

// حذف محصول
const removeItem = async (req, res, next) => {
  try {
    const cart = await cartService.removeItem(
      req.user.id,
      req.params.productId,
    );

    res.status(200).json({
      success: true,
      message: "محصول حذف شد",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
};

// پاک کردن Cart
const clearCart = async (req, res, next) => {
  try {
    const cart = await cartService.clearCart(req.user.id);

    res.status(200).json({
      success: true,
      message: "سبد خرید خالی شد",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
};

// تعداد آیتم‌های سبد خرید
const getCartCount = async (req, res, next) => {
  try {
    const count = await cartService.getCartCount(req.user.id);

    res.status(200).json({
      success: true,
      data: { count },
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getCart,
  addToCart,
  increaseQuantity,
  decreaseQuantity,
  removeItem,
  clearCart,
  getCartCount,
};
