import checkoutService from "../services/checkout.service.js";

const createCheckout = async (req, res, next) => {
  try {
    const checkout = await checkoutService.createCheckout(
      req.user.id,
      req.body,
    );

    res.status(201).json({
      success: true,
      message: "اطلاعات Checkout ثبت شد",
      data: checkout,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  createCheckout,
};
