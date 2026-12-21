import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../src/app.js";
import Product from "../src/models/product.model.js";

// قیمت نهایی (چیزی که مشتری می‌پردازد) در پرانتز:
// Puma (2,640,000) < Nike (2,800,000) < Reebok (2,900,000)
// بر اساس price خام ترتیب برعکس بود: Reebok < Puma < Nike — همان باگی
// که این تست‌ها جلوی برگشتنش را می‌گیرند.
const PRODUCTS = [
  { title: "Reebok Classic", price: 2_900_000, discountPrice: null },
  { title: "Puma RS-X", price: 3_300_000, discountPrice: 2_640_000 },
  { title: "Nike Air Max", price: 3_500_000, discountPrice: 2_800_000 },
];

const seed = (products) =>
  Product.insertMany(
    products.map((product, index) => ({ ...product, slug: `product-${index}` })),
  );

const titles = (response) => response.body.products.map((product) => product.title);

describe("GET /api/products — price sorting", () => {
  beforeEach(() => seed(PRODUCTS));

  it("sorts cheapest first by the price the customer pays", async () => {
    const response = await request(app).get("/api/products?sort=price_asc");

    expect(response.status).toBe(200);
    expect(titles(response)).toEqual(["Puma RS-X", "Nike Air Max", "Reebok Classic"]);
  });

  it("sorts most expensive first by the price the customer pays", async () => {
    const response = await request(app).get("/api/products?sort=price_desc");

    expect(response.status).toBe(200);
    expect(titles(response)).toEqual(["Reebok Classic", "Nike Air Max", "Puma RS-X"]);
  });

  it("returns the same product fields as the default sort", async () => {
    const [byPrice, byNewest] = await Promise.all([
      request(app).get("/api/products?sort=price_asc&limit=1"),
      request(app).get("/api/products?sort=newest&limit=1"),
    ]);

    const fields = (response) => Object.keys(response.body.products[0]).sort();

    expect(fields(byPrice)).toEqual(fields(byNewest));
  });
});

describe("GET /api/products — price sorting with pagination", () => {
  // پنج محصول هم‌قیمت: بدون کلید دوم (_id) ترتیبشان ثابت نیست و یک
  // محصول می‌تواند در دو صفحه تکرار شود یا از هر دو جا بیفتد.
  beforeEach(() =>
    seed(
      Array.from({ length: 5 }, (_, index) => ({
        title: `Same Price ${index}`,
        price: 1_000_000,
      })),
    ),
  );

  it("never repeats or drops a product across pages when prices tie", async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => request(app).get(`/api/products?sort=price_asc&limit=2&page=${page}`)),
    );

    const seen = pages.flatMap(titles);

    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });
});
