# SiteLift: Mobile and Desktop Self-Audit

**Audit date:** 23 December 2026  
**Website tested:** https://sitelift.vercel.app  
**Tool:** SiteLift using Google PageSpeed Insights / Lighthouse  
**Test strategies:** Mobile and Desktop  
**Case-study type:** Product self-audit demonstration

> This is an audit of the SiteLift website itself. It is not a client project, customer testimonial, independent certification or claim of completed remediation.

## Lighthouse category scores

| Category | Mobile | Desktop |
| --- | ---: | ---: |
| Performance | 100 | 100 |
| Accessibility | 93 | 96 |
| Best Practices | 100 | 100 |
| SEO | 100 | 100 |

## Selected lab metrics

| Metric | Mobile | Desktop |
| --- | ---: | ---: |
| Largest Contentful Paint (LCP) | 0.9 s | 0.2 s |
| Cumulative Layout Shift (CLS) | 0 | 0 |
| First Contentful Paint (FCP) | 0.9 s | 0.2 s |
| Speed Index | 0.9 s | 0.3 s |
| Total Blocking Time (TBT) | 0 ms | 0 ms |
| Time to Interactive | 0.9 s | 0.2 s |

## Opportunities reported by the runs

1. **Colour contrast:** Both runs flagged background and foreground colour combinations with insufficient contrast.
2. **Accessible names:** Both runs flagged elements whose accessible names did not match their visible text labels.
3. **Touch targets:** The mobile run flagged targets with insufficient size or spacing.
4. **Unused JavaScript:** Both runs estimated 45 KiB of potential savings. This is an estimate, not a guaranteed reduction in load time.
5. **Render-blocking requests:** Both runs flagged render-blocking resources. The mobile run estimated 150 ms of potential savings; the copied desktop result did not provide a savings estimate.

## Suggested improvement order

1. Inspect the affected colour combinations and correct contrast where needed.
2. Review the semantics and accessible names of the affected controls.
3. Improve touch-target size and spacing on mobile.
4. Inspect the JavaScript bundle and defer or split code only where it is beneficial.
5. Review render-blocking resources and re-test both device strategies.

These are recommendations based on the reported audit opportunities. The affected elements should be inspected before implementation. No fixes are represented as completed in this case study.

## What this demonstrates

The live SiteLift tool can run mobile and desktop Lighthouse audits, present category scores and lab metrics, and surface practical opportunities for further review. The results also show that a high Performance score does not mean accessibility or mobile usability should be ignored.

## Measurement notes

- Lighthouse lab results can vary between runs and testing conditions.
- LCP and CLS here are lab metrics, not real-user field data.
- INP was not measured by this report.
- A Lighthouse score does not guarantee rankings, traffic, enquiries, conversions, sales or user satisfaction.
- This case study records the results supplied by the two runs on 23 December 2026; it does not claim an improvement over a previous baseline.

**Try SiteLift:** https://sitelift.vercel.app  
**Project enquiries:** johnkayfundz@gmail.com  
**WhatsApp:** https://wa.me/2348188880165
