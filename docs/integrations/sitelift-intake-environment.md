# SiteLift → BizBoard inbound enquiry setup

The BizBoard production-side RPC migration and the isolated SiteLift staging sink have both been applied and verified. The public enquiry endpoint remains fail-closed until the remaining Preview secrets and Cloudflare Turnstile keys are configured.

## Flow

1. A visitor explicitly requests contact through the SiteLift enquiry form and checks the contact-consent box.
2. Cloudflare Turnstile verifies the browser challenge.
3. The SiteLift server applies a private Supabase rate limit using a short-lived keyed SHA-256 IP hash and validates all submitted fields.
4. The server calls a private Supabase RPC. A UUID submission ID and keyed payload hash make retries idempotent.
5. Preview submissions go only to the isolated `staging_crm_leads` table in SiteLift Staging. Production submissions, after a separately approved release, go to BizBoard `crm_leads` with source `SiteLift` and status `New Lead`.
6. No outreach, opportunity, proposal, score, or follow-up is created automatically.

## Preview environment

The following non-secret Preview variables have been configured in Vercel:

- `CRM_SUPABASE_URL=https://pxlshpoooiuviszdgrzj.supabase.co` — isolated SiteLift Staging project.
- `CRM_OWNER_ID=b2222222-2222-4222-8222-222222222222` — synthetic staging owner UUID, not a production user.

The following values still need to be added to the SiteLift Vercel **Preview** environment:

- `CRM_SUPABASE_SERVICE_ROLE_KEY`: the SiteLift Staging service-role key; server-only, sensitive.
- `TURNSTILE_SECRET_KEY`: Cloudflare Turnstile secret; server-only, sensitive.
- `VITE_TURNSTILE_SITE_KEY`: Cloudflare Turnstile site key; public build variable.

The existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` variables support SiteLift's existing staging functionality. They have not been overwritten. The Vercel connector did not permit reading/decrypting the existing service-role secret, so it was not copied into the new CRM variable. Add the staging service-role key directly from the SiteLift Staging Supabase dashboard into Vercel; never paste it into chat or source control.

Do not reuse the SiteLift PageSpeed API key as an integration credential. Do not place any service-role or Turnstile secret in a `VITE_*` variable.

## Database migrations

### BizBoard

Applied to the BizBoard Supabase project as migration `sitelift_inbound_leads` on 26 December 2026. It creates two RLS-enabled tables and two `SECURITY INVOKER` RPCs. Only `service_role` has table access and RPC execution; `anon` and `authenticated` have no access. Verification confirmed the existing 39 leads, 53 activity rows, and 4 opportunities were unchanged.

### SiteLift Staging

Applied as migration `sitelift_staging_inbound_leads` on 28 December 2026. It creates:

- `staging_crm_leads` — a synthetic, isolated lead sink with no production CRM records.
- `crm_inbound_rate_limits` and `crm_inbound_submissions` — private support tables.
- `consume_sitelift_rate_limit` and `submit_sitelift_lead` — `SECURITY INVOKER` RPCs.

All three tables have RLS enabled. Table access and RPC execution are granted only to `service_role`; `anon` and `authenticated` cannot execute the RPCs. The staging submit RPC writes only to `staging_crm_leads`, never to BizBoard.

## Release gates

- Preview currently points to SiteLift Staging only. Do not change it to BizBoard production during testing.
- Add the three missing Preview secrets/site-key values above, then redeploy the Preview branch.
- Verify Turnstile success/failure, rate limiting, invalid consent, invalid email/URL, oversized fields, honeypot, duplicate submission ID, changed-payload replay, database outage, and no automatic outreach.
- Use synthetic test data only. Confirm the single test lead appears in `staging_crm_leads`, then remove it using the approved test-data cleanup procedure.
- Only after Preview sign-off, obtain separate approval before configuring Production secrets/site key, changing the database target to BizBoard, testing production, merging, or promoting a deployment.

## Operational notes

- The API never logs submitted personal information.
- The form does not submit free PageSpeed audits to BizBoard; it only submits a separate, explicit request for contact.
- If integration variables or the database RPC are unavailable, the API fails closed and the page retains its email contact option.
- `api/pagespeed.js`, the PageSpeed API key, and all existing SiteLift audit/payment tables remain untouched by this integration.
