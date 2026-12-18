import type { RangeReportPdfRecord } from "./range-report-pdf";

export const aggregateRangeReports = (reports: RangeReportPdfRecord[]) => {
  const sum = (
    getValue: (report: RangeReportPdfRecord) => number | string | undefined,
  ) =>
    reports.reduce(
      (total, report) => total + (Number(getValue(report)) || 0),
      0,
    );
  const revenue = sum((report) => report.totalCollection);
  const cash = sum((report) => report.cashTotal);
  const upi = sum((report) => report.upiTotal);
  const expenses = sum((report) => report.totalExpenses);
  const reportedProfit = sum((report) => report.profit);
  const hasReportedProfit = reports.some(
    (report) => report.profit !== undefined && report.profit !== "",
  );

  return {
    revenue,
    cash,
    upi,
    expenses,
    profit: hasReportedProfit ? reportedProfit : revenue - expenses,
  };
};
