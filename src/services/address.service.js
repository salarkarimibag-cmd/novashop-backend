import addressRepository from "../repositories/address.repository.js";
import AppError from "../utils/AppError.js";

class AddressService {
  async getAll(userId) {
    return await addressRepository.findByUser(userId);
  }

  async getById(id, userId) {
    const address = await addressRepository.findByIdAndUser(id, userId);

    if (!address) {
      throw new AppError("آدرس مورد نظر یافت نشد.", 404);
    }

    return address;
  }

  async create(userId, data) {
    const addressCount = await addressRepository.countByUser(userId);

    let isDefault = data.isDefault ?? false;

    // اولین آدرس کاربر همیشه پیش‌فرض می‌شود
    if (addressCount === 0) {
      isDefault = true;
    }

    // اگر کاربر آدرس جدید را پیش‌فرض انتخاب کرده باشد
    if (isDefault) {
      await addressRepository.clearDefault(userId);
    }

    return await addressRepository.create({
      ...data,
      user: userId,
      isDefault,
    });
  }

  async update(id, userId, data) {
    const address = await addressRepository.findByIdAndUser(id, userId);

    if (!address) {
      throw new AppError("آدرس مورد نظر یافت نشد.", 404);
    }

    if (data.isDefault) {
      await addressRepository.clearDefault(userId);
    }

    return await addressRepository.update(id, data);
  }

  async remove(id, userId) {
    const address = await addressRepository.findByIdAndUser(id, userId);

    if (!address) {
      throw new AppError("آدرس مورد نظر یافت نشد.", 404);
    }

    await addressRepository.delete(id);

    // اگر آدرس حذف‌شده پیش‌فرض بود،
    // اولین آدرس باقی‌مانده را پیش‌فرض کن.
    if (address.isDefault) {
      const addresses = await addressRepository.findByUser(userId);

      if (addresses.length > 0) {
        await addressRepository.update(addresses[0]._id, {
          isDefault: true,
        });
      }
    }

    return address;
  }
}

export default new AddressService();
