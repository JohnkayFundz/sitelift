import test from "node:test";
import assert from "node:assert/strict";
import { buildAuditSummary, splitAuditMetrics } from "../src/utils/auditReport.js";
import { normalizeAuditResultData } from "../src/utils/auditResultData.js";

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

test("normalizes empty audit result arrays", () => {
  assert.deepEqual(normalizeAuditResultData({
    scores: [], metrics: [], opportunities: []
  }), {
    scores: [], metrics: [], opportunities: [], webVitals: [], labMetrics: []
  });
});

test("normalizes missing, undefined, and null audit arrays without throwing", () => {
  for (const result of [
    {},
    { scores: undefined, metrics: undefined, opportunities: undefined },
    { scores: null, metrics: null, opportunities: null }
  ]) {
    const normalized = normalizeAuditResultData(result);
    assert.deepEqual(normalized, {
      scores: [], metrics: [], opportunities: [], webVitals: [], labMetrics: []
    });
  }
});

test("normalizes non-array audit fields and preserves valid arrays", () => {
  const score = { key: "performance", label: "Performance", value: 90 };
  const metric = { key: "largest-contentful-paint", label: "LCP", value: "2 s" };
  const opportunity = { id: "image", title: "Optimize images" };
  const normalized = normalizeAuditResultData({
    scores: [score],
    metrics: [metric],
    opportunities: [opportunity]
  });
  assert.deepEqual(normalized, {
    scores: [score],
    metrics: [metric],
    opportunities: [opportunity],
    webVitals: [metric],
    labMetrics: []
  });
  assert.deepEqual(normalizeAuditResultData({
    scores: "not-an-array", metrics: null, opportunities: {}
  }), {
    scores: [], metrics: [], opportunities: [], webVitals: [], labMetrics: []
  });
});

test("splitAuditMetrics safely handles empty, missing, null, and non-array inputs", () => {
  for (const metrics of [[], undefined, null, "invalid", {}]) {
    assert.deepEqual(splitAuditMetrics(metrics), { webVitals: [], labMetrics: [] });
  }
});

test("buildAuditSummary safely handles missing and null score and metric arrays", () => {
  for (const result of [{}, { scores: undefined, metrics: undefined }, { scores: null, metrics: null }]) {
    const summary = buildAuditSummary(result);
    assert.match(summary, /Lighthouse category scores:/);
    assert.match(summary, /Lab metrics:/);
    assert.match(summary, /not field measurements/);
  }
});
