import orderService from "../services/order.service.js";

// POST /api/orders
export const createOrder = async (req, res, next) => {
  try {
    const order = await orderService.create(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: "سفارش با موفقیت ثبت شد",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/orders
export const getOrders = async (req, res, next) => {
  try {
    const orders = await orderService.getAll(req.user.id);

    res.status(200).json({
      success: true,
      message: "لیست سفارش‌ها دریافت شد",
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/orders/:id
export const getOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getById(req.params.id, req.user.id);

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};
