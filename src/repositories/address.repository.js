import Address from "../models/address.model.js";

class AddressRepository {
  async create(data) {
    return await Address.create(data);
  }

  async findByUser(userId) {
    return await Address.find({ user: userId }).sort({
      isDefault: -1,
      createdAt: -1,
    });
  }

  async findById(id) {
    return await Address.findById(id);
  }

  async findByIdAndUser(id, userId) {
    return await Address.findOne({
      _id: id,
      user: userId,
    });
  }

  async update(id, data) {
    return await Address.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    });
  }

  async delete(id) {
    return await Address.findByIdAndDelete(id);
  }

  async clearDefault(userId) {
    return await Address.updateMany({ user: userId }, { isDefault: false });
  }

  async countByUser(userId) {
    return await Address.countDocuments({
      user: userId,
    });
  }
}

export default new AddressRepository();
