import type { DailyReportPdfLabels } from "@/src/utils/daily-report-pdf-content";
import { translations, type Language } from "./index";

export type DailyReportPdfLanguage = Language;

const getAppLanguagePdfLabels = (
  language: Language,
): DailyReportPdfLabels => {
  const source = translations[language];

  return {
    locale:
      language === "en" ? "en-IN" : language === "hi" ? "hi-IN" : "mr-IN",
    projectName: source.projectTitle,
    salonName: source.salonTitle,
    dailyBusinessReport: source.dailyBusinessReport,
    reportDate: source.reportDate,
    generatedOn: source.reportGeneratedOn,
    financialSummary: source.financialSummary,
    totalRevenue: source.totalRevenue,
    totalExpenditure: source.totalExpenditure,
    netProfit: source.netProfit,
    revenueDetails: source.revenueDetails,
    totalCollection: source.totalCollection,
    cashCollection: source.cashCollection,
    upiCollection: source.upiCollection,
    workerEarnings: source.workerEarnings,
    workerName: source.worker,
    individualCollection: source.individualCollection,
    earningsShare: source.earningsShare,
    expenseDetails: source.expenseDetails,
    category: source.category,
    note: source.note,
    amount: source.amount,
    serviceBreakdown: source.serviceBreakdown,
    serviceName: source.service,
    serviceCount: source.serviceCount,
    closedAt: source.closedAt,
    noReportRows: source.noReportRows,
  };
};

export const getDailyReportPdfLabels = (
  language: DailyReportPdfLanguage,
): DailyReportPdfLabels => getAppLanguagePdfLabels(language);
