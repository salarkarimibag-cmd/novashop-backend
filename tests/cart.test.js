import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import Cart from "../src/models/cart.model.js";
import Product from "../src/models/product.model.js";
import cartRepository from "../src/repositories/cart.repository.js";
import { register } from "./helpers.js";

const CLICKS = 10;

let customer;

const createProduct = (title, overrides = {}) =>
  Product.create({
    title,
    slug: title,
    price: 1_000_000,
    stock: 20,
    ...overrides,
  });

const send = (method, path, user = customer) =>
  request(app)[method](`/api/cart${path}`).set("Authorization", user.token);

const getCart = (user) => send("get", "", user);

const add = (product, quantity, user) =>
  send("post", "/add", user).send({ productId: product.id, quantity });

const increase = (product) => send("patch", `/increase/${product.id}`);

const decrease = (product) => send("patch", `/decrease/${product.id}`);

const remove = (product) => send("delete", `/${product.id}`);

const countOf = async (user) => {
  const response = await send("get", "/count", user);

  return response.body.data.count;
};

const statusesOf = (responses) =>
  responses.map((response) => response.status).sort();

// [عنوان، تعداد] هر ردیف، از پاسخ API
const linesOf = (response) =>
  response.body.data.items.map((item) => [item.product.title, item.quantity]);

// همان، ولی مستقیم از دیتابیس: GET سبد را موقع خواندن تعمیر می‌کند و
// می‌تواند خرابی ذخیره‌شده را پنهان کند
const storedLines = async (user = customer) => {
  const cart = await Cart.findOne({ user: user.id }).lean();

  return cart.items.map((item) => [String(item.product), item.quantity]);
};

// ساختن همزمان سبد به ایندکس یکتای user تکیه دارد
beforeAll(() => Cart.init());

afterEach(() => vi.restoreAllMocks());

beforeEach(async () => {
  customer = await register("Customer", "09120000001");
});

describe("GET /api/cart", () => {
  it("shows an empty cart without creating one in the database", async () => {
    const response = await getCart();

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ items: [], itemsCount: 0 });
    expect(await countOf()).toBe(0);
    expect(await Cart.countDocuments()).toBe(0);
  });

  it("keeps every user's cart separate", async () => {
    const other = await register("Other", "09120000002");
    const phone = await createProduct("phone");
    const laptop = await createProduct("laptop");

    await add(phone, 1);
    await add(laptop, 2, other);

    expect(linesOf(await getCart())).toEqual([["phone", 1]]);
    expect(linesOf(await getCart(other))).toEqual([["laptop", 2]]);
  });
});

describe("POST /api/cart/add", () => {
  it("adds one by default, then raises the same line", async () => {
    const phone = await createProduct("phone");

    const first = await add(phone);
    const second = await add(phone, 3);

    expect(first.status).toBe(200);
    expect(linesOf(first)).toEqual([["phone", 1]]);
    expect(linesOf(second)).toEqual([["phone", 4]]);
    expect(await countOf()).toBe(4);
  });

  it("keeps different products on separate lines", async () => {
    const phone = await createProduct("phone", { price: 1_000 });
    const laptop = await createProduct("laptop", { price: 50_000 });

    await add(phone, 2);
    const response = await add(laptop, 1);

    expect(linesOf(response)).toEqual([
      ["phone", 2],
      ["laptop", 1],
    ]);
    expect(response.body.data).toMatchObject({
      itemsCount: 3,
      totalPrice: 52_000,
    });
  });

  it("charges the server's price, not one sent by the client", async () => {
    const phone = await createProduct("phone", { discountPrice: 800_000 });

    const response = await send("post", "/add").send({
      productId: phone.id,
      quantity: 1,
      price: 1,
    });

    expect(response.body.data.items[0].price).toBe(800_000);
  });

  it("treats a discount price of zero as free, not as no discount", async () => {
    const gift = await createProduct("gift", { discountPrice: 0 });

    const response = await add(gift);

    expect(response.body.data.totalPrice).toBe(0);
  });

  it("allows exactly the stock and nothing above it", async () => {
    const phone = await createProduct("phone", { stock: 3 });

    expect((await add(phone, 4)).status).toBe(400);
    expect((await add(phone, 2)).status).toBe(200);
    expect((await add(phone, 2)).status).toBe(400);
    expect((await add(phone, 1)).status).toBe(200);
    expect(await storedLines()).toEqual([[phone.id, 3]]);
  });

  // سقف باید با تعداد همین محصول سنجیده شود، نه با تعداد محصول دیگری
  // در همان سبد ($elemMatch)
  it("checks the stock limit against the right line", async () => {
    const pen = await createProduct("pen");
    const phone = await createProduct("phone", { stock: 5 });
    await add(pen, 1);
    await add(phone, 5);

    expect((await add(phone, 1)).status).toBe(400);
    expect((await increase(phone)).status).toBe(400);
    expect(await storedLines()).toEqual([
      [pen.id, 1],
      [phone.id, 5],
    ]);
  });

  it("answers 404 for a product that does not exist", async () => {
    const response = await add({ id: new mongoose.Types.ObjectId() }, 1);

    expect(response.status).toBe(404);
  });

  it.each([
    ["a malformed id", { productId: "nope" }],
    ["zero", { quantity: 0 }],
    ["a negative quantity", { quantity: -2 }],
    ["a fraction", { quantity: 1.5 }],
  ])("rejects %s", async (_, body) => {
    const phone = await createProduct("phone");

    const response = await send("post", "/add").send({
      productId: phone.id,
      quantity: 1,
      ...body,
    });

    expect(response.status).toBe(400);
    expect(await Cart.countDocuments()).toBe(0);
  });
});

describe("concurrent clicks", () => {
  it("counts every first click, on one line of one cart", async () => {
    const phone = await createProduct("phone");

    const responses = await Promise.all(
      Array.from({ length: CLICKS }, () => add(phone, 1)),
    );

    expect(statusesOf(responses)).toEqual(Array(CLICKS).fill(200));
    expect(await Cart.countDocuments()).toBe(1);
    expect(await storedLines()).toEqual([[phone.id, CLICKS]]);
  });

  it("counts every increase and decrease", async () => {
    const phone = await createProduct("phone");
    await add(phone, 5);

    await Promise.all([
      ...Array.from({ length: CLICKS }, () => increase(phone)),
      ...Array.from({ length: 4 }, () => decrease(phone)),
    ]);

    expect(await storedLines()).toEqual([[phone.id, 5 + CLICKS - 4]]);
  });

  it("stops at the stock", async () => {
    const phone = await createProduct("phone", { stock: 3 });

    const responses = await Promise.all(
      Array.from({ length: CLICKS }, () => add(phone, 1)),
    );

    expect(statusesOf(responses)).toEqual([
      ...Array(3).fill(200),
      ...Array(CLICKS - 3).fill(400),
    ]);
    expect(await storedLines()).toEqual([[phone.id, 3]]);
  });

  it("stops at one when decreasing", async () => {
    const phone = await createProduct("phone");
    await add(phone, 3);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => decrease(phone)),
    );

    expect(statusesOf(responses)).toEqual([200, 200, 400, 400, 400]);
    expect(await storedLines()).toEqual([[phone.id, 1]]);
  });

  it("keeps different products added together", async () => {
    const products = await Promise.all(
      ["a", "b", "c", "d", "e"].map((title) => createProduct(title)),
    );

    await Promise.all(products.map((product) => add(product, 2)));

    const lines = await storedLines();

    expect(lines.sort()).toEqual(
      products.map((product) => [product.id, 2]).sort(),
    );
  });
});

describe("changing and removing lines", () => {
  it("touches only the chosen line", async () => {
    const phone = await createProduct("phone");
    const laptop = await createProduct("laptop");
    await add(phone, 2);
    await add(laptop, 2);

    expect(linesOf(await increase(laptop))).toEqual([
      ["phone", 2],
      ["laptop", 3],
    ]);
    expect(linesOf(await decrease(phone))).toEqual([
      ["phone", 1],
      ["laptop", 3],
    ]);
    expect(linesOf(await remove(phone))).toEqual([["laptop", 3]]);
  });

  it("does not remove a line by decreasing it below one", async () => {
    const phone = await createProduct("phone");
    await add(phone, 1);

    expect((await decrease(phone)).status).toBe(400);
    expect(await storedLines()).toEqual([[phone.id, 1]]);
  });

  it("empties the cart", async () => {
    await add(await createProduct("phone"), 2);

    const response = await send("delete", "/clear");

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ items: [], totalPrice: 0 });
    expect(await storedLines()).toEqual([]);
  });

  it.each([
    ["increase", increase],
    ["decrease", decrease],
    ["remove", remove],
  ])("%s answers 404 when the product is not in the cart", async (_, call) => {
    const phone = await createProduct("phone");
    const laptop = await createProduct("laptop");

    expect((await call(phone)).status).toBe(404);

    await add(laptop, 2);

    expect((await call(phone)).status).toBe(404);
    expect((await call({ id: "nope" })).status).toBe(400);
    expect(await storedLines()).toEqual([[laptop.id, 2]]);
  });
});

describe("a product that changes after it was added", () => {
  let phone;
  let laptop;

  beforeEach(async () => {
    phone = await createProduct("phone", { price: 1_000 });
    laptop = await createProduct("laptop", { price: 50_000 });
    await add(phone, 2);
    await add(laptop, 1);
  });

  it("follows the current price, up, down and on sale", async () => {
    await Product.updateOne({ _id: phone.id }, { price: 1_500 });
    await Product.updateOne({ _id: laptop.id }, { discountPrice: 40_000 });

    const response = await getCart();

    expect(response.body.data.totalPrice).toBe(2 * 1_500 + 40_000);

    const stored = await Cart.findOne({ user: customer.id }).lean();

    expect(stored.items.map((item) => item.price)).toEqual([1_500, 40_000]);
  });

  // جدا از تست بعدی: آنجا تغییر قیمت هم باعث ذخیره می‌شود و نشان
  // نمی‌دهد که حذف به‌تنهایی ذخیره شده یا نه
  it("saves the cart after dropping a deleted product", async () => {
    await Product.deleteOne({ _id: phone.id });

    await getCart();

    expect(await storedLines()).toEqual([[laptop.id, 1]]);
    expect(await countOf()).toBe(1);
  });

  it("drops a deleted product and still updates the other prices", async () => {
    await Product.deleteOne({ _id: phone.id });
    await Product.updateOne({ _id: laptop.id }, { price: 60_000 });

    const response = await getCart();

    expect(linesOf(response)).toEqual([["laptop", 1]]);
    expect(response.body.data.totalPrice).toBe(60_000);
    expect(await storedLines()).toEqual([[laptop.id, 1]]);
  });

  it("lets the customer remove a deleted product themselves", async () => {
    await Product.deleteOne({ _id: phone.id });

    const response = await remove(phone);

    expect(response.status).toBe(200);
    expect(linesOf(response)).toEqual([["laptop", 1]]);
  });

  it("explains a failed decrease without changing the cart", async () => {
    await Product.deleteOne({ _id: laptop.id });

    // محصول هنوز در سبد است، پس دلیل درست «کمتر از ۱ نمی‌شود» است نه ۴۰۴
    expect((await decrease(laptop)).status).toBe(400);
    expect(await storedLines()).toEqual([
      [phone.id, 2],
      [laptop.id, 1],
    ]);
  });
});

// GET سبد را می‌خواند، می‌بیند تعمیر لازم است و می‌نویسد. در این تست‌ها یک
// درخواست رقیب درست بین آن خواندن و نوشتن اجرا می‌شود.
describe("a rival request while the cart is being repaired", () => {
  let phone;
  let laptop;

  const getCartWhile = async (rival) => {
    const findByUser = cartRepository.findByUser;

    vi.spyOn(cartRepository, "findByUser").mockImplementationOnce(
      async (...args) => {
        const cart = await findByUser(...args);
        await rival();

        return cart;
      },
    );

    const response = await getCart();

    expect(response.status).toBe(200);

    return response;
  };

  const changePrice = () =>
    Product.updateOne({ _id: laptop.id }, { price: 60_000 });

  const deletePhone = () => Product.deleteOne({ _id: phone.id });

  beforeEach(async () => {
    phone = await createProduct("phone", { price: 1_000 });
    laptop = await createProduct("laptop", { price: 50_000 });
    await add(phone, 2);
    await add(laptop, 1);
  });

  it("leaves the cart empty after an order is placed", async () => {
    const address = await request(app)
      .post("/api/addresses")
      .set("Authorization", customer.token)
      .send({
        fullName: "Test User",
        phone: "09120000000",
        province: "Tehran",
        city: "Tehran",
        street: "Test Street",
        plaque: "1",
        postalCode: "1234567890",
      });

    await changePrice();

    await getCartWhile(async () => {
      const order = await request(app)
        .post("/api/orders")
        .set("Authorization", customer.token)
        .send({ addressId: address.body.data._id });

      expect(order.status).toBe(201);
    });

    expect(await storedLines()).toEqual([]);
    expect((await getCart()).status).toBe(200);
  });

  it("does not bring back a cleared cart", async () => {
    await deletePhone();

    await getCartWhile(() => send("delete", "/clear"));

    expect(await storedLines()).toEqual([]);
  });

  // در دو تست بعدی رقیب خودِ نوشتن اتمیک است، نه کل درخواست: درخواست
  // رقیب هم بعد از نوشتن، سبد را تعمیر می‌کند و باگ را می‌پوشاند
  it("does not lose an increase", async () => {
    await deletePhone();

    await getCartWhile(() =>
      cartRepository.incrementItemQuantity(customer.id, laptop.id, 1, 20),
    );

    expect(await storedLines()).toEqual([[laptop.id, 2]]);
  });

  it("does not lose a product added meanwhile", async () => {
    const tablet = await createProduct("tablet");
    await deletePhone();

    await getCartWhile(() =>
      cartRepository.pushItem(customer.id, tablet.id, 1, tablet.price),
    );

    expect(await storedLines()).toEqual([
      [laptop.id, 1],
      [tablet.id, 1],
    ]);
  });

  it("puts a new price on the right line after another one is removed", async () => {
    await changePrice();

    await getCartWhile(() => remove(phone));

    const cart = await Cart.findOne({ user: customer.id }).lean();

    expect(cart.items).toMatchObject([{ quantity: 1, price: 60_000 }]);
    expect(await storedLines()).toEqual([[laptop.id, 1]]);
  });

  it("answers both of two reads that repair the same cart", async () => {
    await deletePhone();
    await changePrice();

    const response = await getCartWhile(() => getCart());

    expect(linesOf(response)).toEqual([["laptop", 1]]);
    expect(await storedLines()).toEqual([[laptop.id, 1]]);
  });

  // ردیف‌هایی که نسخه‌ی قبلی تعمیر در دیتابیس جا گذاشته است
  it("repairs lines that were already broken", async () => {
    await Cart.collection.updateOne(
      { user: new mongoose.Types.ObjectId(customer.id) },
      {
        $set: {
          items: [
            null,
            { price: 60_000 },
            { product: laptop._id, quantity: 1, price: 50_000 },
          ],
        },
      },
    );

    const response = await getCart();

    expect(response.status).toBe(200);
    expect(linesOf(response)).toEqual([["laptop", 1]]);
    expect(await storedLines()).toEqual([[laptop.id, 1]]);
  });
});

describe("/api/cart — access", () => {
  it("rejects requests without a token", async () => {
    const id = new mongoose.Types.ObjectId();

    const responses = await Promise.all([
      request(app).get("/api/cart"),
      request(app).get("/api/cart/count"),
      request(app).post("/api/cart/add").send({ productId: id }),
      request(app).patch(`/api/cart/increase/${id}`),
      request(app).patch(`/api/cart/decrease/${id}`),
      request(app).delete(`/api/cart/${id}`),
      request(app).delete("/api/cart/clear"),
    ]);

    expect(statusesOf(responses)).toEqual(Array(7).fill(401));
  });
});
