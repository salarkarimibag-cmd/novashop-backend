import orderRepository from "../repositories/order.repository.js";
import addressRepository from "../repositories/address.repository.js";
import cartRepository from "../repositories/cart.repository.js";
import productRepository from "../repositories/product.repository.js";
import AppError from "../utils/AppError.js";

const FREE_SHIPPING_THRESHOLD = 5_000_000;
const SHIPPING_COST = 150_000;

// موجودی همه محصولات را رزرو می‌کند.
// اگر حتی یکی کم بیاورد، رزروهای موفق برگردانده می‌شوند.
const reserveStock = async (items) => {
  const results = await Promise.all(
    items.map(async (item) => ({
      item,
      reserved: await productRepository.decreaseStock(
        item.product,
        item.quantity,
      ),
    })),
  );

  const failed = results.filter((result) => !result.reserved);

  if (failed.length > 0) {
    await releaseStock(
      results.filter((result) => result.reserved).map((result) => result.item),
    );

    const titles = failed.map((result) => result.item.title).join("، ");

    throw new AppError(`موجودی این محصولات کافی نیست: ${titles}`, 400);
  }
};

// برگرداندن موجودی رزروشده
const releaseStock = async (items) => {
  await Promise.all(
    items.map((item) =>
      productRepository.increaseStock(item.product, item.quantity),
    ),
  );
};

class OrderService {
  async getAll(userId) {
    return await orderRepository.findByUser(userId);
  }

  async getById(id, userId) {
    const order = await orderRepository.findByIdAndUser(id, userId);

    if (!order) {
      throw new AppError("سفارش مورد نظر یافت نشد.", 404);
    }

    return order;
  }

  async create(userId, data) {
    // آدرس باید وجود داشته باشد و متعلق به همین کاربر باشد
    const address = await addressRepository.findByIdAndUser(
      data.addressId,
      userId,
    );

    if (!address) {
      throw new AppError("آدرس انتخاب شده معتبر نیست.", 400);
    }

    const cart = await cartRepository.findByUser(userId);

    if (!cart || cart.items.length === 0) {
      throw new AppError("سبد خرید خالی است.", 400);
    }

    let subtotal = 0;

    // قیمت‌ها از خود محصول خوانده می‌شوند، نه از snapshot سبد خرید،
    // تا کاربر نتواند با قیمت قدیمیِ داخل سبد خرید کند
    const items = cart.items.map((item) => {
      if (!item.product) {
        throw new AppError("یکی از محصولات سبد خرید دیگر موجود نیست.", 400);
      }

      const product = item.product;
      const price = product.discountPrice || product.price;

      subtotal += price * item.quantity;

      return {
        product: product._id,
        title: product.title,
        image: product.images?.[0] || "",
        price,
        quantity: item.quantity,
      };
    });

    const shippingCost =
      subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;

    const discount = 0;
    const totalPrice = subtotal + shippingCost - discount;

    // از این نقطه به بعد موجودی انبار کم شده است
    await reserveStock(items);

    let order;

    try {
      order = await orderRepository.create({
        user: userId,
        address: address._id,
        items,
        subtotal,
        shippingCost,
        discount,
        totalPrice,
        paymentMethod: data.paymentMethod,
        paymentStatus: "pending",
        status: "pending",
      });
    } catch (error) {
      // سفارش ثبت نشد، پس موجودی نباید کم بماند
      await releaseStock(items);

      throw error;
    }

    // خالی کردن سبد بعد از ثبت سفارش
    cart.items = [];
    cart.totalPrice = 0;

    await cartRepository.save(cart);

    return order;
  }
}

export default new OrderService();
