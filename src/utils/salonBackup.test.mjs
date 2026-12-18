import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { validateSalonBackup } from "./salonBackup.ts";

describe("salon backup validation", () => {
  it("accepts a complete supported backup and rejects malformed/incomplete backups", () => {
    assert.equal(
      validateSalonBackup({
        format: "pankaj-os-salon-backup",
        version: 1,
        createdAt: "2026-12-18T00:00:00.000Z",
        data: {
          workers: [],
          services: [],
          transactions: [],
          expenses: [],
          reports: [],
          settlements: [],
          dayClosed: "true",
        },
      }),
      true,
    );
    assert.equal(validateSalonBackup({ format: "wrong" }), false);
    assert.equal(
      validateSalonBackup({
        format: "pankaj-os-salon-backup",
        version: 1,
        createdAt: "2026-12-18T00:00:00.000Z",
        data: { workers: "not-an-array" },
      }),
      false,
    );
  });
});
