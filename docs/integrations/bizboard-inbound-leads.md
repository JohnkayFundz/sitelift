# SiteLift → BizBoard inbound lead integration

Status: **design contract only**. This document records the verified integration gap and the recommended implementation boundary. It does not activate CRM sync, change production configuration, or write to the CRM.

## 1. Verified current state (26 December 2026)

- SiteLift is a React/Vite application with a Vercel serverless route at `POST /api/pagespeed`.
- `/api/pagespeed` runs Google PageSpeed Insights and returns the URL, strategy, timestamp, Lighthouse category scores, lab metrics, and selected opportunities. It does not write to Supabase or BizBoard.
- The SiteLift quote and follow-up calls-to-action currently open WhatsApp or email links. There is no dedicated public lead-submission form or inbound CRM API route in the inspected application source.
- The SiteLift Vercel project has preview-only variables named `CRM_SYNC_ENABLED`, `SUPABASE_PREVIEW_PROJECT_REF`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. The inspected production environment did not contain the CRM sync variables. No secret values were read.
- BizBoard's existing `crm_leads` table is the correct first destination for a prospective paying client. It requires `company`; it supports contact name, email, phone, website, source, status, and notes. Existing lead access policies require the authenticated owner.
- BizBoard's `crm_opportunities` table is a separate private workspace for jobs, partnerships, grants, financing and tracked opportunities. Do not create a second record there automatically for every SiteLift enquiry; use the existing sales-lead pipeline first.
- The live CRM currently contains 39 leads belonging to one owner. This integration must preserve those rows and their activity history.

## 2. Recommended user journey

1. A visitor runs a free SiteLift audit. This action alone must **not** create a CRM record.
2. The visitor explicitly selects a contact/quote action and completes a short enquiry form.
3. The form explains that the supplied details will be used to respond to the enquiry and captures affirmative contact consent.
4. SiteLift's server validates and protects the submission, then creates one lead in BizBoard.
5. The lead appears in the existing pipeline with source `SiteLift`, status `New Lead`, and outreach state left untouched/not sent.
6. John reviews and qualifies the lead in BizBoard. No automatic WhatsApp, email campaign, proposal, or payment request is sent.

## 3. Proposed API contract

### Public browser request

`POST /api/intake` with JSON fields:

- `company` (required, bounded text)
- `contactName` (optional, bounded text)
- `email` (required, validated email)
- `phone` (optional, bounded text)
- `website` (optional, validated public HTTP(S) URL)
- `serviceInterest` (allow-listed value such as `website_audit`, `website_improvement`, or `new_website`)
- `message` (optional, bounded text)
- `contactConsent` (must be `true`)
- `turnstileToken` (required anti-bot proof)
- `submissionId` (client-generated UUID used for idempotency)
- `websiteField` (honeypot; must remain empty)

Do not accept `owner_id`, `status`, `score`, `sequence_status`, `initial_outreach`, or any database-controlled fields from the browser.

### Server behaviour

- Validate method, content type, body size, all fields and the service-interest allow-list.
- Verify Cloudflare Turnstile server-side.
- Apply a distributed rate limit (Upstash Redis or equivalent); do not rely on a process-local in-memory counter for a public serverless endpoint.
- Enforce idempotency using a unique submission ID recorded server-side before/with lead creation. Retries must return the existing outcome, not create duplicate leads.
- Insert into `public.crm_leads` using server-only Supabase credentials and the verified single-owner workspace ID. Map `company`, `contact_name`, `email`, `phone`, `website`, `source='SiteLift'`, `status='New Lead'`, and a concise enquiry summary into `notes`.
- Leave scoring and follow-up sequence defaults intact. Never mark the lead as contacted or send outreach automatically.
- Return a minimal success response and a generic failure response. Do not return database errors, credentials, owner identifiers, or CRM row contents to the public browser.
- Add structured, privacy-minimised server logs. Do not log full message bodies, email addresses, phone numbers, or secret values.
- Set strict same-origin CORS, no-store response headers, and suitable security headers.

## 4. Required server-only configuration

Use separate names from the existing preview variables so the target is unambiguous:

- `CRM_SUPABASE_URL`
- `CRM_SUPABASE_SERVICE_ROLE_KEY`
- `CRM_OWNER_ID`
- `TURNSTILE_SECRET_KEY`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

The public site may receive only the Turnstile site key. Never prefix a secret with `VITE_`, expose a service-role key to the browser, commit secrets, or print decrypted environment values.

No production values for this integration have been configured or verified. Do not enable production sync until each variable is added and verified through Vercel's secure environment settings.

## 5. Idempotency storage

Before implementation, choose and review one server-side idempotency mechanism. Preferred option: a small private `crm_inbound_submissions` table with a unique `submission_id`, a lead reference, created timestamp and source. Revoke anonymous/authenticated table access and permit writes only through the server's service role. The migration must be tested separately and must not alter existing CRM tables or rows.

Do not implement idempotency by searching only for a matching email/website; two legitimate enquiries may share those values, and concurrent requests can race.

## 6. Acceptance and release gates

### Automated tests

- Valid consented enquiry creates exactly one lead with source `SiteLift`.
- Audit-only usage creates no lead.
- Missing consent, invalid email/URL, oversized fields, invalid service type, non-empty honeypot, missing/invalid Turnstile token and rate-limit excess are rejected.
- Repeated `submissionId` returns the original outcome and creates no duplicate.
- Browser payload cannot set owner, status, score, follow-up or outreach fields.
- No service-role or Turnstile secret is included in the client bundle or response.
- A CRM outage returns a safe error and does not falsely report success.
- No email/WhatsApp outreach is triggered.

### Preview validation

1. Use a dedicated non-production BizBoard/Supabase target and test owner.
2. Verify the created lead in the preview CRM.
3. Verify a second authenticated user cannot read the lead.
4. Verify anonymous clients cannot read the CRM or idempotency table.
5. Verify retry and rate-limit behaviour.
6. Run SiteLift tests, lint and production build.
7. Review Vercel preview logs and the generated client bundle.

### Production release

Production activation requires a separate explicit approval after preview acceptance, secure environment setup, database migration review, rollback plan and confirmation that the existing 39 CRM leads and their activity history remain unchanged.

## 7. Out of scope

- Do not change `POST /api/pagespeed` behaviour or its Google API key.
- Do not enable Paystack or collect payments through this intake endpoint.
- Do not create automatic mass outreach or follow-up messages.
- Do not merge SiteLift, BizBoard, Berry Store, Spendwise or Smart Finance databases.
- Do not change existing CRM policies, auth settings, lead records or production deployments as part of this integration.
