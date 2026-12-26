# SiteLift → BizBoard inbound enquiry setup

This implementation is intentionally inert until the matching secrets and reviewed database migration are configured.

## Flow

1. A visitor explicitly requests contact through the SiteLift enquiry form and checks the contact-consent box.
2. Cloudflare Turnstile verifies the browser challenge.
3. The SiteLift server applies an Upstash Redis rate limit and validates all submitted fields.
4. The server calls the private Supabase RPC. A UUID submission ID and payload hash make retries idempotent.
5. BizBoard receives one `crm_leads` row with source `SiteLift` and status `New Lead`. No outreach, opportunity, proposal, score, or follow-up is created automatically.

## Required Vercel variables

Configure these as **server-only** variables on SiteLift Preview first:

- `CRM_SUPABASE_URL`: BizBoard Supabase project URL.
- `CRM_SUPABASE_SERVICE_ROLE_KEY`: service-role key; never expose it to the browser.
- `CRM_OWNER_ID`: the verified JohnKay Fundz owner UUID from BizBoard.
- `TURNSTILE_SECRET_KEY`: Cloudflare Turnstile secret key.
- `UPSTASH_REDIS_REST_URL`: Upstash Redis REST URL.
- `UPSTASH_REDIS_REST_TOKEN`: Upstash Redis REST token.

Set `VITE_TURNSTILE_SITE_KEY` as a public build variable for Preview. It is a public site key, not a secret.

Do not reuse the SiteLift PageSpeed API key as an integration credential. Do not place any service-role or Turnstile secret in a `VITE_*` variable.

## Database migration

Review and apply `supabase/migrations/202612260001_sitelift_inbound_leads.sql` to the BizBoard Supabase project before enabling the endpoint. It creates a private idempotency table and a narrowly granted service-role RPC. It does not modify existing leads or activity rows.

## Release gates

- Apply the migration only after independent SQL review and a backup/rollback plan.
- Configure Preview with a dedicated test owner or an explicitly approved test path; do not use real prospect data for test submissions.
- Verify Turnstile success/failure, rate limiting, invalid consent, invalid email/URL, oversized fields, honeypot, duplicate submission ID, changed-payload replay, CRM outage, and no automatic outreach.
- Confirm a single test lead appears in BizBoard, then remove it using the approved test-data cleanup procedure.
- Only after Preview sign-off, configure Production secrets and site key, run the same smoke tests, and release through the normal production approval process.

## Operational notes

- The API never logs submitted personal information.
- The form does not submit free PageSpeed audits to BizBoard; it only submits a separate, explicit request for contact.
- If integration variables or the database RPC are unavailable, the API fails closed and the page retains its email contact option.
