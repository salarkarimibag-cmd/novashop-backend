import authService from "../services/auth.service.js";
import asyncHandler from "../middlewares/asyncHandler.middleware.js";

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);

  res.status(201).json({
    success: true,
    message: "ثبت نام موفق",
    data: result,
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.phone, req.body.password);

  res.status(200).json({
    success: true,
    message: "ورود موفق",
    data: result,
  });
});

// GET /api/auth/profile
const profile = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.authenticatedUser);

  res.status(200).json({
    success: true,
    data: user,
  });
});

// PUT /api/auth/profile
const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(
    req.authenticatedUser._id,
    req.body,
  );

  res.status(200).json({
    success: true,
    message: "پروفایل با موفقیت بروزرسانی شد",
    data: user,
  });
});

export default {
  register,
  login,
  profile,
  updateProfile,
};
