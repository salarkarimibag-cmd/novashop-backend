import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../src/app.js";
import Product from "../src/models/product.model.js";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_COST } from "../src/utils/shipping.js";

let token;

beforeEach(async () => {
  const auth = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test User", phone: "09120000000", password: "secret123" });

  token = `Bearer ${auth.body.data.token}`;
});

const addProduct = async ({ price, quantity }) => {
  const product = await Product.create({
    title: `Product ${price}`,
    slug: `product-${price}`,
    price,
    stock: 10,
  });

  return request(app)
    .post("/api/cart/add")
    .set("Authorization", token)
    .send({ productId: product.id, quantity });
};

const getCart = async () => {
  const response = await request(app).get("/api/cart").set("Authorization", token);

  return response.body.data;
};

describe("GET /api/cart — shipping fields", () => {
  it("charges shipping and shows what is left to free shipping below the threshold", async () => {
    await addProduct({ price: 1_000_000, quantity: 1 });

    expect(await getCart()).toMatchObject({
      totalPrice: 1_000_000,
      shippingCost: SHIPPING_COST,
      payable: 1_000_000 + SHIPPING_COST,
      amountToFreeShipping: FREE_SHIPPING_THRESHOLD - 1_000_000,
    });
  });

  it("ships free and has nothing left to reach once at the threshold", async () => {
    await addProduct({ price: FREE_SHIPPING_THRESHOLD / 2, quantity: 2 });

    expect(await getCart()).toMatchObject({
      totalPrice: FREE_SHIPPING_THRESHOLD,
      shippingCost: 0,
      payable: FREE_SHIPPING_THRESHOLD,
      amountToFreeShipping: 0,
    });
  });

  it("returns the fields for a user who has no cart yet", async () => {
    expect(await getCart()).toMatchObject({
      totalPrice: 0,
      shippingCost: SHIPPING_COST,
      payable: SHIPPING_COST,
      amountToFreeShipping: FREE_SHIPPING_THRESHOLD,
    });
  });

  it("returns the fields from write endpoints too, not only GET", async () => {
    const response = await addProduct({ price: 1_000_000, quantity: 1 });

    expect(response.body.data).toMatchObject({
      shippingCost: SHIPPING_COST,
      payable: 1_000_000 + SHIPPING_COST,
    });
  });
});

// تضمین اصلی این تغییر: مبلغی که checkout از سبد نشان می‌دهد، همان
// مبلغی است که سفارش ثبت‌شده می‌گیرد.
describe("cart payable vs. the order it becomes", () => {
  it.each([
    ["below the threshold", { price: 1_000_000, quantity: 1 }],
    ["at the threshold", { price: FREE_SHIPPING_THRESHOLD / 2, quantity: 2 }],
  ])("matches the order total %s", async (_, line) => {
    await addProduct(line);

    const cart = await getCart();

    const address = await request(app)
      .post("/api/addresses")
      .set("Authorization", token)
      .send({
        fullName: "Test User",
        phone: "09120000000",
        province: "Tehran",
        city: "Tehran",
        street: "Test Street",
        plaque: "1",
        postalCode: "1234567890",
      });

    const order = await request(app)
      .post("/api/orders")
      .set("Authorization", token)
      .send({ addressId: address.body.data._id });

    expect(order.status).toBe(201);
    expect(order.body.data.shippingCost).toBe(cart.shippingCost);
    expect(order.body.data.totalPrice).toBe(cart.payable);
  });
});
