export type RangeReportPdfRecord = {
  date: string;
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
  expenses?: { category?: string; note?: string; amount?: number | string }[];
  serviceReport?: { service?: string; count?: number | string }[];
};

export type RangePdfLabels = {
  title: string;
  period: string;
  overallSummary: string;
  revenue: string;
  cash: string;
  upi: string;
  expenses: string;
  profit: string;
  workerEarnings: string;
  worker: string;
  earnings: string;
  share: string;
  dateDetails: string;
  services: string;
  noEntries: string;
};

export { downloadRangeReportPdf } from "./range-report-pdf.native";
