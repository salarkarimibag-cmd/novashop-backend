import cartRepository from "../repositories/cart.repository.js";
import Product from "../models/product.model.js";
import AppError from "../utils/AppError.js";

// گرفتن ID محصول چه ObjectId باشد چه populate شده باشد
const getProductId = (product) => {
  if (!product) return null;

  return product._id ? product._id.toString() : product.toString();
};

// محاسبه مبلغ کل
const calculateTotal = (items) => {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
};

// دریافت Cart کاربر
const getCart = async (userId) => {
  let cart = await cartRepository.findByUser(userId);

  if (!cart) {
    cart = await cartRepository.create({
      user: userId,
      items: [],
      totalPrice: 0,
    });
  }

  return cart;
};

// افزودن محصول به Cart
const addToCart = async (userId, productId, quantity = 1) => {
  const product = await Product.findById(productId);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  if (product.stock < quantity) {
    throw new AppError("موجودی محصول کافی نیست", 400);
  }

  let cart = await cartRepository.findByUser(userId);

  if (!cart) {
    cart = await cartRepository.create({
      user: userId,
      items: [],
      totalPrice: 0,
    });
  }

  const existingItem = cart.items.find(
    (item) => getProductId(item.product) === productId,
  );

  if (existingItem) {
    const newQuantity = existingItem.quantity + quantity;

    if (newQuantity > product.stock) {
      throw new AppError("تعداد انتخابی بیشتر از موجودی است", 400);
    }

    existingItem.quantity = newQuantity;
  } else {
    cart.items.push({
      product: productId,

      quantity,

      price: product.discountPrice || product.price,
    });
  }

  cart.totalPrice = calculateTotal(cart.items);

  await cartRepository.save(cart);

  return await cartRepository.findByUser(userId);
};

// افزایش تعداد
const increaseQuantity = async (userId, productId) => {
  const cart = await cartRepository.findByUser(userId);

  if (!cart) {
    throw new AppError("سبد خرید وجود ندارد", 404);
  }

  const item = cart.items.find(
    (item) => getProductId(item.product) === productId,
  );

  if (!item) {
    throw new AppError("محصول داخل سبد نیست", 404);
  }

  const product = await Product.findById(productId);

  if (!product) {
    throw new AppError("محصول پیدا نشد", 404);
  }

  if (item.quantity >= product.stock) {
    throw new AppError("موجودی محصول کافی نیست", 400);
  }

  item.quantity++;

  cart.totalPrice = calculateTotal(cart.items);

  await cartRepository.save(cart);

  return await cartRepository.findByUser(userId);
};

// کاهش تعداد
const decreaseQuantity = async (userId, productId) => {
  const cart = await cartRepository.findByUser(userId);

  if (!cart) {
    throw new AppError("سبد خرید وجود ندارد", 404);
  }

  const item = cart.items.find(
    (item) => getProductId(item.product) === productId,
  );

  if (!item) {
    throw new AppError("محصول داخل سبد نیست", 404);
  }

  if (item.quantity > 1) {
    item.quantity--;
  }

  cart.totalPrice = calculateTotal(cart.items);

  await cartRepository.save(cart);

  return await cartRepository.findByUser(userId);
};

// حذف محصول
const removeItem = async (userId, productId) => {
  const cart = await cartRepository.findByUser(userId);

  if (!cart) {
    throw new AppError("سبد خرید وجود ندارد", 404);
  }

  cart.items = cart.items.filter(
    (item) => getProductId(item.product) !== productId,
  );

  cart.totalPrice = calculateTotal(cart.items);

  await cartRepository.save(cart);

  return await cartRepository.findByUser(userId);
};

// پاک کردن Cart
const clearCart = async (userId) => {
  const cart = await cartRepository.findByUser(userId);

  if (!cart) {
    throw new AppError("سبد خرید وجود ندارد", 404);
  }

  cart.items = [];

  cart.totalPrice = 0;

  await cartRepository.save(cart);

  return await cartRepository.findByUser(userId);
};

// تعداد آیتم‌های Cart
const getCartCount = async (userId) => {
  const cart = await cartRepository.findByUser(userId);

  if (!cart) return 0;

  return cart.items.reduce((count, item) => count + item.quantity, 0);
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
