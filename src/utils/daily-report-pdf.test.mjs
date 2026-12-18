import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildDailyReportPdfHtml,
  getDailyReportFilename,
} from "./daily-report-pdf-content.ts";

const labels = {
  locale: "en-IN",
  projectName: "Pankaj OS",
  salonName: "Pankaj Hair Salon",
  dailyBusinessReport: "Daily Business Report",
  reportDate: "Report Date",
  generatedOn: "Generated On",
  financialSummary: "Financial Summary",
  totalRevenue: "Total Revenue",
  totalExpenditure: "Total Expenditure",
  netProfit: "Net Profit",
  revenueDetails: "Revenue Details",
  totalCollection: "Total Collection",
  cashCollection: "Cash Collection",
  upiCollection: "UPI Collection",
  workerEarnings: "Worker Earnings",
  workerName: "Worker",
  individualCollection: "Individual Collection",
  earningsShare: "Earnings Share",
  expenseDetails: "Expense Details",
  category: "Category",
  note: "Note",
  amount: "Amount",
  serviceBreakdown: "Service Breakdown",
  serviceName: "Service",
  serviceCount: "Count",
  closedAt: "Closed at",
  noReportRows: "No entries",
};

describe("daily PDF report", () => {
  it("renders report financial values and worker/share rows", () => {
    const html = buildDailyReportPdfHtml(
      {
        date: "18/12/2026",
        totalCollection: 1000,
        cashTotal: 600,
        upiTotal: 400,
        totalExpenses: 250,
        profit: 750,
        workerReport: [{ worker: "Ajit", workDone: 400, share: 200 }],
        expenses: [{ category: "Rent", note: "Monthly", amount: 250 }],
        serviceReport: [{ service: "Hair Cut", count: 4 }],
      },
      labels,
      "18/12/2026",
    );
    assert.match(html, /₹1000/);
    assert.match(html, /Ajit/);
    assert.match(html, /₹200/);
    assert.match(html, /Hair Cut/);
  });

  it("creates a stable PDF filename", () => {
    assert.match(
      getDailyReportFilename({ date: "18/12/2026" }),
      /^report_\d{4}-\d{2}-\d{2}\.pdf$/,
    );
  });
});
