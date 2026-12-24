import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { ApiError } from "../src/api/client.js";
import { allowsWhatsAppFallback, buildOrderMessage, classifyApiError, findOrderProblem } from "../src/shared/order-messages.js";
import { normalizePhone } from "../src/shared/phone.js";
import { createApp } from "../src/server/app.js";
import { trackOrderSchema, createOrderSchema } from "../src/server/validators/orders.js";

const customer = { name: "Test Customer", phone: "078 000 0000", fulfilment: "Delivery", address: "1 Test Road", notes: "" };
const items = [{ product: { name: "3 IN 1", price: 250 }, quantity: 2 }];

describe("WhatsApp fallback", () => {
  it("tells outages, missing routes, refusals and unexpected errors apart", () => {
    const cases = {
      outage: [{}, { status: 408 }, { status: 429, code: "RATE_LIMITED" }, { status: 500, code: "INTERNAL_ERROR" }, { status: 502 }, { status: 503, code: "DATABASE_UNAVAILABLE" }, { status: 504 }, { status: 522 }],
      missing: [{ status: 404 }, { status: 405 }, { status: 200 }, { status: 404, code: "NOT_FOUND" }],
      rejected: [{ status: 400, code: "INVALID_REQUEST" }, { status: 400, code: "REQUEST_TOO_LARGE" }, { status: 404, code: "ORDER_NOT_FOUND" }, { status: 409, code: "PRODUCT_UNAVAILABLE" }, { status: 409, code: "INSUFFICIENT_STOCK" }, { status: 409, code: "STOCK_CHANGED" }, { status: 409, code: "ORDER_ALREADY_RECEIVED" }],
      unexpected: [{ status: 400 }, { status: 401 }, { status: 403 }, { status: 413 }, { status: 418 }, { status: 501 }, { status: 302 }]
    };
    for (const [kind, list] of Object.entries(cases)) {
      for (const options of list) {
        const error = new ApiError("x", options);
        assert.equal(classifyApiError(error), kind, JSON.stringify(options));
        assert.equal(allowsWhatsAppFallback(error), kind === "outage" || kind === "missing", JSON.stringify(options));
      }
    }
    assert.equal(allowsWhatsAppFallback(new Error("a bug in the page")), false);
  });

  it("blocks sold-out and invalid orders in the browser, before any request or fallback", () => {
    const stocked = [{ product: { name: "3 IN 1", price: 250, available: true, stock: null }, quantity: 1 }];
    const withProduct = (change, quantity = 1) => [{ product: { ...stocked[0].product, ...change }, quantity }];
    assert.equal(findOrderProblem(stocked, customer), null);
    for (const [list, who] of [
      [withProduct({ available: false }), customer],
      [withProduct({ price: null }), customer],
      [withProduct({ stock: 1 }, 2), customer],
      [withProduct({}, 51), customer],
      [[], customer],
      [stocked, { ...customer, name: " " }],
      [stocked, { ...customer, phone: "0-------" }],
      [stocked, { ...customer, address: "  " }],
      [stocked, { ...customer, notes: "x".repeat(501) }]
    ]) {
      assert.equal(typeof findOrderProblem(list, who), "string");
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

  it("applies the same phone rule to checkout and tracking", () => {
    const order = (customerPhone) => createOrderSchema.safeParse({ idempotencyKey: "00000000-0000-4000-8000-000000000001", customerName: "Test", customerPhone, fulfilment: "COLLECTION", privacyConsent: true, items: [{ productId: "a", quantity: 1 }] });
    for (const phone of ["078 000 0000", "+27 (0)78 000 0000", "+44 7700 900123", "0-------", "12345678", "078000000", ""]) {
      const valid = normalizePhone(phone) !== null;
      assert.equal(order(phone).success, valid, `checkout ${phone}`);
      assert.equal(trackOrderSchema.safeParse({ orderNumber: "MK-123456", phone }).success, valid, `tracking ${phone}`);
    }
  });

  it("requires an idempotency key on every order", () => {
    const result = createOrderSchema.safeParse({ customerName: "Test", customerPhone: "0780000000", fulfilment: "COLLECTION", privacyConsent: true, items: [{ productId: "a", quantity: 1 }] });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].path[0], "idempotencyKey");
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
