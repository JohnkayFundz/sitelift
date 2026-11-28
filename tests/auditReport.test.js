import test from "node:test";
import assert from "node:assert/strict";
import { buildAuditSummary, splitAuditMetrics } from "../src/utils/auditReport.js";

test("separates LCP and CLS from Lighthouse lab-only metrics", () => {
  const result = splitAuditMetrics([
    { key: "largest-contentful-paint", value: "2.1 s" },
    { key: "cumulative-layout-shift", value: "0.02" },
    { key: "total-blocking-time", value: "120 ms" },
    { key: "first-contentful-paint", value: "1.2 s" }
  ]);
  assert.deepEqual(result.webVitals.map((metric) => metric.key), [
    "largest-contentful-paint", "cumulative-layout-shift"
  ]);
  assert.deepEqual(result.labMetrics.map((metric) => metric.key), [
    "total-blocking-time", "first-contentful-paint"
  ]);
});

test("builds a shareable summary without claiming rankings or field data", () => {
  const summary = buildAuditSummary({
    url: "https://example.com/",
    strategy: "mobile",
    fetchedAt: "2026-11-28T10:00:00.000Z",
    scores: [{ label: "Performance", value: 82 }],
    metrics: [{ label: "Total Blocking Time", value: "120 ms" }]
  });
  assert.match(summary, /https:\/\/example\.com\//);
  assert.match(summary, /Performance: 82\/100/);
  assert.match(summary, /not field measurements/);
});
