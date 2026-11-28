import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildAuditSummary, splitAuditMetrics } from "../src/utils/auditReport.js";
import AuditResultDetails from "../src/components/AuditResultDetails.jsx";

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

test("renders explicit empty states for empty audit result arrays", () => {
  const html = renderToStaticMarkup(createElement(AuditResultDetails, {
    result: { scores: [], metrics: [], opportunities: [] }
  }));
  assert.match(html, /No Lighthouse category scores were returned/);
  assert.match(html, /No Core Web Vitals-related lab metrics were returned/);
  assert.match(html, /No additional Lighthouse lab or loading metrics were returned/);
  assert.match(html, /No Lighthouse opportunities were returned/);
});

test("normalizes missing and null audit arrays without throwing", () => {
  for (const result of [{}, { scores: undefined, metrics: undefined, opportunities: undefined }, { scores: null, metrics: null, opportunities: null }]) {
    const html = renderToStaticMarkup(createElement(AuditResultDetails, { result }));
    assert.match(html, /No Lighthouse category scores were returned/);
    assert.match(html, /No Core Web Vitals-related lab metrics were returned/);
    assert.match(html, /No additional Lighthouse lab or loading metrics were returned/);
    assert.match(html, /No Lighthouse opportunities were returned/);
  }
});

test("normalizes non-array audit fields and renders available data", () => {
  const html = renderToStaticMarkup(createElement(AuditResultDetails, {
    result: {
      scores: "not-an-array",
      metrics: null,
      opportunities: {},
    }
  }));
  assert.match(html, /No Lighthouse category scores were returned/);
  assert.match(html, /No Core Web Vitals-related lab metrics were returned/);
  assert.match(html, /No Lighthouse opportunities were returned/);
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
