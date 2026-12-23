# SiteLift — Practical Website Audits for Small Businesses

**SiteLift helps small businesses understand what may be holding their websites back.** It combines real Google Lighthouse audits with a practical review checklist, so owners can identify performance, accessibility, SEO, mobile-usability and enquiry-flow opportunities.

**Live website:** https://sitelift.vercel.app  
**Built by:** John Kalumba — JohnKay Fundz  
**Contact:** johnkayfundz@gmail.com | [Discuss a website project on WhatsApp](https://wa.me/2348188880165)

## What SiteLift does

- Runs real Google PageSpeed Insights / Lighthouse audits for **mobile and desktop**.
- Reports Performance, Accessibility, Best Practices and SEO category scores.
- Displays key lab metrics and Lighthouse-recommended opportunities.
- Provides a 50-point self-review checklist covering trust, mobile experience, performance, SEO, contact and security.
- Helps business owners turn technical findings into a prioritized conversation about practical improvements.

## Try it

1. Visit https://sitelift.vercel.app.
2. Enter a publicly accessible website URL.
3. Select Mobile or Desktop and run the free audit.
4. Review the scores, lab metrics and recommended opportunities.
5. Use the report summary or print/save option to keep a copy.

Audits may take up to a minute. Results can vary between runs.

## Demonstration case study

A self-audit of the live SiteLift website was run on **23 December 2026** using both device strategies.

| Lighthouse category | Mobile | Desktop |
| --- | ---: | ---: |
| Performance | 100 | 100 |
| Accessibility | 93 | 96 |
| Best Practices | 100 | 100 |
| SEO | 100 | 100 |

Selected lab metrics:

| Metric | Mobile | Desktop |
| --- | ---: | ---: |
| Largest Contentful Paint (LCP) | 0.9 s | 0.2 s |
| Cumulative Layout Shift (CLS) | 0 | 0 |
| First Contentful Paint (FCP) | 0.9 s | 0.2 s |
| Speed Index | 0.9 s | 0.3 s |
| Total Blocking Time (TBT) | 0 ms | 0 ms |

The runs flagged opportunities involving colour contrast and accessible names. The mobile run also flagged touch-target size/spacing. Both runs reported an estimated 45 KiB of potential unused-JavaScript savings. Render-blocking requests were also flagged.

**Read the full case study:** [SiteLift mobile and desktop self-audit](docs/case-studies/sitelift-self-audit-2026-12-23.md).

This is a self-audit of SiteLift itself, not a client engagement. No remediation or before-and-after improvement is claimed.

## Services

JohnKay Fundz offers website design and development, mobile-responsiveness improvements, website performance and technical SEO tune-ups, online stores and custom React applications.

For a project enquiry, share your website URL, business type and the main issue you want to address. Scope, timeline and price are discussed and agreed before paid work begins.

- **Live service overview:** https://sitelift.vercel.app
- **Email:** johnkayfundz@gmail.com
- **WhatsApp:** https://wa.me/2348188880165

## Technology

- React and Vite
- Google PageSpeed Insights / Lighthouse
- Vercel serverless API route

## Local development

Requirements: Node.js 20.19+ or 22.12+ (Vite 8 requirement).

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
```

## Environment and API

Set `PAGESPEED_API_KEY` in the Vercel project environment. Create a dedicated Google Cloud API key restricted to the PageSpeed Insights API. Never place the key in frontend code, commit it, or paste it into issues or chat.

The production API route is `POST /api/pagespeed` with JSON:

```json
{ "url": "https://example.com/", "strategy": "mobile" }
```

The endpoint accepts public HTTP(S) domain URLs and returns Lighthouse results from Google.

## Deployment and operational notes

Vercel deploys the connected repository. Pull requests should pass the GitHub Actions quality workflow and be checked on their Vercel preview before merging to `main`.

- Response throttling in the API route is process-local and best-effort on serverless instances; it is not a substitute for a distributed rate limiter or a billing quota.
- Monitor PageSpeed API quotas and Google Cloud billing/usage limits.
- Re-run audits when decisions depend on scores because Lighthouse results can vary between runs.

## Measurement limitations

Lighthouse scores and metrics are **lab measurements**, not guarantees of search rankings, traffic, enquiries, conversions, sales or real-user experience. LCP and CLS shown by this report are lab metrics; INP is not measured by this report. Field data may be unavailable for low-traffic websites. The 50-point checklist is a self-review guide, not a technical certification.
