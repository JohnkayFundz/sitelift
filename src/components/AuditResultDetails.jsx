import React from "react";
import { CORE_WEB_VITAL_LAB_KEYS } from "../utils/auditReport.js";

export default function AuditResultDetails({ result }) {
  const scores = Array.isArray(result?.scores) ? result.scores : [];
  const metrics = Array.isArray(result?.metrics) ? result.metrics : [];
  const opportunities = Array.isArray(result?.opportunities) ? result.opportunities : [];
  const webVitals = metrics.filter((metric) => CORE_WEB_VITAL_LAB_KEYS.has(metric.key));
  const labMetrics = metrics.filter((metric) => !CORE_WEB_VITAL_LAB_KEYS.has(metric.key));

  return (
    <>
      <div className="score-grid">
        {scores.length ? scores.map((score) => (
          <article className="score-card" key={score.key}>
            <div className={`score-ring score-${score.rating}`}><strong>{score.value ?? "—"}</strong></div>
            <h4>{score.label}</h4>
            <span className={`score-rating rating-${score.rating}`}>{score.ratingLabel}</span>
          </article>
        )) : (
          <p className="audit-empty-state" role="status">No Lighthouse category scores were returned for this run.</p>
        )}
      </div>
      <div className="audit-details-grid">
        <article className="audit-detail-card">
          <h4>Core Web Vitals-related lab metrics</h4>
          <p className="metric-explainer">LCP and CLS are measured in this Lighthouse lab run. They are not real-user field data; INP is not measured by this report.</p>
          {webVitals.length ? (
            <dl className="metrics-list">
              {webVitals.map((metric) => (
                <div key={metric.key}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>
              ))}
            </dl>
          ) : <p className="audit-empty-state">No Core Web Vitals-related lab metrics were returned for this run.</p>}
          <h4 className="lab-metrics-heading">Other Lighthouse lab metrics</h4>
          {labMetrics.length ? (
            <dl className="metrics-list">
              {labMetrics.map((metric) => (
                <div key={metric.key}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>
              ))}
            </dl>
          ) : <p className="audit-empty-state">No additional Lighthouse lab or loading metrics were returned for this run.</p>}
        </article>
        <article className="audit-detail-card">
          <h4>Recommended improvements</h4>
          {opportunities.length ? (
            <ul className="opportunity-list">
              {opportunities.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}</strong>
                  {item.displayValue && <span>{item.displayValue}</span>}
                  <p>{item.description}</p>
                </li>
              ))}
            </ul>
          ) : <p className="audit-empty-state">No Lighthouse opportunities were returned for this run. Review the category scores and rerun if needed.</p>}
        </article>
      </div>
    </>
  );
}
