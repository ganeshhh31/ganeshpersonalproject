import type {
  DailyReportPdfLabels,
  DailyReportPdfRecord,
} from "./daily-report-pdf-content";
import {
  buildDailyReportPdfMarkup,
  dailyReportPdfStyles,
  getDailyReportFilename,
} from "./daily-report-pdf-content";

export async function downloadDailyReportPdf(
  report: DailyReportPdfRecord,
  labels: DailyReportPdfLabels,
) {
  if (typeof document === "undefined") {
    throw new Error("PDF downloads are only available in a browser.");
  }

  const filename = getDailyReportFilename(report);
  const generatedOn = new Date().toLocaleDateString(labels.locale);
  const wrapper = document.createElement("div");
  wrapper.setAttribute("aria-hidden", "true");
  Object.assign(wrapper.style, {
    position: "fixed",
    left: "0",
    top: "0",
    zIndex: "-1",
    width: "700px",
    backgroundColor: "#ffffff",
  });

  const style = document.createElement("style");
  style.textContent = dailyReportPdfStyles;
  const content = document.createElement("div");
  content.innerHTML = buildDailyReportPdfMarkup(report, labels, generatedOn);
  wrapper.append(style, content);
  document.body.appendChild(wrapper);

  try {
    const { default: html2pdf } = await import("html2pdf.js");
    await html2pdf()
      .set({
        filename,
        margin: 12,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: false,
          windowWidth: 760,
          scrollY: 0,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .from(content)
      .save(filename);
  } finally {
    wrapper.remove();
  }
}
