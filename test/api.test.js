import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/server/app.js";

describe("API request validation", () => {
  let app;
  const prisma = {
    product: {
      findMany: async () => [],
      count: async () => 0
    },
    category: { findMany: async () => [] },
    order: { findFirst: async () => null },
    enquiry: { create: async () => ({}) },
    $transaction: async (operation) => operation(prisma)
  };

  beforeEach(() => {
    app = createApp({ database: prisma });
  });

  it("reports database configuration in the health response", async () => {
    const response = await request(app).get("/api/v1/health");
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: "ok", databaseConfigured: true });
  });

  it("rejects out-of-range catalogue pagination", async () => {
    const response = await request(app).get("/api/v1/catalog?pageSize=1000");
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "INVALID_REQUEST");
  });

  it("requires explicit consent when creating a guest order", async () => {
    const response = await request(app).post("/api/v1/orders").send({
      customerName: "Test Customer",
      customerPhone: "+27 80 000 0000",
      fulfilment: "COLLECTION",
      items: [{ productId: "three-in-one", quantity: 1 }]
    });
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "INVALID_REQUEST");
  });

  it("does not reveal an order without the matching customer phone", async () => {
    const response = await request(app)
      .get("/api/v1/orders/track")
      .query({ orderNumber: "MK-20261218-1234567890" });
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "INVALID_REQUEST");
  });

  it("keeps the existing enquiry endpoint available", async () => {
    const response = await request(app).post("/api/enquiries").send({
      name: "Test Customer",
      contact: "0780000000",
      message: "Please contact me."
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
  });
});
