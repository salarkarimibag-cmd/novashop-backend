import bcrypt from "bcrypt";
import { generateAccessToken } from "./jwt.service.js";
import AppError from "../utils/AppError.js";

import {
  createUser,
  findUserByPhone,
  findUserById,
} from "../repositories/user.repository.js";

export const registerUser = async (data) => {
  const existingUser = await findUserByPhone(data.phone);

  if (existingUser) {
    throw new AppError("این شماره قبلاً ثبت شده است", 409);
  }

  const hashedPassword = await bcrypt.hash(data.password, 10);

  // فقط فیلدهای مجاز به مدل داده می‌شوند تا کاربر نتواند
  // فیلدهایی مثل role را از طریق body تعیین کند (Mass Assignment)
  const user = await createUser({
    name: data.name,
    phone: data.phone,
    password: hashedPassword,
  });
  const token = generateAccessToken(user);
  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      phone: user.phone,
      role: user.role,
    },
  };
};
export const loginUser = async (phone, password) => {
  const user = await findUserByPhone(phone);

  // پیام «کاربر پیدا نشد» و «رمز اشتباه» عمداً یکسان است تا مهاجم
  // نتواند بفهمد کدام شماره‌ها در سایت ثبت‌نام کرده‌اند
  if (!user) {
    throw new AppError("شماره موبایل یا رمز عبور اشتباه است", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    throw new AppError("شماره موبایل یا رمز عبور اشتباه است", 401);
  }

  const token = generateAccessToken(user);

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      phone: user.phone,
      role: user.role,
    },
  };
};
export const getProfile = async (userId) => {
  const user = await findUserById(userId);

  if (!user) {
    throw new AppError("کاربر پیدا نشد", 404);
  }

  return user;
};
