import orderService from "../services/order.service.js";
import asyncHandler from "../middlewares/asyncHandler.middleware.js";

// POST /api/orders
const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.create(req.user.id, req.body);

  res.status(201).json({
    success: true,
    message: "سفارش با موفقیت ثبت شد",
    data: order,
  });
});

// GET /api/orders
const getOrders = asyncHandler(async (req, res) => {
  const orders = await orderService.getAll(req.user.id);

  res.status(200).json({
    success: true,
    message: "لیست سفارش‌ها دریافت شد",
    data: orders,
  });
});

// GET /api/orders/admin (ادمین)
const getAllOrders = asyncHandler(async (req, res) => {
  const { orders, total, page, pages } = await orderService.getAllForAdmin(
    req.query,
  );

  res.status(200).json({
    success: true,
    count: orders.length,
    total,
    page,
    pages,
    orders,
  });
});

// GET /api/orders/:id
const getOrderById = asyncHandler(async (req, res) => {
  const order = await orderService.getById(req.params.id, req.user.id);

  res.status(200).json({
    success: true,
    data: order,
  });
});

// PATCH /api/orders/:id/cancel
const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancel(req.params.id, req.user.id);

  res.status(200).json({
    success: true,
    message: "سفارش لغو شد و موجودی محصولات برگشت.",
    data: order,
  });
});

// PATCH /api/orders/:id/admin-cancel (ادمین)
const cancelOrderAsAdmin = asyncHandler(async (req, res) => {
  const order = await orderService.cancelAsAdmin(req.params.id);

  res.status(200).json({
    success: true,
    message: "سفارش لغو شد و موجودی محصولات برگشت.",
    order,
  });
});

// PATCH /api/orders/:id/status (ادمین)
const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateStatus(req.params.id, req.body.status);

  res.status(200).json({
    success: true,
    message: "وضعیت سفارش بروزرسانی شد",
    order,
  });
});

export default {
  createOrder,
  getOrders,
  getAllOrders,
  getOrderById,
  cancelOrder,
  cancelOrderAsAdmin,
  updateOrderStatus,
};
