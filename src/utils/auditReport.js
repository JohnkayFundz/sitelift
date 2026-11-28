export const CORE_WEB_VITAL_LAB_KEYS = new Set([
  "largest-contentful-paint",
  "cumulative-layout-shift"
]);

export function splitAuditMetrics(metrics = []) {
  return {
    webVitals: metrics.filter((metric) => CORE_WEB_VITAL_LAB_KEYS.has(metric.key)),
    labMetrics: metrics.filter((metric) => !CORE_WEB_VITAL_LAB_KEYS.has(metric.key))
  };
}

export function buildAuditSummary(result) {
  if (!result) return "";
  const lines = [
    "SiteLift website audit",
    `Website: ${result.finalUrl || result.url || "Not available"}`,
    `Device: ${result.strategy || "Not available"}`,
    `Tested: ${result.fetchedAt ? new Date(result.fetchedAt).toLocaleString() : "Not available"}`,
    "",
    "Lighthouse category scores:",
    ...(result.scores || []).map((score) => `- ${score.label}: ${score.value ?? "Not available"}/100`),
    "",
    "Lab metrics:",
    ...(result.metrics || []).map((metric) => `- ${metric.label}: ${metric.value}`),
    "",
    "These are Lighthouse lab results, not field measurements or a guarantee of rankings, traffic, or sales."
  ];
  return lines.join("\n");
}
