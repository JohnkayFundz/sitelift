# SiteLift → BizBoard inbound enquiry setup

The BizBoard production-side RPC migration and isolated SiteLift staging sink have been applied and verified. The public enquiry endpoint is enabled only on the Vercel Preview branch and is configured to write only to SiteLift Staging.

## Flow

1. A visitor explicitly requests contact through the SiteLift enquiry form and checks the contact-consent box.
2. Cloudflare Turnstile verifies the browser challenge.
3. The SiteLift server validates the request size, origin, form fields, trusted Vercel client IP, and private Supabase rate limit.
4. The server calls a private Supabase RPC. A UUID submission ID and keyed payload hash make retries idempotent.
5. Preview submissions go only to the isolated `staging_crm_leads` table in SiteLift Staging. Production submissions, after a separately approved release, go to BizBoard `crm_leads` with source `SiteLift` and status `New Lead`.
6. No outreach, opportunity, proposal, score, or follow-up is created automatically.

## Preview environment

The following five variables are configured in Vercel for **Preview only**:

- `CRM_SUPABASE_URL` — isolated SiteLift Staging project URL.
- `CRM_OWNER_ID` — synthetic staging owner UUID, not a production user.
- `CRM_SUPABASE_SERVICE_ROLE_KEY` — SiteLift Staging service-role key; server-only, sensitive.
- `TURNSTILE_SECRET_KEY` — Cloudflare Turnstile secret; server-only, sensitive.
- `VITE_TURNSTILE_SITE_KEY` — Cloudflare Turnstile site key; public build variable.

Do not copy secret values into chat or source control. Do not reuse the SiteLift PageSpeed API key as an integration credential. Do not place any service-role or Turnstile secret in a `VITE_*` variable.

The existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` variables support SiteLift's existing staging functionality and were not overwritten. Production environment variables remain unchanged.

## Database migrations

### BizBoard

Applied to the BizBoard Supabase project as migration `sitelift_inbound_leads` on 26 December 2026. It creates two RLS-enabled tables and two `SECURITY INVOKER` RPCs. Only `service_role` has table access and RPC execution; `anon` and `authenticated` have no access. Verification confirmed the existing 39 leads, 53 activity rows, and 4 opportunities were unchanged.

The production SQL migration already uses PostgreSQL's proper escaped newline expression for lead notes.

### SiteLift Staging

Applied as migration `sitelift_staging_inbound_leads` on 28 December 2026. It creates:

- `staging_crm_leads` — a synthetic, isolated lead sink with no production CRM records.
- `crm_inbound_rate_limits` and `crm_inbound_submissions` — private support tables.
- `consume_sitelift_rate_limit` and `submit_sitelift_lead` — `SECURITY INVOKER` RPCs.

All three tables have RLS enabled. Table access and RPC execution are granted only to `service_role`; `anon` and `authenticated` cannot execute the RPCs. The staging submit RPC writes only to `staging_crm_leads`, never to BizBoard.

A follow-up migration, `fix_staging_intake_notes_newline`, corrected the notes separator so service interest and message are stored on separate lines. It changes only the staging RPC.

## Security remediation

- The API enforces the 8 KiB limit against both a declared Content-Length and the actual parsed body representation.
- Rate limiting uses only the Vercel platform-provided `x-vercel-forwarded-for` address, validates it as an IP address, and rejects requests without a trustworthy address. It never falls back to client-supplied `x-forwarded-for`.
- The staging notes RPC now uses a real newline separator.
- Automated API tests cover request method/origin, trusted IP handling, body size, JSON parsing, consent, website URL validation, missing secrets, honeypot behavior, rate-limit rejection, Turnstile rejection, successful CRM handoff, and CRM outage behavior.

## Release gates

- Preview points to SiteLift Staging only. Do not change it to BizBoard production during testing.
- Re-run the GitHub unit tests, lint, and production build after every remediation commit.
- Verify Turnstile success/failure, rate limiting, invalid consent, invalid email/URL, oversized bodies, honeypot, duplicate submission ID, changed-payload replay, database outage, and no automatic outreach.
- Use synthetic test data only. Confirm a test lead appears in `staging_crm_leads`, then remove only the identified test lead and its idempotency row.
- Only after Preview sign-off, obtain separate approval before configuring Production secrets/site key, changing the database target to BizBoard, testing production, merging, or promoting a deployment.

## Operational notes

- The API never logs submitted personal information.
- The form does not submit free PageSpeed audits to BizBoard; it only submits a separate, explicit request for contact.
- If integration variables or the database RPC are unavailable, the API fails closed and the page retains its email contact option.
- `api/pagespeed.js`, the PageSpeed API key, and all existing SiteLift audit/payment tables remain untouched by this integration.
