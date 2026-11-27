import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

export interface RankedItem {
  label: string;
  scoreText: string;
  percentage: number;
  badge?: string;
  details?: string[];
}

export interface ReportPayload {
  testTitle: string;
  candidateName?: string;
  generatedAt?: string;
  highlightLabel: string;
  highlightValue: string;
  summaryText: string;
  items: RankedItem[];
  chartPngDataUrl?: string;
  fontBytes?: {
    regularTtf: Uint8Array;
    boldTtf: Uint8Array;
  };
}

const CREAM_BG = rgb(250 / 255, 245 / 255, 236 / 255); // #FAF5EC
const CARD_WHITE = rgb(1, 1, 1);
const BORDER_SOFT = rgb(230 / 255, 222 / 255, 200 / 255); // #E6DEC8
const INK_PRIMARY = rgb(30 / 255, 41 / 255, 59 / 255); // #1E293B
const INK_SECONDARY = rgb(100 / 255, 116 / 255, 139 / 255); // #64748B
const ACCENT_BLUE = rgb(37 / 255, 99 / 255, 235 / 255); // #2563EB
const ACCENT_EMERALD = rgb(16 / 255, 185 / 255, 129 / 255); // #10B981

export async function buildReportPdfBytes(payload: ReportPayload): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  let regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  let boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  if (payload.fontBytes) {
    pdfDoc.registerFontkit(fontkit);
    regularFont = await pdfDoc.embedFont(payload.fontBytes.regularTtf);
    boldFont = await pdfDoc.embedFont(payload.fontBytes.boldTtf);
  }

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89; // A4
  const margin = 36;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const paintPageFrame = () => {
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
      color: CREAM_BG,
    });
    page.drawRectangle({
      x: margin,
      y: margin,
      width: pageWidth - margin * 2,
      height: pageHeight - margin * 2,
      color: CARD_WHITE,
      borderColor: BORDER_SOFT,
      borderWidth: 1,
    });
    y = pageHeight - margin - 28;
  };

  paintPageFrame();

  const candidate = payload.candidateName ?? "Candidate";
  const dateStr = payload.generatedAt ?? new Date().toLocaleDateString("en-IN");

  page.drawText(payload.testTitle, {
    x: margin + 22,
    y,
    size: 20,
    font: boldFont,
    color: INK_PRIMARY,
  });
  y -= 18;

  page.drawText(`${candidate} · ${dateStr}`, {
    x: margin + 22,
    y,
    size: 10,
    font: regularFont,
    color: INK_SECONDARY,
  });
  y -= 20;

  page.drawRectangle({
    x: margin + 22,
    y: y - 34,
    width: pageWidth - (margin + 22) * 2,
    height: 42,
    color: CREAM_BG,
    borderColor: BORDER_SOFT,
    borderWidth: 1,
  });
  page.drawText(`${payload.highlightLabel}: ${payload.highlightValue}`, {
    x: margin + 34,
    y: y - 18,
    size: 12,
    font: boldFont,
    color: ACCENT_BLUE,
  });
  y -= 56;

  if (payload.chartPngDataUrl) {
    const base64 = payload.chartPngDataUrl.split(",")[1];
    if (base64) {
      const pngBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const embeddedImg = await pdfDoc.embedPng(pngBytes);
      const maxW = pageWidth - (margin + 22) * 2;
      const scale = Math.min(maxW / embeddedImg.width, 180 / embeddedImg.height);
      const drawW = embeddedImg.width * scale;
      const drawH = embeddedImg.height * scale;

      if (y - drawH < margin + 24) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        paintPageFrame();
      }

      page.drawImage(embeddedImg, {
        x: margin + 22,
        y: y - drawH,
        width: drawW,
        height: drawH,
      });
      y -= drawH + 18;
    }
  }

  for (let i = 0; i < payload.items.length; i++) {
    const item = payload.items[i];
    if (y < margin + 56) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      paintPageFrame();
    }

    page.drawRectangle({
      x: margin + 22,
      y: y - 28,
      width: pageWidth - (margin + 22) * 2,
      height: 34,
      color: CARD_WHITE,
      borderColor: BORDER_SOFT,
      borderWidth: 1,
    });

    page.drawText(`#${i + 1} ${item.label}`, {
      x: margin + 32,
      y: y - 14,
      size: 11,
      font: boldFont,
      color: INK_PRIMARY,
    });

    page.drawText(`${item.scoreText} (${item.percentage}%)`, {
      x: pageWidth - margin - 135,
      y: y - 14,
      size: 10.5,
      font: boldFont,
      color: item.badge ? ACCENT_EMERALD : ACCENT_BLUE,
    });

    y -= 42;
  }

  return pdfDoc.save();
}

export async function triggerReportPdfDownload(
  payload: ReportPayload,
  fileName?: string
): Promise<void> {
  const bytes = await buildReportPdfBytes(payload);
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    fileName ?? `${payload.testTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}
