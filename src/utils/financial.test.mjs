import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateWorkerShare,
  parseCurrencyAmount,
  sumMoney,
} from "./financial.ts";

describe("financial calculations", () => {
  it("parses valid positive currency amounts without accepting malformed values", () => {
    assert.equal(parseCurrencyAmount(" 125.50 "), 125.5);
    assert.equal(parseCurrencyAmount("0"), null);
    assert.equal(parseCurrencyAmount("12.345"), null);
  });

  it("sums currency without floating-point drift", () => {
    assert.equal(sumMoney([0.1, 0.2]), 0.3);
  });

  it("uses the existing Pankaj full-share and other-worker half-share rule", () => {
    assert.equal(calculateWorkerShare("Pankaj", "Pankaj", 100), 100);
    assert.equal(calculateWorkerShare("Ajit", "Pankaj", 101), 50.5);
  });
});
