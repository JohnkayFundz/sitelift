-- SiteLift public enquiry intake. Apply to the BizBoard Supabase project only
-- after reviewing the migration and configuring the matching server secrets.
create table if not exists public.crm_inbound_submissions (
  submission_id uuid primary key,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  lead_id bigint references public.crm_leads(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.crm_inbound_submissions enable row level security;
revoke all on table public.crm_inbound_submissions from public, anon, authenticated;
grant all on table public.crm_inbound_submissions to service_role;

create or replace function public.submit_sitelift_lead(
  p_submission_id uuid,
  p_payload_hash text,
  p_owner_id uuid,
  p_company text,
  p_contact_name text,
  p_email text,
  p_phone text,
  p_website text,
  p_service_interest text,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inserted uuid;
  v_existing_hash text;
  v_lead_id bigint;
begin
  if p_payload_hash !~ '^[0-9a-f]{64}
    or length(trim(coalesce(p_contact_name, ''))) < 2
    or length(coalesce(p_email, '')) > 254
    or length(coalesce(p_message, '')) > 1200 then
    raise exception using errcode = '22023', message = 'Invalid enquiry payload';
  end if;

  insert into public.crm_inbound_submissions (submission_id, payload_hash)
  values (p_submission_id, p_payload_hash)
  on conflict (submission_id) do nothing
  returning submission_id into v_inserted;

  if v_inserted is null then
    select payload_hash, lead_id
      into v_existing_hash, v_lead_id
      from public.crm_inbound_submissions
      where submission_id = p_submission_id;

    if v_existing_hash is distinct from p_payload_hash then
      raise exception using errcode = '22023', message = 'Submission identifier already used';
    end if;

    return jsonb_build_object('success', true, 'duplicate', true, 'lead_id', v_lead_id);
  end if;

  insert into public.crm_leads (
    owner_id, company, contact_name, email, phone, website,
    source, status, notes
  ) values (
    p_owner_id,
    trim(p_company),
    trim(p_contact_name),
    lower(trim(p_email)),
    nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_website, '')), ''),
    'SiteLift',
    'New Lead',
    concat_ws(E'\n', nullif(trim(coalesce(p_service_interest, '')), ''), nullif(trim(coalesce(p_message, '')), ''))
  )
  returning id into v_lead_id;

  update public.crm_inbound_submissions
    set lead_id = v_lead_id
    where submission_id = p_submission_id;

  return jsonb_build_object('success', true, 'duplicate', false, 'lead_id', v_lead_id);
end;
$$;

revoke all on function public.submit_sitelift_lead(uuid, text, uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_sitelift_lead(uuid, text, uuid, text, text, text, text, text, text, text) to service_role;

    or p_owner_id is null
    or p_service_interest not in ('Website audit and improvements', 'Business website', 'E-commerce website', 'Website redesign', 'Custom web application', 'Collaboration or other')
    or length(trim(coalesce(p_company, ''))) < 2
    or length(trim(coalesce(p_contact_name, ''))) < 2
    or length(coalesce(p_email, '')) > 254
    or length(coalesce(p_message, '')) > 1200 then
    raise exception using errcode = '22023', message = 'Invalid enquiry payload';
  end if;

  insert into public.crm_inbound_submissions (submission_id, payload_hash)
  values (p_submission_id, p_payload_hash)
  on conflict (submission_id) do nothing
  returning submission_id into v_inserted;

  if v_inserted is null then
    select payload_hash, lead_id
      into v_existing_hash, v_lead_id
      from public.crm_inbound_submissions
      where submission_id = p_submission_id;

    if v_existing_hash is distinct from p_payload_hash then
      raise exception using errcode = '22023', message = 'Submission identifier already used';
    end if;

    return jsonb_build_object('success', true, 'duplicate', true, 'lead_id', v_lead_id);
  end if;

  insert into public.crm_leads (
    owner_id, company, contact_name, email, phone, website,
    source, status, notes
  ) values (
    p_owner_id,
    trim(p_company),
    trim(p_contact_name),
    lower(trim(p_email)),
    nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_website, '')), ''),
    'SiteLift',
    'New Lead',
    concat_ws(E'\n', nullif(trim(coalesce(p_service_interest, '')), ''), nullif(trim(coalesce(p_message, '')), ''))
  )
  returning id into v_lead_id;

  update public.crm_inbound_submissions
    set lead_id = v_lead_id
    where submission_id = p_submission_id;

  return jsonb_build_object('success', true, 'duplicate', false, 'lead_id', v_lead_id);
end;
$$;

revoke all on function public.submit_sitelift_lead(uuid, text, uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_sitelift_lead(uuid, text, uuid, text, text, text, text, text, text, text) to service_role;
