import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { ApiError } from "../src/api/client.js";
import { buildOrderMessage, isServiceUnavailable } from "../src/shared/order-messages.js";
import { createApp } from "../src/server/app.js";
import { trackOrderSchema, createOrderSchema } from "../src/server/validators/orders.js";

const customer = { name: "Test Customer", phone: "078 000 0000", fulfilment: "Delivery", address: "1 Test Road", notes: "" };
const items = [{ product: { name: "3 IN 1", price: 250 }, quantity: 2 }];

describe("WhatsApp fallback", () => {
  it("is offered only when the service cannot take the order", () => {
    for (const options of [{}, { status: 404 }, { status: 405 }, { status: 429, code: "RATE_LIMITED" }, { status: 500, code: "INTERNAL_ERROR" }, { status: 503, code: "DATABASE_UNAVAILABLE" }]) {
      assert.equal(isServiceUnavailable(new ApiError("x", options)), true, JSON.stringify(options));
    }
    for (const options of [{ status: 400, code: "INVALID_REQUEST" }, { status: 409, code: "INSUFFICIENT_STOCK" }]) {
      assert.equal(isServiceUnavailable(new ApiError("x", options)), false, JSON.stringify(options));
    }
  });

  it("carries the whole order and does not claim it was saved", () => {
    const message = buildOrderMessage({ businessName: "Shop", orderNumber: null, items, total: 500, customer });
    for (const part of ["could not confirm", "3 IN 1 × 2 (R 250 each)", "Estimated total: R 500", "Test Customer", "078 000 0000", "1 Test Road"]) {
      assert.ok(message.includes(part), part);
    }
  });
});

describe("tracking and error responses", () => {
  it("accepts a lowercase order reference", () => {
    const parsed = trackOrderSchema.parse({ orderNumber: " mk-20261223-abc123 ", phone: "0780000000" });
    assert.equal(parsed.orderNumber, "MK-20261223-ABC123");
  });

  it("rejects an undiallable phone number at checkout", () => {
    const result = createOrderSchema.safeParse({ customerName: "Test", customerPhone: "0-------", fulfilment: "COLLECTION", privacyConsent: true, items: [{ productId: "a", quantity: 1 }] });
    assert.equal(result.success, false);
  });

  it("does not leak parser or database error text", async () => {
    const app = createApp({ database: { order: { findFirst: async () => { const error = new Error("secret table detail"); error.code = "P2021"; throw error; } } } });
    const badJson = await request(app).post("/api/v1/orders").set("content-type", "application/json").send("{bad");
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.error.message, "The request could not be read. Please try again.");

    const original = console.error;
    console.error = () => {};
    const failed = await request(app).get("/api/v1/orders/track").query({ orderNumber: "MK-123456", phone: "0780000000" });
    console.error = original;
    assert.equal(failed.status, 500);
    assert.equal(failed.body.error.code, "INTERNAL_ERROR");
    assert.ok(!JSON.stringify(failed.body).includes("secret"));
  });
});
