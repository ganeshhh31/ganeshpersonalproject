import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type {
  DailyReportPdfLabels,
  DailyReportPdfRecord,
} from "./daily-report-pdf-content";
import {
  buildDailyReportPdfHtml,
  getDailyReportFilename,
} from "./daily-report-pdf-content";

const FLAG_GRANT_READ_URI_PERMISSION = 1;

const createPdfOpenError = () => {
  const error = new Error("The saved PDF could not be opened or shared.");
  error.name = "DailyReportPdfOpenError";
  return error;
};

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

  if (Platform.OS === "android") {
    const contentUri = await FileSystem.getContentUriAsync(savedUri);
    if (!contentUri.startsWith("content://")) {
      throw new Error("The PDF could not be made accessible to Android viewers.");
    }

    const { startActivityAsync } = await import("expo-intent-launcher");
    try {
      await startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        type: "application/pdf",
        flags: FLAG_GRANT_READ_URI_PERMISSION,
      });
      return;
    } catch (openError) {
      let sharingAvailable: boolean;
      try {
        sharingAvailable = await Sharing.isAvailableAsync();
      } catch (availabilityError) {
        console.error(
          "Could not check Android PDF sharing availability",
          availabilityError,
        );
        throw createPdfOpenError();
      }

      if (!sharingAvailable) {
        console.error("No PDF viewer could open the saved report", openError);
        throw createPdfOpenError();
      }

      try {
        await Sharing.shareAsync(savedUri, {
          dialogTitle: labels.dailyBusinessReport,
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
        });
        return;
      } catch (shareError) {
        console.error("Could not open or share the saved PDF", {
          openError,
          shareError,
        });
        throw createPdfOpenError();
      }
    }
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("File sharing is not available on this device.");
  }

  await Sharing.shareAsync(savedUri, {
    dialogTitle: labels.dailyBusinessReport,
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
  });
}
