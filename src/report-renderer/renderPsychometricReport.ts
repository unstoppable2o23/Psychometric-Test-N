import "./report-theme.css";
import { ReportPayload, triggerReportPdfDownload } from "./reportPdfHelper";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderPsychometricReport(
  container: HTMLElement,
  payload: ReportPayload
): void {
  const candidate = payload.candidateName ?? "Candidate";
  const generatedAt = payload.generatedAt ?? new Date().toLocaleDateString("en-IN");
  const topLabel = payload.items[0]?.label ?? "—";

  const rowsHtml = payload.items
    .map((item, idx) => {
      const detailsHtml =
        item.details && item.details.length > 0
          ? `<div style="font-size: 12px; color: var(--ink-secondary); margin-top: 4px;">${escapeHtml(
              item.details.join(" · ")
            )}</div>`
          : "";
      const badgeHtml = item.badge
        ? `<span class="report-badge">${escapeHtml(item.badge)}</span>`
        : "";

      return `
        <div class="report-row">
          <div>
            <div style="font-weight: 600; font-size: 15px;">#${idx + 1} ${escapeHtml(item.label)}</div>
            ${detailsHtml}
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-weight: 600; font-size: 14px; color: var(--accent-blue);">
              ${escapeHtml(item.scoreText)} (${item.percentage}%)
            </span>
            ${badgeHtml}
          </div>
        </div>
      `;
    })
    .join("");

  const chartHtml = payload.chartPngDataUrl
    ? `
      <div class="chart-panel" style="margin-bottom: 24px;">
        <img
          src="${payload.chartPngDataUrl}"
          alt="Score distribution chart"
          class="chart-static-img"
          style="width: 100%; border-radius: 12px; border: 1px solid var(--border-soft);"
        />
      </div>
    `
    : "";

  container.innerHTML = `
    <div class="report-screen" id="report-screen">
      <div class="report-toolbar" id="report-toolbar">
        <span style="font-size: 13px; color: var(--ink-secondary);">
          Prepared for <strong>${escapeHtml(candidate)}</strong> · ${escapeHtml(generatedAt)}
        </span>
        <button type="button" class="report-btn report-btn--primary" id="download-pdf-btn">
          Download PDF Report
        </button>
      </div>

      <article class="report-card" id="report-card">
        <div class="report-page" id="report-page-1">
          <h1 class="report-title">${escapeHtml(payload.testTitle)}</h1>
          <p class="report-subtitle">${escapeHtml(payload.summaryText)}</p>

          <div class="report-grid">
            <div class="metric-box">
              <div class="metric-label">${escapeHtml(payload.highlightLabel)}</div>
              <div class="metric-value">${escapeHtml(payload.highlightValue)}</div>
            </div>
            <div class="metric-box">
              <div class="metric-label">Top Match</div>
              <div class="metric-value" style="color: var(--accent-emerald);">${escapeHtml(topLabel)}</div>
            </div>
          </div>

          ${chartHtml}

          <div class="report-content">
            ${rowsHtml}
          </div>
        </div>
      </article>
    </div>
  `;

  const btn = container.querySelector<HTMLButtonElement>("#download-pdf-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      void triggerReportPdfDownload(payload);
    });
  }
}
