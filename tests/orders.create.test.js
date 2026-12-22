import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import Cart from "../src/models/cart.model.js";
import Order from "../src/models/order.model.js";
import Product from "../src/models/product.model.js";
import productRepository from "../src/repositories/product.repository.js";
import { SHIPPING_COST } from "../src/utils/shipping.js";
import { register } from "./helpers.js";

const ADDRESS = {
  fullName: "Test User",
  phone: "09120000000",
  province: "Tehran",
  city: "Tehran",
  street: "Test Street",
  plaque: "1",
  unit: "2",
  postalCode: "1234567890",
};

let customer;
let addressId;

const createProduct = (title, overrides = {}) =>
  Product.create({
    title,
    slug: title,
    price: 1_000_000,
    stock: 10,
    images: [`/${title}.webp`],
    ...overrides,
  });

const addToCart = async (user, product, quantity = 1) => {
  const response = await request(app)
    .post("/api/cart/add")
    .set("Authorization", user.token)
    .send({ productId: product.id, quantity });

  expect(response.status).toBe(200);
};

const createAddress = async (user) => {
  const response = await request(app)
    .post("/api/addresses")
    .set("Authorization", user.token)
    .send(ADDRESS);

  return response.body.data._id;
};

const placeOrder = (user, body, path = "/api/orders") =>
  request(app).post(path).set("Authorization", user.token).send(body);

const stockOf = async (product) => (await Product.findById(product.id)).stock;

// مستقیم از دیتابیس، نه از GET /api/cart که سبد را موقع خواندن تعمیر می‌کند
const cartOf = async (user) => {
  const cart = await Cart.findOne({ user: user.id }).lean();

  return cart.items.map((item) => [String(item.product), item.quantity]);
};

beforeEach(async () => {
  customer = await register("Customer", "09120000001");
  addressId = await createAddress(customer);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("placing an order", () => {
  // POST /api/checkout نام دیگری برای همین عملیات است و نباید از آن جدا شود
  it.each(["/api/orders", "/api/checkout"])(
    "%s creates the order, takes the stock and empties the cart",
    async (path) => {
      const shoe = await createProduct("shoe");
      const shirt = await createProduct("shirt", { price: 500_000 });

      await addToCart(customer, shoe, 2);
      await addToCart(customer, shirt, 1);

      const response = await placeOrder(customer, { addressId }, path);

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        user: customer.id,
        address: ADDRESS,
        items: [
          { title: "shoe", image: "/shoe.webp", price: 1_000_000, quantity: 2 },
          { title: "shirt", image: "/shirt.webp", price: 500_000, quantity: 1 },
        ],
        subtotal: 2_500_000,
        shippingCost: SHIPPING_COST,
        discount: 0,
        totalPrice: 2_500_000 + SHIPPING_COST,
        paymentMethod: "cash",
        paymentStatus: "pending",
        status: "pending",
      });

      expect(await stockOf(shoe)).toBe(8);
      expect(await stockOf(shirt)).toBe(9);
      expect(await cartOf(customer)).toEqual([]);
    },
  );

  it("charges the current price, not the one stored when the item was added", async () => {
    const product = await createProduct("shoe");

    await addToCart(customer, product);
    await Product.findByIdAndUpdate(product.id, {
      price: 2_000_000,
      discountPrice: 1_500_000,
    });

    const response = await placeOrder(customer, { addressId });

    expect(response.body.data.items[0].price).toBe(1_500_000);
    expect(response.body.data.subtotal).toBe(1_500_000);
  });

  it("ignores amounts, user and status sent by the client", async () => {
    await addToCart(customer, await createProduct("shoe"));

    const response = await placeOrder(customer, {
      addressId,
      totalPrice: 1,
      user: new mongoose.Types.ObjectId(),
      status: "delivered",
      paymentStatus: "paid",
    });

    expect(response.body.data).toMatchObject({
      user: customer.id,
      totalPrice: 1_000_000 + SHIPPING_COST,
      status: "pending",
      paymentStatus: "pending",
    });
  });

  it("keeps the order as it was after the product and address change", async () => {
    const product = await createProduct("shoe");

    await addToCart(customer, product);

    const order = await placeOrder(customer, { addressId });

    await Product.findByIdAndUpdate(product.id, { title: "renamed", price: 9 });
    await request(app)
      .put(`/api/addresses/${addressId}`)
      .set("Authorization", customer.token)
      .send({ ...ADDRESS, city: "Isfahan" });

    const response = await request(app)
      .get(`/api/orders/${order.body.data._id}`)
      .set("Authorization", customer.token);

    expect(response.body.data.address.city).toBe("Tehran");
    expect(response.body.data.items[0]).toMatchObject({
      title: "shoe",
      price: 1_000_000,
    });
  });
});

describe("refusing an order", () => {
  it("rejects an empty cart", async () => {
    const response = await placeOrder(customer, { addressId });

    expect(response.status).toBe(400);
    expect(await Order.countDocuments()).toBe(0);
  });

  it.each(["/api/orders", "/api/checkout"])(
    "%s rejects online payment while there is no gateway",
    async (path) => {
      const product = await createProduct("shoe");

      await addToCart(customer, product);

      const response = await placeOrder(
        customer,
        { addressId, paymentMethod: "online" },
        path,
      );

      expect(response.status).toBe(400);
      expect(await stockOf(product)).toBe(10);
      expect(await cartOf(customer)).toEqual([[product.id, 1]]);
    },
  );

  // اگر پاسخ این دو فرق کند، می‌شود فهمید کدام شناسه‌های آدرس واقعی‌اند
  it("answers the same for someone else's address and one that does not exist", async () => {
    const product = await createProduct("shoe");
    const other = await register("Other", "09120000002");
    const otherAddressId = await createAddress(other);

    await addToCart(customer, product);

    const foreign = await placeOrder(customer, { addressId: otherAddressId });
    const missing = await placeOrder(customer, {
      addressId: new mongoose.Types.ObjectId(),
    });

    expect(foreign.status).toBe(400);
    expect(missing.status).toBe(400);
    expect(foreign.body).toEqual(missing.body);
    expect(await cartOf(customer)).toEqual([[product.id, 1]]);
  });
});

// بعد از برداشتن سبد، هر شکستی باید موجودی و سبد را به حالت قبل برگرداند
describe("undoing a failed order", () => {
  let shoe;
  let shirt;

  beforeEach(async () => {
    shoe = await createProduct("shoe");
    shirt = await createProduct("shirt");

    await addToCart(customer, shoe, 2);
    await addToCart(customer, shirt, 3);
  });

  const expectNothingChanged = async ({ shirtStock = 10 } = {}) => {
    expect(await Order.countDocuments()).toBe(0);
    expect(await stockOf(shoe)).toBe(10);
    expect(await stockOf(shirt)).toBe(shirtStock);
    expect(await cartOf(customer)).toEqual([
      [shoe.id, 2],
      [shirt.id, 3],
    ]);
  };

  it("names the product that ran out and undoes the rest", async () => {
    await Product.findByIdAndUpdate(shirt.id, { stock: 1 });

    const response = await placeOrder(customer, { addressId });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain("shirt");
    expect(response.body.message).not.toContain("shoe");
    await expectNothingChanged({ shirtStock: 1 });
  });

  it("undoes everything when a stock query fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(productRepository, "decreaseStock").mockRejectedValueOnce(
      new Error("connection lost"),
    );

    const response = await placeOrder(customer, { addressId });

    expect(response.status).toBe(500);
    await expectNothingChanged();
  });

  it("undoes everything when the order cannot be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(Order, "create").mockRejectedValueOnce(new Error("connection lost"));

    const response = await placeOrder(customer, { addressId });

    expect(response.status).toBe(500);
    await expectNothingChanged();
  });

  // سفارش نباید بی‌خبر، بدون یکی از کالاها ثبت شود
  it("refuses when a product was deleted, and keeps the rest of the cart", async () => {
    await Product.findByIdAndDelete(shirt.id);

    const response = await placeOrder(customer, { addressId });

    expect(response.status).toBe(400);
    expect(await Order.countDocuments()).toBe(0);
    expect(await stockOf(shoe)).toBe(10);
    expect(await cartOf(customer)).toEqual([[shoe.id, 2]]);
  });
});

describe("concurrent orders", () => {
  it("creates one order when the button is clicked five times at once", async () => {
    const product = await createProduct("shoe");

    await addToCart(customer, product, 2);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => placeOrder(customer, { addressId })),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 400, 400, 400, 400,
    ]);
    expect(await Order.countDocuments()).toBe(1);
    expect(await stockOf(product)).toBe(8);
    expect(await cartOf(customer)).toEqual([]);
  });

  it("sells the last item to only one of two customers", async () => {
    const product = await createProduct("shoe", { stock: 1 });
    const other = await register("Other", "09120000002");
    const otherAddressId = await createAddress(other);

    await addToCart(customer, product);
    await addToCart(other, product);

    const responses = await Promise.all([
      placeOrder(customer, { addressId }),
      placeOrder(other, { addressId: otherAddressId }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 400,
    ]);
    expect(await stockOf(product)).toBe(0);

    // بازنده سبدش را از دست نمی‌دهد
    const loser = responses[0].status === 400 ? customer : other;

    expect(await cartOf(loser)).toEqual([[product.id, 1]]);
  });
});
