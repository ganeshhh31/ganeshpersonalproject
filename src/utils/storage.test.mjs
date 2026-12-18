import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  deduplicateById,
  parseJsonArray,
  safelyCloseDay,
  safelyStartNewDay,
} from "./storage.ts";

const memoryStore = (initial) => {
  const values = new Map(Object.entries(initial));
  return {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value);
    },
    removeItem: async (key) => {
      values.delete(key);
    },
    values,
  };
};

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

  it("rolls back day-close writes after a partial storage failure", async () => {
    const store = memoryStore({
      reports: '[{"date":"old"}]',
      transactions: '[{"id":1}]',
      dayClosed: "false",
    });
    store.removeItem = async (key) => {
      if (key === "transactions") throw new Error("remove failed");
      store.values.delete(key);
    };

    await assert.rejects(() =>
      safelyCloseDay(store, '[{"date":"new"}]'),
    );
    assert.equal(store.values.get("reports"), '[{"date":"old"}]');
    assert.equal(store.values.get("transactions"), '[{"id":1}]');
    assert.equal(store.values.get("dayClosed"), "false");
  });

  it("rolls back new-day removals after a partial failure", async () => {
    const store = memoryStore({
      dayClosed: "true",
      settlements: '[{"worker":"Ajit"}]',
    });
    store.removeItem = async (key) => {
      if (key === "settlements") throw new Error("remove failed");
      store.values.delete(key);
    };

    await assert.rejects(() => safelyStartNewDay(store));
    assert.equal(store.values.get("dayClosed"), "true");
    assert.equal(store.values.get("settlements"), '[{"worker":"Ajit"}]');
  });
});
