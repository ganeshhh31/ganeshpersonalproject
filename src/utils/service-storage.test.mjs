import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { normalizeStoredServices } from "./service-storage.ts";

describe("stored services migration", () => {
  it("preserves legacy custom service names and known default prices", () => {
    assert.deepEqual(
      normalizeStoredServices(["Hair Cut", "Custom Fade"]),
      [
        { id: "legacy-service-0", name: "Hair Cut", price: 150 },
        { id: "legacy-service-1", name: "Custom Fade", price: 100 },
      ],
    );
  });

  it("preserves current service records and rejects unknown structures", () => {
    const stored = [{ id: "custom-1", name: "Custom Fade", price: 275 }];
    assert.deepEqual(normalizeStoredServices(stored), stored);
    assert.throws(() => normalizeStoredServices({ services: stored }));
  });
});
