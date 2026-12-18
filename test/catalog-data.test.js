import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { seedProducts } from "../src/data/catalog.js";

describe("business price-list catalogue", () => {
  it("uses unique product identifiers and keeps explicitly listed price variants separate", () => {
    const ids = seedProducts.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length);

    const gamblingOptions = seedProducts.filter((item) => item.name === "Gambling Combo");
    assert.deepEqual(gamblingOptions.map((item) => item.price).sort((a, b) => a - b), [550, 750]);
    assert.ok(gamblingOptions.every((item) => item.variant));
  });

  it("includes the separately listed body butter at its supplied price", () => {
    const bodyButter = seedProducts.find((item) => item.id === "body-butter");
    assert.equal(bodyButter?.name, "Body Butter");
    assert.equal(bodyButter?.price, 150);
  });

  it("lists 2 IN 1 and 3 IN 1 once under Siwasho ne Muthi", () => {
    for (const id of ["two-in-one", "three-in-one"]) {
      const matches = seedProducts.filter((item) => item.id === id);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].category, "siwasho-muthi");
    }
  });
});
