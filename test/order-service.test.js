import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createOrder } from "../src/server/services/order-service.js";

function createFakeDatabase(product) {
  let createdOrder;
  const transaction = {
    product: {
      findMany: async () => product ? [product] : [],
      updateMany: async () => ({ count: 1 })
    },
    order: {
      findUnique: async () => null,
      create: async ({ data }) => {
        createdOrder = data;
        return { orderNumber: data.orderNumber, status: "PENDING", total: data.total };
      }
    }
  };
  return {
    order: transaction.order,
    $transaction: async (callback) => callback(transaction),
    get createdOrder() { return createdOrder; }
  };
}

describe("guest order creation", () => {
  it("calculates and persists totals using current catalogue prices", async () => {
    const db = createFakeDatabase({
      id: "three-in-one",
      name: "3 IN 1",
      price: 150,
      available: true,
      stock: null
    });
    const { order } = await createOrder({
      idempotencyKey: "00000000-0000-4000-8000-000000000001",
      customerName: "Test Customer",
      customerPhone: "+27 80 000 0000",
      fulfilment: "COLLECTION",
      privacyConsent: true,
      items: [{ productId: "three-in-one", quantity: 2 }]
    }, db);

    assert.equal(db.createdOrder.subtotal, 300);
    assert.equal(db.createdOrder.total, 300);
    assert.equal(db.createdOrder.items.create[0].unitPrice, 150);
    assert.match(order.orderNumber, /^MK-\d{8}-[A-F0-9]{10}$/);
    assert.equal(order.status, "PENDING");
  });

  it("rejects products without confirmed availability or price", async () => {
    const db = createFakeDatabase({
      id: "unpriced-item",
      name: "Unpriced item",
      price: null,
      available: false,
      stock: null
    });

    await assert.rejects(
      createOrder({
        idempotencyKey: "00000000-0000-4000-8000-000000000002",
        customerName: "Test Customer",
        customerPhone: "+27 80 000 0000",
        fulfilment: "COLLECTION",
        privacyConsent: true,
        items: [{ productId: "unpriced-item", quantity: 1 }]
      }, db),
      { code: "PRODUCT_UNAVAILABLE", status: 409 }
    );
    assert.equal(db.createdOrder, undefined);
  });
});
