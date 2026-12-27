import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/server/app.js";
import { clearPendingOrder, hasSentPendingOrder, markPendingOrderSent, pendingOrderKey } from "../src/shared/pending-order.js";

// In-memory stand-in that enforces the unique key and rolls back like a transaction.
function createDatabase({ stock = 5 } = {}) {
  const state = { stock, orders: [] };
  const read = (key) => state.orders.find((order) => order.idempotencyKey === key);
  const db = {
    state,
    order: {
      findUnique: async ({ where }) => {
        const found = read(where.idempotencyKey);
        if (!found) return null;
        const { orderNumber, status, total, createdAt, idempotencyHash } = found;
        return { orderNumber, status, total, createdAt, idempotencyHash };
      }
    },
    $transaction: async (callback) => {
      let taken = 0;
      try {
        return await callback({
          product: {
            findMany: async () => [{ id: "item", name: "Item", variant: null, price: 100, available: true, stock: state.stock }],
            updateMany: async ({ where }) => {
              if (state.stock < where.stock.gte) return { count: 0 };
              state.stock -= where.stock.gte;
              taken += where.stock.gte;
              return { count: 1 };
            }
          },
          order: {
            create: async ({ data }) => {
              if (read(data.idempotencyKey)) throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
              const order = { ...data, status: "PENDING", createdAt: new Date().toISOString() };
              state.orders.push(order);
              return { orderNumber: order.orderNumber, status: order.status, total: order.total, createdAt: order.createdAt };
            }
          }
        });
      } catch (error) {
        state.stock += taken;
        throw error;
      }
    }
  };
  return db;
}

const body = {
  idempotencyKey: "3f2b8c1e-9d4a-4f6b-8a27-5c0e1d9b7a42",
  customerName: "Test Customer",
  customerPhone: "078 000 0000",
  fulfilment: "COLLECTION",
  privacyConsent: true,
  items: [{ productId: "item", quantity: 2 }]
};
const send = (app, changes = {}) => request(app).post("/api/v1/orders").send({ ...body, ...changes });

describe("duplicate order submissions", () => {
  it("returns the first order on retry without creating another or taking more stock", async () => {
    const db = createDatabase();
    const app = createApp({ database: db });
    const first = await send(app);
    const retry = await send(app, { customerPhone: "+27 78 000 0000", idempotencyKey: body.idempotencyKey.toUpperCase() });
    assert.equal(first.status, 201);
    assert.equal(retry.status, 200);
    assert.equal(retry.body.order.orderNumber, first.body.order.orderNumber);
    assert.deepEqual([first.body.replayed, retry.body.replayed], [false, true]);
    assert.equal(retry.body.order.idempotencyHash, undefined);
    assert.equal(db.state.orders.length, 1);
    assert.equal(db.state.stock, 3);
  });

  it("replays even when the first order took the last of the stock", async () => {
    const app = createApp({ database: createDatabase({ stock: 2 }) });
    await send(app);
    assert.equal((await send(app)).status, 200);
  });

  it("creates one order when the same request arrives twice at once", async () => {
    for (const stock of [5, 2]) {
      const db = createDatabase({ stock });
      const app = createApp({ database: db });
      const [a, b] = await Promise.all([send(app), send(app)]);
      assert.deepEqual([a.status, b.status].sort(), [200, 201], `stock ${stock}`);
      assert.equal(db.state.orders.length, 1);
      assert.equal(db.state.stock, stock - 2);
    }
  });

  it("refuses a reused key with different contents", async () => {
    const db = createDatabase();
    const app = createApp({ database: db });
    await send(app);
    const changed = await send(app, { items: [{ productId: "item", quantity: 1 }] });
    assert.equal(changed.status, 409);
    assert.equal(changed.body.error.code, "ORDER_ALREADY_RECEIVED");
    assert.equal(db.state.orders.length, 1);
  });

  it("never expires the browser key, and replaces it only when told to", (t) => {
    clearPendingOrder();
    assert.equal(hasSentPendingOrder(), false);
    const first = pendingOrderKey();
    markPendingOrderSent();
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 90 * 24 * 60 * 60 * 1000 });
    assert.equal(pendingOrderKey(), first);
    assert.equal(hasSentPendingOrder(), true);
    clearPendingOrder();
    assert.notEqual(pendingOrderKey(), first);
    assert.equal(hasSentPendingOrder(), false);
  });
});
