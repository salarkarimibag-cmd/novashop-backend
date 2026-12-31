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

// PUT /api/auth/password
const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.authenticatedUser._id,
    req.body,
  );

  res.status(200).json({
    success: true,
    message: "رمز عبور تغییر کرد",
    data: result,
  });
});

// GET /api/auth/users
const getUsers = asyncHandler(async (req, res) => {
  const { users, total, page, pages } = await authService.getUsers(req.query);

  res.status(200).json({
    success: true,
    count: users.length,
    total,
    page,
    pages,
    users,
  });
});

// PATCH /api/auth/users/:id/status
const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await authService.updateUserStatus(
    req.authenticatedUser._id,
    req.params.id,
    req.body.isActive,
  );

  res.status(200).json({
    success: true,
    message: user.isActive ? "کاربر فعال شد" : "کاربر غیرفعال شد",
    user,
  });
});

// PATCH /api/auth/users/:id/role
const updateUserRole = asyncHandler(async (req, res) => {
  const user = await authService.updateUserRole(
    req.authenticatedUser._id,
    req.params.id,
    req.body.role,
  );

  res.status(200).json({
    success: true,
    message: "نقش کاربر بروزرسانی شد",
    user,
  });
});

// POST /api/auth/users/:id/temporary-password
const setTemporaryPassword = asyncHandler(async (req, res) => {
  const { user, temporaryPassword } = await authService.setTemporaryPassword(
    req.authenticatedUser._id,
    req.params.id,
  );

  res.status(200).json({
    success: true,
    message: "رمز موقت ساخته شد",
    user,
    temporaryPassword,
  });
});

export default {
  register,
  login,
  profile,
  updateProfile,
  changePassword,
  getUsers,
  updateUserStatus,
  updateUserRole,
  setTemporaryPassword,
};
