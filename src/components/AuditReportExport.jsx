import { useState } from "react";
import { buildAuditSummary, splitAuditMetrics } from "../utils/auditReport";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export default function AuditReportExport({ result }) {
  const [message, setMessage] = useState("");
  if (!result) return null;

  const summary = buildAuditSummary(result);
  const { webVitals, labMetrics } = splitAuditMetrics(result.metrics || []);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setMessage("Audit summary copied.");
    } catch {
      setMessage("Clipboard access is unavailable in this browser.");
    }
  }

  async function shareSummary() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "SiteLift website audit", text: summary });
      } else {
        await copySummary();
        return;
      }
      setMessage("Share sheet opened.");
    } catch (error) {
      if (error?.name !== "AbortError") setMessage("Sharing is unavailable. Try copying the summary.");
    }
  }

  function printReport() {
    const reportWindow = window.open("", "_blank", "width=900,height=700");
    if (!reportWindow) {
      setMessage("Allow pop-ups to print or save the report as PDF.");
      return;
    }

    const scores = Array.isArray(result.scores) ? result.scores : [];
    const opportunities = Array.isArray(result.opportunities) ? result.opportunities : [];
    const scoreRows = scores.map((score) =>
      `<tr><td>${escapeHtml(score.label)}</td><td>${escapeHtml(score.value ?? "—")}/100</td><td>${escapeHtml(score.ratingLabel || "")}</td></tr>`
    ).join("");
    const webVitalRows = webVitals.map((metric) =>
      `<tr><td>${escapeHtml(metric.label)}</td><td>${escapeHtml(metric.value)}</td></tr>`
    ).join("");
    const labMetricRows = labMetrics.map((metric) =>
      `<tr><td>${escapeHtml(metric.label)}</td><td>${escapeHtml(metric.value)}</td></tr>`
    ).join("");
    const opportunityRows = opportunities.map((item) =>
      `<li><strong>${escapeHtml(item.title)}</strong><br>${escapeHtml(item.displayValue || "")}<p>${escapeHtml(item.description || "")}</p></li>`
    ).join("");

    reportWindow.opener = null;
    reportWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>SiteLift Audit Report</title>
      <style>body{font:15px/1.6 Arial,sans-serif;color:#17233b;margin:40px auto;max-width:850px;padding:0 24px}
      header{border-bottom:3px solid #2459e0;padding-bottom:18px;margin-bottom:26px}h1{margin:0;color:#172b50}
      .muted{color:#65738b;font-size:13px}table{width:100%;border-collapse:collapse;margin:12px 0 28px}
      th,td{text-align:left;padding:10px;border-bottom:1px solid #e5eaf2}th{background:#f3f6fc}
      li{margin:0 0 16px}.notice{background:#f3f6fc;padding:14px;border-radius:8px;font-size:12px}
      @media print{body{margin:15mm auto}}</style></head><body>
      <header><h1>SiteLift</h1><strong>Website Audit Report</strong><p class="muted">by JohnKay Fundz</p>
      <p><strong>Website:</strong> ${escapeHtml(result.finalUrl || result.url)}<br>
      <strong>Device:</strong> ${escapeHtml(result.strategy)}<br>
      <strong>Tested:</strong> ${escapeHtml(result.fetchedAt ? new Date(result.fetchedAt).toLocaleString() : "Not available")}</p></header>
      <h2>Lighthouse category scores</h2><table><thead><tr><th>Category</th><th>Score</th><th>Rating</th></tr></thead><tbody>${scoreRows}</tbody></table>
      <h2>Core Web Vitals-related lab diagnostics</h2><p class="muted">LCP and CLS are measured in this Lighthouse lab run. They are not real-user field data. INP is not measured by this report.</p>
      <table><thead><tr><th>Metric</th><th>Result</th></tr></thead><tbody>${webVitalRows || "<tr><td colspan='2'>No Core Web Vitals-related metrics returned.</td></tr>"}</tbody></table>
      <h2>Other lab and loading metrics</h2>
      <table><thead><tr><th>Metric</th><th>Result</th></tr></thead><tbody>${labMetricRows || "<tr><td colspan='2'>No additional lab metrics returned.</td></tr>"}</tbody></table>
      <h2>Recommended improvements</h2><ol>${opportunityRows || "<li>No opportunities were returned for this run.</li>"}</ol>
      <p class="notice">This report reflects an automated Lighthouse lab test. Results can vary between runs and do not guarantee search rankings, traffic, sales, or real-world user experience. Google may return no field data for low-traffic websites.</p>
      <script>window.onload=()=>window.print()</script></body></html>`);
    reportWindow.document.close();
    setMessage("Print dialog opened. Choose “Save as PDF” to download.");
  }

  return (
    <section className="report-export-card" aria-label="Export audit report">
      <div>
        <strong>Keep a copy of this audit</strong>
        <p>Share the summary or print a branded report you can save as PDF.</p>
      </div>
      <div className="report-export-actions">
        <button type="button" className="button button-secondary" onClick={printReport}>Print / Save PDF</button>
        <button type="button" className="button button-secondary" onClick={copySummary}>Copy summary</button>
        <button type="button" className="button button-primary" onClick={shareSummary}>Share report ↗</button>
      </div>
      {message && <p className="report-status" role="status">{message}</p>}
    </section>
  );
}
