export type DailyReportPdfRecord = {
  date?: string;
  dateISO?: string;
  closedAt?: string;
  totalCollection?: number | string;
  cashTotal?: number | string;
  upiTotal?: number | string;
  totalExpenses?: number | string;
  profit?: number | string;
  workerReport?: {
    worker?: string;
    workDone?: number | string;
    share?: number | string;
  }[];
  expenses?: {
    category?: string;
    note?: string;
    amount?: number | string;
  }[];
  serviceReport?: {
    service?: string;
    count?: number | string;
  }[];
};

export type DailyReportPdfLabels = {
  locale: "en-IN" | "mr-IN" | "hi-IN";
  projectName: string;
  salonName: string;
  dailyBusinessReport: string;
  reportDate: string;
  generatedOn: string;
  financialSummary: string;
  totalRevenue: string;
  totalExpenditure: string;
  netProfit: string;
  revenueDetails: string;
  totalCollection: string;
  cashCollection: string;
  upiCollection: string;
  workerEarnings: string;
  workerName: string;
  individualCollection: string;
  earningsShare: string;
  expenseDetails: string;
  category: string;
  note: string;
  amount: string;
  serviceBreakdown: string;
  serviceName: string;
  serviceCount: string;
  closedAt: string;
  noReportRows: string;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

const escapeValue = (value: unknown) => escapeHtml(String(value ?? ""));

const formatAmount = (value: number | string | undefined) =>
  value === undefined || value === "" ? "—" : `₹${value}`;

const dateIsValid = (date: Date) => !Number.isNaN(date.getTime());

export const tryResolveReportDate = (
  report: DailyReportPdfRecord,
): Date | null => {
  if (report.dateISO) {
    const isoDate = new Date(report.dateISO);
    if (dateIsValid(isoDate)) return isoDate;
  }

  const displayDate = report.date?.trim();
  if (!displayDate) return null;

  const isoMatch = displayDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const numericYear = Number(year);
    const numericMonth = Number(month);
    const numericDay = Number(day);
    const parsedDate = new Date(numericYear, numericMonth - 1, numericDay);
    if (
      dateIsValid(parsedDate) &&
      parsedDate.getFullYear() === numericYear &&
      parsedDate.getMonth() === numericMonth - 1 &&
      parsedDate.getDate() === numericDay
    ) {
      return parsedDate;
    }
    return null;
  }

  const numericParts = displayDate.match(/\d+/g);
  if (numericParts?.length === 3) {
    const dateOrder = new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "numeric",
      year: "numeric",
    })
      .formatToParts(new Date(2001, 10, 23))
      .filter((part) => part.type === "day" || part.type === "month" || part.type === "year")
      .map((part) => part.type);
    const values = numericParts.map(Number);
    const parts: Record<string, number> = {};

    dateOrder.forEach((part, index) => {
      parts[part] = values[index];
    });

    let year = parts.year;
    if (year < 100) year += year >= 70 ? 1900 : 2000;

    const parsedDate = new Date(year, parts.month - 1, parts.day);
    if (
      dateIsValid(parsedDate) &&
      parsedDate.getFullYear() === year &&
      parsedDate.getMonth() === parts.month - 1 &&
      parsedDate.getDate() === parts.day
    ) {
      return parsedDate;
    }
  }

  const parsedDisplayDate = new Date(displayDate);
  if (dateIsValid(parsedDisplayDate)) return parsedDisplayDate;

  return null;
};

const resolveReportDate = (report: DailyReportPdfRecord) => {
  const parsedDate = tryResolveReportDate(report);
  if (parsedDate) return parsedDate;
  if (!report.dateISO && !report.date?.trim()) {
    throw new Error("The selected report does not contain a date.");
  }
  throw new Error("The selected report date could not be read.");
};

const formatClosedAt = (report: DailyReportPdfRecord, locale: string) => {
  if (report.dateISO) {
    const closedDate = new Date(report.dateISO);
    if (dateIsValid(closedDate)) {
      return closedDate.toLocaleTimeString(locale, {
        hour: "numeric",
        minute: "2-digit",
      });
    }
  }

  return report.closedAt ?? "";
};

export const getDailyReportFilename = (report: DailyReportPdfRecord) => {
  const date = resolveReportDate(report);
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `report_${year}-${month}-${day}.pdf`;
};

const amountMarkup = (value: number | string | undefined) =>
  escapeValue(formatAmount(value));

export const dailyReportPdfStyles = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #17212b;
    background: #ffffff;
    font-family: Arial, "Noto Sans Devanagari", sans-serif;
    font-size: 12px;
    line-height: 1.45;
  }
  .daily-report {
    width: 100%;
    max-width: 780px;
    margin: 0 auto;
    padding: 0 4px;
  }
  .report-header {
    padding: 0 0 14px;
    margin-bottom: 18px;
    border-bottom: 3px solid #0a7ea4;
  }
  .project-name {
    margin: 0;
    color: #0a7ea4;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .salon-name {
    margin: 4px 0 0;
    color: #687076;
    font-size: 12px;
  }
  h1 {
    margin: 6px 0 8px;
    color: #11181c;
    font-size: 24px;
    line-height: 1.2;
  }
  .report-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 5px 22px;
    margin-top: 12px;
    color: #424a50;
  }
  .report-meta p { margin: 0; }
  h2 {
    margin: 20px 0 9px;
    color: #17212b;
    font-size: 15px;
    page-break-after: avoid;
    break-after: avoid;
  }
  .summary-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 8px 0;
    margin: 0 -8px;
  }
  .summary-table td {
    width: 33.333%;
    padding: 11px 12px;
    vertical-align: top;
    background: #f3f6f8;
    border: 1px solid #e1e6e9;
    border-radius: 7px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .summary-label {
    display: block;
    margin-bottom: 5px;
    color: #606a70;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
  }
  .summary-value {
    color: #11181c;
    font-size: 18px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  table.details {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  table.details th,
  table.details td {
    padding: 8px 9px;
    text-align: left;
    vertical-align: top;
    border-bottom: 1px solid #e5e7eb;
    overflow-wrap: anywhere;
  }
  table.details th {
    color: #4c565d;
    background: #f3f6f8;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
  }
  table.details td.amount {
    width: 24%;
    text-align: right;
    white-space: nowrap;
    font-weight: 600;
  }
  table.details thead { display: table-header-group; }
  table.details tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .empty-row {
    color: #687076;
    font-style: italic;
  }
  .section-total {
    margin: 0 0 8px;
    color: #17212b;
    font-weight: 700;
  }
  @page { size: A4; margin: 14mm; }
  @media print {
    .daily-report { max-width: none; }
    h2 { page-break-after: avoid; break-after: avoid; }
  }
`;

export const buildDailyReportPdfMarkup = (
  report: DailyReportPdfRecord,
  labels: DailyReportPdfLabels,
  generatedOn: string,
) => {
  const workerRows = (report.workerReport ?? [])
    .map(
      (worker) => `
        <tr>
          <td>${escapeValue(worker.worker)}</td>
          <td class="amount">${amountMarkup(worker.workDone)}</td>
          <td class="amount">${amountMarkup(worker.share)}</td>
        </tr>
      `,
    )
    .join("");
  const expenseRows = (report.expenses ?? [])
    .map(
      (expense) => `
        <tr>
          <td>${escapeValue(expense.category)}</td>
          <td>${escapeValue(expense.note)}</td>
          <td class="amount">${amountMarkup(expense.amount)}</td>
        </tr>
      `,
    )
    .join("");
  const serviceRows = (report.serviceReport ?? [])
    .map(
      (service) => `
        <tr>
          <td>${escapeValue(service.service)}</td>
          <td class="amount">${escapeValue(service.count ?? "—")}</td>
        </tr>
      `,
    )
    .join("");
  const emptyRow = (columnCount: number) =>
    `<tr><td class="empty-row" colspan="${columnCount}">${escapeValue(labels.noReportRows)}</td></tr>`;
  const summaryCells = [
    `<td><span class="summary-label">${escapeValue(labels.totalRevenue)}</span><strong class="summary-value">${amountMarkup(report.totalCollection)}</strong></td>`,
  ];

  if (report.totalExpenses !== undefined) {
    summaryCells.push(
      `<td><span class="summary-label">${escapeValue(labels.totalExpenditure)}</span><strong class="summary-value">${amountMarkup(report.totalExpenses)}</strong></td>`,
    );
  }
  if (report.profit !== undefined) {
    summaryCells.push(
      `<td><span class="summary-label">${escapeValue(labels.netProfit)}</span><strong class="summary-value">${amountMarkup(report.profit)}</strong></td>`,
    );
  }

  const reportDate = escapeValue(
    resolveReportDate(report).toLocaleDateString(labels.locale),
  );
  const closeTime = report.closedAt
    ? `<p><strong>${escapeValue(labels.closedAt)}:</strong> ${escapeValue(formatClosedAt(report, labels.locale))}</p>`
    : "";

  return `
    <main class="daily-report">
      <header class="report-header">
        <p class="project-name">${escapeValue(labels.projectName)}</p>
        <p class="salon-name">${escapeValue(labels.salonName)}</p>
        <h1>${escapeValue(labels.dailyBusinessReport)}</h1>
        <div class="report-meta">
          <p><strong>${escapeValue(labels.reportDate)}:</strong> ${reportDate}</p>
          <p><strong>${escapeValue(labels.generatedOn)}:</strong> ${escapeValue(generatedOn)}</p>
          ${closeTime}
        </div>
      </header>

      <section>
        <h2>${escapeValue(labels.financialSummary)}</h2>
        <table class="summary-table"><tbody><tr>${summaryCells.join("")}</tr></tbody></table>
      </section>

      <section>
        <h2>${escapeValue(labels.revenueDetails)}</h2>
        <table class="details">
          <tbody>
            <tr><th>${escapeValue(labels.totalCollection)}</th><td class="amount">${amountMarkup(report.totalCollection)}</td></tr>
            <tr><th>${escapeValue(labels.cashCollection)}</th><td class="amount">${amountMarkup(report.cashTotal)}</td></tr>
            <tr><th>${escapeValue(labels.upiCollection)}</th><td class="amount">${amountMarkup(report.upiTotal)}</td></tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>${escapeValue(labels.workerEarnings)}</h2>
        <table class="details">
          <thead><tr>
            <th>${escapeValue(labels.workerName)}</th>
            <th>${escapeValue(labels.individualCollection)}</th>
            <th>${escapeValue(labels.earningsShare)}</th>
          </tr></thead>
          <tbody>${workerRows || emptyRow(3)}</tbody>
        </table>
      </section>

      <section>
        <h2>${escapeValue(labels.expenseDetails)}</h2>
        ${
          report.totalExpenses !== undefined
            ? `<p class="section-total">${escapeValue(labels.totalExpenditure)}: ${amountMarkup(report.totalExpenses)}</p>`
            : ""
        }
        <table class="details">
          <thead><tr>
            <th>${escapeValue(labels.category)}</th>
            <th>${escapeValue(labels.note)}</th>
            <th>${escapeValue(labels.amount)}</th>
          </tr></thead>
          <tbody>${expenseRows || emptyRow(3)}</tbody>
        </table>
      </section>

      <section>
        <h2>${escapeValue(labels.serviceBreakdown)}</h2>
        <table class="details">
          <thead><tr>
            <th>${escapeValue(labels.serviceName)}</th>
            <th>${escapeValue(labels.serviceCount)}</th>
          </tr></thead>
          <tbody>${serviceRows || emptyRow(2)}</tbody>
        </table>
      </section>
    </main>
  `;
};

export const buildDailyReportPdfHtml = (
  report: DailyReportPdfRecord,
  labels: DailyReportPdfLabels,
  generatedOn: string,
) => `<!doctype html>
<html lang="${escapeValue(labels.locale)}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeValue(getDailyReportFilename(report))}</title>
    <style>${dailyReportPdfStyles}</style>
  </head>
  <body>${buildDailyReportPdfMarkup(report, labels, generatedOn)}</body>
</html>`;
