import User from "../models/user.model.js";

export const createUser = async (data) => {
  return await User.create(data);
};

export const findUserByPhone = async (phone) => {
  return await User.findOne({ phone });
};

export const findUserById = async (id) => {
  return await User.findById(id).select("-password");
};
