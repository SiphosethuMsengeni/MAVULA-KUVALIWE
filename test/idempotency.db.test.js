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
  const productId = `idempotency-test-${randomUUID()}`;
  const order = (key) => ({
    idempotencyKey: key,
    customerName: "Test Customer",
    customerPhone: "078 000 0000",
    fulfilment: "COLLECTION",
    privacyConsent: true,
    items: [{ productId, quantity: 1 }]
  });
  const stock = async () => (await db.product.findUnique({ where: { id: productId } })).stock;

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    await db.category.upsert({ where: { id: "idempotency-test" }, create: { id: "idempotency-test", name: "Test", icon: "x" }, update: {} });
    await db.product.create({ data: { id: productId, slug: productId, name: "Test item", categoryId: "idempotency-test", price: 10, description: "Test", stock: 20 } });
  });

  after(async () => {
    await db.order.deleteMany({ where: { items: { some: { productId } } } });
    await db.product.delete({ where: { id: productId } });
    await db.category.delete({ where: { id: "idempotency-test" } });
    await db.$disconnect();
  });

  it("stores one order and takes stock once for ten simultaneous requests", async () => {
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 10 }, () => createOrder(order(key), db)));
    assert.equal(results.filter((result) => !result.replayed).length, 1);
    assert.equal(new Set(results.map((result) => result.order.orderNumber)).size, 1);
    assert.equal(await db.order.count({ where: { idempotencyKey: key } }), 1);
    assert.equal(await stock(), 19);
  });

  it("handles simultaneous requests for the last item", async () => {
    await db.product.update({ where: { id: productId }, data: { stock: 1 } });
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 5 }, () => createOrder(order(key), db)));
    assert.equal(new Set(results.map((result) => result.order.orderNumber)).size, 1);
    assert.equal(await stock(), 0);
  });

  it("is backed by a unique constraint", async () => {
    const existing = await db.order.findFirst({ where: { items: { some: { productId } } } });
    const { id: _id, orderNumber, ...copy } = existing;
    await assert.rejects(db.order.create({ data: { ...copy, orderNumber: `${orderNumber}-COPY` } }), { code: "P2002" });
  });
});
