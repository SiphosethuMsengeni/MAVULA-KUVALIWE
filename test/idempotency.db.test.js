// Runs only against a disposable local PostgreSQL database with all migrations applied:
//   TEST_DATABASE_URL=postgresql://user:password@localhost:5432/scratch npm test
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createOrder } from "../src/server/services/order-service.js";

const url = process.env.TEST_DATABASE_URL;
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

describe("duplicate submissions against PostgreSQL", { skip: local ? false : "TEST_DATABASE_URL (localhost) is not set" }, () => {
  let db;
  // Everything this run may create is named here first, and cleanup deletes only these.
  const categoryId = `test-category-${randomUUID()}`;
  const productId = `test-product-${randomUUID()}`;
  const keys = [];
  const newKey = () => {
    const key = randomUUID();
    keys.push(key);
    return key;
  };
  const order = (key) => ({
    idempotencyKey: key,
    customerName: "Test Customer",
    customerPhone: "078 000 0000",
    fulfilment: "COLLECTION",
    privacyConsent: true,
    items: [{ productId, quantity: 1 }]
  });
  const stock = async () => (await db.product.findUnique({ where: { id: productId } })).stock;
  const setStock = (value) => db.product.update({ where: { id: productId }, data: { stock: value } });
  // Waits for every request to finish, so none is still writing when cleanup starts.
  const together = async (count, key) => {
    const settled = await Promise.allSettled(Array.from({ length: count }, () => createOrder(order(key), db)));
    const failed = settled.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
    return settled.map((result) => result.value);
  };

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    await db.category.create({ data: { id: categoryId, name: "Test", icon: "x" } });
    await db.product.create({ data: { id: productId, slug: productId, name: "Test item", categoryId, price: 10, description: "Test", stock: 20 } });
  });

  // Runs after failures too. Orders go first because they refer to the product.
  after(async () => {
    if (!db) return;
    try {
      await db.order.deleteMany({ where: { idempotencyKey: { in: keys } } });
      await db.product.deleteMany({ where: { id: productId } });
      await db.category.deleteMany({ where: { id: categoryId } });
    } finally {
      await db.$disconnect();
    }
  });

  it("stores one order and takes stock once for ten simultaneous requests", async () => {
    await setStock(20);
    const key = newKey();
    const results = await together(10, key);
    assert.equal(results.filter((result) => !result.replayed).length, 1);
    assert.equal(new Set(results.map((result) => result.order.orderNumber)).size, 1);
    assert.equal(await db.order.count({ where: { idempotencyKey: key } }), 1);
    assert.equal(await stock(), 19);
  });

  it("handles simultaneous requests for the last item", async () => {
    await setStock(1);
    const results = await together(5, newKey());
    assert.equal(new Set(results.map((result) => result.order.orderNumber)).size, 1);
    assert.equal(await stock(), 0);
  });

  it("is backed by a unique constraint", async () => {
    await setStock(5);
    const key = newKey();
    await createOrder(order(key), db);
    const { id: _id, orderNumber, ...copy } = await db.order.findUnique({ where: { idempotencyKey: key } });
    await assert.rejects(db.order.create({ data: { ...copy, orderNumber: `${orderNumber}-COPY` } }), { code: "P2002" });
  });
});
