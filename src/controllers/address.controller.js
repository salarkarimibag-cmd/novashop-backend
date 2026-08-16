import addressService from "../services/address.service.js";

// GET /api/addresses
const getAll = async (req, res, next) => {
  try {
    const addresses = await addressService.getAll(req.user.id);

    res.status(200).json({
      success: true,
      data: addresses,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/addresses/:id
const getById = async (req, res, next) => {
  try {
    const address = await addressService.getById(req.params.id, req.user.id);

    res.status(200).json({
      success: true,
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/addresses
const create = async (req, res, next) => {
  try {
    const address = await addressService.create(req.user.id, req.body);

    res.status(201).json({
      success: true,
      message: "آدرس با موفقیت ایجاد شد.",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/addresses/:id
const update = async (req, res, next) => {
  try {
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
  } catch (error) {
    next(error);
  }
};

// DELETE /api/addresses/:id
const remove = async (req, res, next) => {
  try {
    await addressService.remove(req.params.id, req.user.id);

    res.status(200).json({
      success: true,
      message: "آدرس با موفقیت حذف شد.",
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getAll,
  getById,
  create,
  update,
  remove,
};
