/**
 * Tests for how `summ-sweep/` writes the chain's amounts and tells
 * whether Summ's figure stands for one (`amounts.js`): an amount as
 * decimal text, of up to 255 decimals, and the two forms of a figure
 * Summ prints, the amount as a JavaScript number and the amount rounded
 * to 10 significant digits, each matched up to the steps the module
 * allows. `summ-sweep.test.js` tests the match of legs that uses them.
 * @module test/summ-sweep-amounts.test
 *
 * The amounts are made up.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { decimalText, summHolds } from "../summ-sweep/amounts.js";

/** A made-up amount of HEX: 12345.67890123, in HEX's smallest units. */
const AMOUNT = 1234567890123n;

describe("summHolds and decimalText", () => {
  it("write an amount as decimal text", () => {
    assert.equal(decimalText(AMOUNT, 8), "12345.67890123");
    assert.equal(decimalText(5n * 10n ** 18n, 18), "5");
  });

  it("write an amount of a token whose decimals are above 80, up to 255, as a uint8 holds them", () => {
    assert.equal(decimalText(5n, 255), `0.${"0".repeat(254)}5`);
  });

  it("match the amount as a JavaScript number, and the amount rounded to 10 significant digits", () => {
    assert.equal(summHolds(AMOUNT, 8, "12345.67890123"), true);
    assert.equal(summHolds(123456789087n, 8, "1234.567891"), true);
    assert.equal(
      summHolds(1234567890678000000000000000n, 18, "1234567891"),
      true,
    );
  });

  it("keep every digit of the whole part when rounding", () => {
    assert.equal(summHolds(12345678901513000000n, 9, "12345678902"), true);
    assert.equal(summHolds(12345678901513000000n, 9, "12345678900"), false);
  });

  it("match a figure two roundings to a JavaScript number moved", () => {
    const raw = 1234567891234639162234567n;
    const viaNumber = Number(raw) / 1e18;

    assert.notEqual(viaNumber, Number(decimalText(raw, 18)));
    assert.equal(summHolds(raw, 18, String(viaNumber)), true);
  });

  it("match a rounded figure one step off the rounded amount", () => {
    /*- 1234567.891 lies between 2 ** 20 and 2 ** 21, where the step is
     * 2 ** -32. */
    const oneStepUp = String(1234567.891 + 2 ** -32);

    assert.equal(oneStepUp, "1234567.8910000003");
    assert.equal(summHolds(1234567890987654321000000n, 18, oneStepUp), true);
  });

  it("refuse a figure that is neither form of the amount", () => {
    assert.equal(summHolds(AMOUNT, 8, "12345.67890125"), false);
    assert.equal(summHolds(123456789087n, 8, "1234.567893"), false);
    assert.equal(summHolds(150000000n, 8, "1"), false);
    assert.equal(summHolds(1n, 0, "x"), false);
    assert.equal(summHolds(0n, 0, " "), false);
    assert.equal(summHolds(AMOUNT, null, "12345.67890123"), false);
  });
});
