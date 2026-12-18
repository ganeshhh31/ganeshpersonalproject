import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { deduplicateById, parseJsonArray } from "./storage.ts";

describe("storage parsing", () => {
  it("preserves malformed storage instead of parsing it as empty", () => {
    assert.equal(parseJsonArray("{not json"), null);
    assert.equal(parseJsonArray("{\"records\":[]}"), null);
  });

  it("deduplicates records by stable identifier", () => {
    assert.deepEqual(
      deduplicateById([
        { id: 1, name: "first" },
        { id: 1, name: "duplicate" },
        { id: 2, name: "second" },
      ]),
      [
        { id: 1, name: "first" },
        { id: 2, name: "second" },
      ],
    );
  });
});
