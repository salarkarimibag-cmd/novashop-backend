import addressService from "../services/address.service.js";
import asyncHandler from "../middlewares/asyncHandler.middleware.js";

// GET /api/addresses
const getAll = asyncHandler(async (req, res) => {
  const addresses = await addressService.getAll(req.user.id);

  res.status(200).json({
    success: true,
    data: addresses,
  });
});

// GET /api/addresses/:id
const getById = asyncHandler(async (req, res) => {
  const address = await addressService.getById(req.params.id, req.user.id);

  res.status(200).json({
    success: true,
    data: address,
  });
});

// POST /api/addresses
const create = asyncHandler(async (req, res) => {
  const address = await addressService.create(req.user.id, req.body);

  res.status(201).json({
    success: true,
    message: "آدرس با موفقیت ایجاد شد.",
    data: address,
  });
});

// PUT /api/addresses/:id
const update = asyncHandler(async (req, res) => {
  const address = await addressService.update(
    req.params.id,
    req.user.id,
    req.body,
  );

  res.status(200).json({
    success: true,
    message: "آدرس با موفقیت ویرایش شد.",
    data: address,
  });
});

// DELETE /api/addresses/:id
const remove = asyncHandler(async (req, res) => {
  await addressService.remove(req.params.id, req.user.id);

  res.status(200).json({
    success: true,
    message: "آدرس با موفقیت حذف شد.",
  });
});

export default {
  getAll,
  getById,
  create,
  update,
  remove,
};
