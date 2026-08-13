import addressService from "../services/address.service.js";

class AddressController {
  async getAll(req, res, next) {
    try {
      const addresses = await addressService.getAll(req.user.id);

      res.status(200).json({
        success: true,
        data: addresses,
      });
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const address = await addressService.getById(req.params.id, req.user.id);

      res.status(200).json({
        success: true,
        data: address,
      });
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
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
  }

  async update(req, res, next) {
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
  }

  async remove(req, res, next) {
    try {
      await addressService.remove(req.params.id, req.user.id);

      res.status(200).json({
        success: true,
        message: "آدرس با موفقیت حذف شد.",
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new AddressController();
