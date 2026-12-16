import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import type {
  DailyReportPdfLabels,
  DailyReportPdfRecord,
} from "./daily-report-pdf-content";
import {
  buildDailyReportPdfHtml,
  getDailyReportFilename,
} from "./daily-report-pdf-content";

export async function downloadDailyReportPdf(
  report: DailyReportPdfRecord,
  labels: DailyReportPdfLabels,
) {
  const filename = getDailyReportFilename(report);
  const html = buildDailyReportPdfHtml(
    report,
    labels,
    new Date().toLocaleDateString(labels.locale),
  );
  const { uri: temporaryUri } = await Print.printToFileAsync({ html });
  const documentsDirectory = FileSystem.documentDirectory;

  if (!documentsDirectory) {
    throw new Error("The app documents directory is not available.");
  }

  const savedUri = `${documentsDirectory}${filename}`;
  const existingFile = await FileSystem.getInfoAsync(savedUri);
  if (existingFile.exists) {
    await FileSystem.deleteAsync(savedUri, { idempotent: true });
  }
  await FileSystem.copyAsync({ from: temporaryUri, to: savedUri });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("File sharing is not available on this device.");
  }

  await Sharing.shareAsync(savedUri, {
    dialogTitle: labels.dailyBusinessReport,
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
  });
}
