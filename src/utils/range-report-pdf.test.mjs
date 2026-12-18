import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { aggregateRangeReports } from "./range-report-aggregate.ts";

describe("range report PDF", () => {
  it("totals actual reports and renders chronological daily sections", () => {
    assert.deepEqual(
      aggregateRangeReports(
      [
        { date: "2026-12-18", totalCollection: 600, cashTotal: 400, upiTotal: 200, totalExpenses: 100, profit: 500, workerReport: [{ worker: "Ajit", workDone: 300, share: 150 }], serviceReport: [{ service: "Hair Cut", count: 3 }] },
        { date: "2026-12-17", totalCollection: 400, cashTotal: 100, upiTotal: 300, totalExpenses: 50, profit: 350, workerReport: [{ worker: "Ajit", workDone: 200, share: 100 }] },
      ],
      ),
      { revenue: 1000, cash: 500, upi: 500, expenses: 150, profit: 850 },
    );
  });
});
