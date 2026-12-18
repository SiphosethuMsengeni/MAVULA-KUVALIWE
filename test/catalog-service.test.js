import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { listCatalog } from "../src/server/services/catalog-service.js";

function createDatabase() {
  const calls = [];
  return {
    calls,
    product: {
      findMany: async (query) => {
        calls.push(query);
        return [];
      },
      count: async () => 0
    },
    category: { findMany: async () => [] }
  };
}

describe("catalogue queries", () => {
  it("searches product variants and descriptions as well as names", async () => {
    const db = createDatabase();
    await listCatalog({ q: "550", page: 1, pageSize: 24 }, db);
    assert.deepEqual(db.calls[0].where.OR.map((field) => Object.keys(field)[0]), [
      "name",
      "variant",
      "description"
    ]);
  });

  it("keeps products without confirmed prices after priced products", async () => {
    const db = createDatabase();
    await listCatalog({ sort: "price_asc", page: 1, pageSize: 24 }, db);
    assert.deepEqual(db.calls[0].orderBy[0], {
      price: { sort: "asc", nulls: "last" }
    });
  });
});
