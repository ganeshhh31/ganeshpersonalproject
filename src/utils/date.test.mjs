import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatLocalDateKey, parseStoredLocalDate } from "./date.ts";

describe("local date handling", () => {
  it("formats local calendar dates without UTC conversion", () => {
    assert.equal(formatLocalDateKey(new Date(2026, 0, 5)), "2026-01-05");
  });

  it("handles ISO, month-first and day-first stored dates", () => {
    assert.equal(formatLocalDateKey(parseStoredLocalDate("2026-03-01")), "2026-03-01");
    assert.equal(formatLocalDateKey(parseStoredLocalDate("12/18/2026")), "2026-12-18");
    assert.equal(formatLocalDateKey(parseStoredLocalDate("18/12/2026")), "2026-12-18");
  });
});
