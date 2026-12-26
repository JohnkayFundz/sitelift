# SiteLift → BizBoard inbound enquiry setup

The BizBoard database migration has been applied and verified. The live enquiry flow remains disabled until the matching Preview secrets and Cloudflare Turnstile site key are configured.

## Flow

1. A visitor explicitly requests contact through the SiteLift enquiry form and checks the contact-consent box.
2. Cloudflare Turnstile verifies the browser challenge.
3. The SiteLift server applies a private Supabase rate limit using a short-lived keyed SHA-256 IP hash and validates all submitted fields.
4. The server calls the private Supabase RPC. A UUID submission ID and keyed payload hash make retries idempotent.
5. BizBoard receives one `crm_leads` row with source `SiteLift` and status `New Lead`. No outreach, opportunity, proposal, score, or follow-up is created automatically.

## Required Vercel variables

Configure these as **server-only** variables on SiteLift Preview first:

- `CRM_SUPABASE_URL`: BizBoard Supabase project URL.
- `CRM_SUPABASE_SERVICE_ROLE_KEY`: service-role key; never expose it to the browser.
- `CRM_OWNER_ID`: the verified JohnKay Fundz owner UUID from BizBoard.
- `TURNSTILE_SECRET_KEY`: Cloudflare Turnstile secret key.
Set `VITE_TURNSTILE_SITE_KEY` as a public build variable for Preview. It is a public site key, not a secret.

Do not reuse the SiteLift PageSpeed API key as an integration credential. Do not place any service-role or Turnstile secret in a `VITE_*` variable.

## Database migration

Applied to the BizBoard Supabase project as migration `sitelift_inbound_leads` on 26 December 2026. It creates two RLS-enabled tables and two `SECURITY INVOKER` RPCs. Only `service_role` has table access and RPC execution; `anon` and `authenticated` have no access. Verification confirmed the existing 39 leads, 53 activity rows, and 4 opportunities were unchanged.

## Release gates

- Migration is already applied and verified; do not reapply it.
- Configure Preview with a dedicated test owner or an explicitly approved test path; do not use real prospect data for test submissions.
- Verify Turnstile success/failure, rate limiting, invalid consent, invalid email/URL, oversized fields, honeypot, duplicate submission ID, changed-payload replay, CRM outage, and no automatic outreach.
- Confirm a single test lead appears in BizBoard, then remove it using the approved test-data cleanup procedure.
- Only after Preview sign-off, configure Production secrets and site key, run the same smoke tests, and release through the normal production approval process.

## Operational notes

- The API never logs submitted personal information.
- The form does not submit free PageSpeed audits to BizBoard; it only submits a separate, explicit request for contact.
- If integration variables or the database RPC are unavailable, the API fails closed and the page retains its email contact option.
