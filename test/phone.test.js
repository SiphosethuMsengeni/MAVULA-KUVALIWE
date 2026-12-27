import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, phoneLookupVariants } from "../src/shared/phone.js";

describe("phone numbers", () => {
  it("treats local and international South African formats as the same number", () => {
    for (const input of ["078 000 0000", "0780000000", "(078) 000-0000", "+27 78 000 0000", "27780000000", "0027780000000", "+27 (0)78 000 0000"]) {
      assert.equal(normalizePhone(input), "27780000000", input);
    }
  });

  it("accepts foreign numbers written with a country code", () => {
    assert.equal(normalizePhone("+44 7700 900123"), "447700900123");
  });

  it("rejects numbers that cannot be dialled", () => {
    for (const input of ["", "0-------", "12345678", "078000000", "07800000000", "+27 12", "phone", "078+000+0000"]) {
      assert.equal(normalizePhone(input), null, input);
    }
  });

  it("still finds orders saved in the old as-typed formats", () => {
    const variants = phoneLookupVariants("+27 78 000 0000");
    for (const stored of ["0780000000", "27780000000", "270780000000", "0027780000000"]) {
      assert.ok(variants.includes(stored), stored);
    }
  });
});
