import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import Address from "../src/models/address.model.js";
import addressRepository from "../src/repositories/address.repository.js";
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

const send = (method, path, user = customer) =>
  request(app)[method](`/api/addresses${path}`).set("Authorization", user.token);

const create = (body = {}, user) =>
  send("post", "", user).send({ ...ADDRESS, ...body });

const edit = (id, body = {}, user) =>
  send("put", `/${id}`, user).send({ ...ADDRESS, ...body });

const remove = (id, user) => send("delete", `/${id}`, user);

// مستقیم در دیتابیس و با createdAt مشخص، تا «جدیدترین» به سرعت اجرای
// تست بستگی نداشته باشد. day شماره‌ی روز ساخت آدرس است.
const seed = (day, overrides = {}) =>
  Address.create({
    ...ADDRESS,
    user: customer.id,
    plaque: String(day),
    createdAt: new Date(Date.UTC(2026, 0, day)),
    ...overrides,
  });

const defaultsOf = async (user = customer) => {
  const addresses = await Address.find({ user: user.id, isDefault: true });

  return addresses.map((address) => address.id);
};

// تست‌های همزمانی به ایندکس یکتا تکیه دارند، پس باید ساخته شده باشد
beforeAll(() => Address.init());

beforeEach(async () => {
  customer = await register("Customer", "09120000001");
});

afterEach(() => vi.restoreAllMocks());

describe("POST /api/addresses", () => {
  it("makes the first address the default, even when asked not to", async () => {
    const response = await create({ isDefault: false });

    expect(response.status).toBe(201);
    expect(response.body.data.isDefault).toBe(true);
  });

  it("keeps the current default when a second address is added", async () => {
    const first = await create();
    const second = await create();

    expect(second.body.data.isDefault).toBe(false);
    expect(await defaultsOf()).toEqual([first.body.data._id]);
  });

  it("moves the default to a new address that asks for it", async () => {
    await create();

    const second = await create({ isDefault: true });

    expect(await defaultsOf()).toEqual([second.body.data._id]);
  });

  it("does not touch the default of another user", async () => {
    const other = await register("Other", "09120000002");
    const theirs = await create({}, other);

    await create({ isDefault: true });

    expect(await defaultsOf(other)).toEqual([theirs.body.data._id]);
  });

  it("ignores an owner sent by the client", async () => {
    const other = await register("Other", "09120000002");

    const response = await create({ user: other.id });

    expect(response.body.data.user).toBe(customer.id);
  });

  it("rejects invalid input", async () => {
    const response = await create({ postalCode: "123" });

    expect(response.status).toBe(400);
    expect(await Address.countDocuments()).toBe(0);
  });

  it.each([
    ["first addresses", {}],
    ["new defaults", { isDefault: true }],
  ])("ends with one default after concurrent %s", async (_, body) => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => create(body)),
    );

    expect(responses.map((response) => response.status)).toEqual(
      Array(5).fill(201),
    );
    expect(await Address.countDocuments()).toBe(5);
    expect(await defaultsOf()).toHaveLength(1);
  });
});

describe("PUT /api/addresses/:id", () => {
  let home;
  let work;

  beforeEach(async () => {
    home = await seed(1, { isDefault: true });
    work = await seed(2);
  });

  it.each([
    ["omitted", {}],
    ["false", { isDefault: false }],
  ])("keeps the default address default when isDefault is %s", async (_, body) => {
    const response = await edit(home.id, { city: "Shiraz", ...body });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ city: "Shiraz", isDefault: true });
    expect(await defaultsOf()).toEqual([home.id]);
  });

  it("does not promote an address on a plain edit", async () => {
    const response = await edit(work.id, { city: "Shiraz" });

    expect(response.body.data).toMatchObject({ city: "Shiraz", isDefault: false });
    expect(await defaultsOf()).toEqual([home.id]);
  });

  it("moves the default and saves the other fields together", async () => {
    const response = await edit(work.id, { city: "Shiraz", isDefault: true });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ city: "Shiraz", isDefault: true });
    expect(await defaultsOf()).toEqual([work.id]);
  });

  it("ends with one default after concurrent promotions", async () => {
    const others = await Promise.all([3, 4, 5].map((day) => seed(day)));

    const responses = await Promise.all(
      [work, ...others].map((address) => edit(address.id, { isDefault: true })),
    );

    // کسی که همه‌ی تلاش‌هایش را ببازد ۴۰۹ می‌گیرد؛ خطای دیگری مجاز نیست
    responses.forEach((response) =>
      expect([200, 409]).toContain(response.status),
    );
    expect(await defaultsOf()).toHaveLength(1);
  });

  describe("when another address becomes the default in between", () => {
    const clearDefault = addressRepository.clearDefault;

    // درست بعد از پایین آوردن پیش‌فرض قبلی، رقیب دوباره پیش‌فرض می‌شود
    const rivalWins = async (userId) => {
      await clearDefault(userId);
      await Address.updateOne({ _id: home.id }, { isDefault: true });
    };

    it("tries again", async () => {
      vi.spyOn(addressRepository, "clearDefault").mockImplementationOnce(rivalWins);

      const response = await edit(work.id, { isDefault: true });

      expect(response.status).toBe(200);
      expect(await defaultsOf()).toEqual([work.id]);
    });

    it("gives up with a readable 409 when it keeps losing", async () => {
      vi.spyOn(addressRepository, "clearDefault").mockImplementation(rivalWins);

      const response = await edit(work.id, { isDefault: true });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("دوباره تلاش کنید");
      expect(await defaultsOf()).toEqual([home.id]);
    });
  });
});

describe("DELETE /api/addresses/:id", () => {
  it("promotes the newest remaining address when the default is deleted", async () => {
    const home = await seed(1, { isDefault: true });
    // جدیدترین نه اول ساخته شده و نه آخر، تا ترتیب درج جواب را لو ندهد
    await seed(2);
    const newest = await seed(9);
    await seed(3);

    const response = await remove(home.id);

    expect(response.status).toBe(200);
    expect(await Address.findById(home.id)).toBeNull();
    expect(await defaultsOf()).toEqual([newest.id]);
  });

  it("keeps the default when another address is deleted", async () => {
    const home = await seed(1, { isDefault: true });
    const work = await seed(2);
    await seed(3);

    await remove(work.id);

    expect(await defaultsOf()).toEqual([home.id]);
  });

  it("deletes the only address, and the next one becomes the default", async () => {
    const only = await seed(1, { isDefault: true });

    expect((await remove(only.id)).status).toBe(200);
    expect(await Address.countDocuments()).toBe(0);

    const next = await create();

    expect(next.body.data.isDefault).toBe(true);
  });
});

// در هر تست یک درخواست رقیب درست وسط درخواست اصلی اجرا می‌شود. به‌جای
// تکیه بر شانس، جای دقیق رقیب با یک spy مشخص شده تا نتیجه همیشه یکی باشد.
describe("a rival request in the middle never leaves the user without a default", () => {
  let home;
  let work;

  const before = (method, rival) => {
    const original = addressRepository[method];

    vi.spyOn(addressRepository, method).mockImplementationOnce(async (...args) => {
      await rival();

      return original(...args);
    });
  };

  const after = (method, rival) => {
    const original = addressRepository[method];

    vi.spyOn(addressRepository, method).mockImplementationOnce(async (...args) => {
      const result = await original(...args);
      await rival();

      return result;
    });
  };

  beforeEach(async () => {
    home = await seed(1, { isDefault: true });
    work = await seed(2);
  });

  it("promoting an address that is deleted meanwhile", async () => {
    after("clearDefault", () => remove(work.id));

    const response = await edit(work.id, { isDefault: true });

    expect(response.status).toBe(404);
    expect(await defaultsOf()).toEqual([home.id]);
  });

  it("deleting an address that becomes the default meanwhile", async () => {
    before("remove", () => edit(work.id, { isDefault: true }));

    const response = await remove(work.id);

    expect(response.status).toBe(200);
    expect(await defaultsOf()).toEqual([home.id]);
  });

  it("deleting the default while its successor is deleted too", async () => {
    const newest = await seed(3);
    after("findByUser", () => remove(newest.id));

    const response = await remove(home.id);

    expect(response.status).toBe(200);
    expect(await defaultsOf()).toEqual([work.id]);
  });

  it("adding an address while the only other one is deleted", async () => {
    await remove(work.id);
    after("countByUser", () => remove(home.id));

    const response = await create();

    expect(response.status).toBe(201);
    expect(response.body.data.isDefault).toBe(true);
    expect(await defaultsOf()).toEqual([response.body.data._id]);
  });

  it("editing an address that becomes the default meanwhile", async () => {
    after("findByIdAndUser", () => edit(work.id, { isDefault: true }));

    const response = await edit(work.id, { city: "Shiraz" });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ city: "Shiraz", isDefault: true });
    expect(await defaultsOf()).toEqual([work.id]);
  });

  it("editing the default while another address takes over", async () => {
    after("findByIdAndUser", () => edit(work.id, { isDefault: true }));

    const response = await edit(home.id, { city: "Shiraz" });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ city: "Shiraz", isDefault: false });
    expect(await defaultsOf()).toEqual([work.id]);
  });
});

describe("an address that is deleted meanwhile", () => {
  it("answers 404 to an edit instead of an empty 200", async () => {
    const home = await seed(1, { isDefault: true });
    const findByIdAndUser = addressRepository.findByIdAndUser;

    vi.spyOn(addressRepository, "findByIdAndUser").mockImplementationOnce(
      async (...args) => {
        const address = await findByIdAndUser(...args);
        await Address.deleteOne({ _id: home.id });

        return address;
      },
    );

    expect((await edit(home.id, { city: "Shiraz" })).status).toBe(404);
  });
});

describe("GET /api/addresses", () => {
  it("lists only the user's own addresses, default first, then newest", async () => {
    const oldest = await seed(1, { isDefault: true });
    const newest = await seed(9);
    const middle = await seed(5);
    const other = await register("Other", "09120000002");
    await create({}, other);

    const response = await send("get", "");

    expect(response.status).toBe(200);
    expect(response.body.data.map((address) => address._id)).toEqual([
      oldest.id,
      newest.id,
      middle.id,
    ]);
  });
});

describe("/api/addresses — access", () => {
  it("rejects requests without a token", async () => {
    const response = await request(app).get("/api/addresses");

    expect(response.status).toBe(401);
  });

  it.each([
    ["GET", (id, user) => send("get", `/${id}`, user)],
    ["PUT", (id, user) => edit(id, { city: "Shiraz", isDefault: true }, user)],
    ["DELETE", (id, user) => remove(id, user)],
  ])("%s answers the same for a foreign and a missing address", async (_, call) => {
    const mine = await seed(1, { isDefault: true });
    const other = await register("Other", "09120000002");

    const foreign = await call(mine.id, other);
    const missing = await call(new mongoose.Types.ObjectId(), other);
    const malformed = await call("not-an-id", other);

    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual(missing.body);
    expect(malformed.status).toBe(400);

    const untouched = await Address.findById(mine.id);

    expect(untouched).toMatchObject({ city: "Tehran", isDefault: true });
  });
});
