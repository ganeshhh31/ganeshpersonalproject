import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { RangePdfLabels, RangeReportPdfRecord } from "./range-report-pdf";
import { aggregateRangeReports } from "./range-report-aggregate";

const money = (value: number | string | undefined) =>
  value === undefined || value === "" ? "—" : `₹${value}`;

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export const buildRangePdfHtml = (
  reports: RangeReportPdfRecord[],
  labels: RangePdfLabels,
  start: string,
  end: string,
  generatedOn: string,
) => {
  const { revenue, cash, upi, expenses, profit } =
    aggregateRangeReports(reports);
  const workerTotals = new Map<string, { earnings: number; share: number }>();
  reports.forEach((report) =>
    (report.workerReport ?? []).forEach((worker) => {
      const name = worker.worker || "";
      const current = workerTotals.get(name) ?? { earnings: 0, share: 0 };
      workerTotals.set(name, {
        earnings: current.earnings + (Number(worker.workDone) || 0),
        share: current.share + (Number(worker.share) || 0),
      });
    }),
  );
  const workerRows =
    [...workerTotals.entries()]
      .map(
        ([name, values]) =>
          `<tr><td>${escapeHtml(name)}</td><td>${money(values.earnings)}</td><td>${money(values.share)}</td></tr>`,
      )
      .join("") || `<tr><td colspan="3">${escapeHtml(labels.noEntries)}</td></tr>`;
  const dailySections = [...reports]
    .sort((a, b) => String(a.dateISO ?? a.date).localeCompare(String(b.dateISO ?? b.date)))
    .map((report) => {
      const expenseRows =
        (report.expenses ?? [])
          .map(
            (expense) =>
              `<li>${escapeHtml(expense.category)}${expense.note ? ` — ${escapeHtml(expense.note)}` : ""}: ${money(expense.amount)}</li>`,
          )
          .join("") || `<li>${escapeHtml(labels.noEntries)}</li>`;
      const workerRowsForDay =
        (report.workerReport ?? [])
          .map(
            (worker) =>
              `<tr><td>${escapeHtml(worker.worker)}</td><td>${money(worker.workDone)}</td><td>${money(worker.share)}</td></tr>`,
          )
          .join("") || `<tr><td colspan="3">${escapeHtml(labels.noEntries)}</td></tr>`;
      const serviceRows =
        (report.serviceReport ?? [])
          .map(
            (service) =>
              `<tr><td>${escapeHtml(service.service)}</td><td>${escapeHtml(service.count)}</td></tr>`,
          )
          .join("") || `<tr><td colspan="2">${escapeHtml(labels.noEntries)}</td></tr>`;
      return `<section class="day"><h2>${escapeHtml(report.date)}</h2>
        <div class="grid"><div>${labels.revenue}: ${money(report.totalCollection)}</div><div>${labels.cash}: ${money(report.cashTotal)}</div><div>${labels.upi}: ${money(report.upiTotal)}</div><div>${labels.expenses}: ${money(report.totalExpenses)}</div><div>${labels.profit}: ${money(report.profit)}</div></div>
        <h3>${labels.expenses}</h3><ul>${expenseRows}</ul>
        <h3>${labels.workerEarnings}</h3><table><thead><tr><th>${labels.worker}</th><th>${labels.earnings}</th><th>${labels.share}</th></tr></thead><tbody>${workerRowsForDay}</tbody></table>
        <h3>${labels.services}</h3><table><thead><tr><th>${labels.services}</th><th>Count</th></tr></thead><tbody>${serviceRows}</tbody></table></section>`;
    })
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"/><style>
    @page{size:A4;margin:14mm}body{font-family:Arial,sans-serif;color:#18212f;font-size:11px}h1{font-size:22px;margin:0 0 8px}h2{font-size:16px;margin-top:16px}h3{font-size:13px}.period{color:#536171;margin-bottom:14px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.grid div{padding:7px;background:#f3f6f8;border-radius:5px}.day{break-before:page;border-top:1px solid #d8dee5;padding-top:8px}table{width:100%;border-collapse:collapse;margin:5px 0}th,td{border:1px solid #d8dee5;padding:5px;text-align:left}th{background:#eef2f5}.footer{color:#687076;margin-top:12px}@media print{.day{break-before:page}}
  </style></head><body>
    <h1>${escapeHtml(labels.title)}</h1><div class="period">${escapeHtml(labels.period)}: ${escapeHtml(start)} – ${escapeHtml(end)}</div>
    <h2>${escapeHtml(labels.overallSummary)}</h2><div class="grid"><div>${labels.revenue}: ${money(revenue)}</div><div>${labels.cash}: ${money(cash)}</div><div>${labels.upi}: ${money(upi)}</div><div>${labels.expenses}: ${money(expenses)}</div><div>${labels.profit}: ${money(profit)}</div></div>
    <h3>${labels.workerEarnings}</h3><table><thead><tr><th>${labels.worker}</th><th>${labels.earnings}</th><th>${labels.share}</th></tr></thead><tbody>${workerRows}</tbody></table>
    <h2>${escapeHtml(labels.dateDetails)}</h2>${dailySections || `<p>${escapeHtml(labels.noEntries)}</p>`}
    <div class="footer">${escapeHtml(generatedOn)}</div>
  </body></html>`;
};

export async function downloadRangeReportPdf(
  reports: RangeReportPdfRecord[],
  labels: RangePdfLabels,
  start: string,
  end: string,
) {
  const html = buildRangePdfHtml(reports, labels, start, end, new Date().toLocaleDateString());
  const { uri: temporaryUri } = await Print.printToFileAsync({ html });
  const directory = FileSystem.documentDirectory;
  if (!directory) throw new Error("The app documents directory is not available.");
  const filename = `pankaj-os-reports-${start}-${end}.pdf`;
  const savedUri = `${directory}${filename}`;
  const existing = await FileSystem.getInfoAsync(savedUri);
  if (existing.exists) {
    await FileSystem.deleteAsync(savedUri, { idempotent: true });
  }
  await FileSystem.copyAsync({ from: temporaryUri, to: savedUri });

  if (Platform.OS === "android") {
    const contentUri = await FileSystem.getContentUriAsync(savedUri);
    try {
      const { startActivityAsync } = await import("expo-intent-launcher");
      await startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        type: "application/pdf",
        flags: 1,
      });
      return;
    } catch (error) {
      try {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(savedUri, { mimeType: "application/pdf", dialogTitle: labels.title });
          return;
        }
      } catch (shareError) {
        throw new Error(
          `PDF was created but could not be opened or shared: ${String(shareError)}`,
        );
      }
      throw new Error(
        `PDF was created but could not be opened and sharing is unavailable: ${String(error)}`,
      );
    }
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(savedUri, { mimeType: "application/pdf", dialogTitle: labels.title });
  }
}
