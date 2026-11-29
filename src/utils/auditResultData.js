import { CORE_WEB_VITAL_LAB_KEYS } from "./auditReport.js";

export function normalizeAuditResultData(result) {
  const scores = Array.isArray(result?.scores) ? result.scores : [];
  const metrics = Array.isArray(result?.metrics) ? result.metrics : [];
  const opportunities = Array.isArray(result?.opportunities) ? result.opportunities : [];

  return {
    scores,
    metrics,
    opportunities,
    webVitals: metrics.filter((metric) => CORE_WEB_VITAL_LAB_KEYS.has(metric.key)),
    labMetrics: metrics.filter((metric) => !CORE_WEB_VITAL_LAB_KEYS.has(metric.key))
  };
}
