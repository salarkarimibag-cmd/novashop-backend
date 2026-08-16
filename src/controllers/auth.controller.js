import authService from "../services/auth.service.js";

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const result = await authService.register(req.body);

    res.status(201).json({
      success: true,
      message: "ثبت نام موفق",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body.phone, req.body.password);

    res.status(200).json({
      success: true,
      message: "ورود موفق",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/auth/profile
const profile = async (req, res, next) => {
  try {
    const user = await authService.getProfile(req.authenticatedUser);

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  register,
  login,
  profile,
};
