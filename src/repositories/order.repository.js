import Order from "../models/order.model.js";

class OrderRepository {
  async create(data) {
    const order = await Order.create(data);

    return await Order.findById(order._id)
      .populate("address")
      .populate("items.product");
  }

  async findByUser(userId) {
    return await Order.find({
      user: userId,
    })
      .populate("address")
      .populate("items.product")
      .sort({
        createdAt: -1,
      });
  }

  async findById(id) {
    return await Order.findById(id)
      .populate("address")
      .populate("items.product");
  }

  async findByIdAndUser(id, userId) {
    return await Order.findOne({
      _id: id,
      user: userId,
    })
      .populate("address")
      .populate("items.product");
  }

  async update(id, data) {
    return await Order.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    });
  }

  async delete(id) {
    return await Order.findByIdAndDelete(id);
  }

  async updateStatus(id, status) {
    return await Order.findByIdAndUpdate(
      id,
      { status },
      {
        returnDocument: "after",
      },
    );
  }

  async updatePaymentStatus(id, paymentStatus) {
    return await Order.findByIdAndUpdate(
      id,
      {
        paymentStatus,
      },
      {
        returnDocument: "after",
      },
    );
  }

  async countByUser(userId) {
    return await Order.countDocuments({
      user: userId,
    });
  }
}

export default new OrderRepository();
