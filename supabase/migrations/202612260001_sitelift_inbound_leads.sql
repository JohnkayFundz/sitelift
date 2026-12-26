-- SiteLift public enquiry intake. Apply to the BizBoard Supabase project only
-- after reviewing the migration and configuring the matching server secrets.
-- Short-lived, hashed-IP rate-limit counters. Raw IP addresses are never stored.
create table if not exists public.crm_inbound_rate_limits (
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}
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
set search_path = pg_catalog, public, pg_temp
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
    or p_service_interest is null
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
),
  window_start timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (ip_hash, window_start)
);

alter table public.crm_inbound_rate_limits enable row level security;
revoke all on table public.crm_inbound_rate_limits from public, anon, authenticated;
grant all on table public.crm_inbound_rate_limits to service_role;

create or replace function public.consume_sitelift_rate_limit(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $
declare
  v_window timestamptz;
  v_count integer;
begin
  if p_ip_hash !~ '^[0-9a-f]{64}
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
set search_path = pg_catalog, public, pg_temp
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
 then
    raise exception using errcode = '22023', message = 'Invalid rate-limit key';
  end if;

  v_window := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  insert into public.crm_inbound_rate_limits (ip_hash, window_start, request_count)
  values (p_ip_hash, v_window, 1)
  on conflict (ip_hash, window_start)
  do update set request_count = public.crm_inbound_rate_limits.request_count + 1
  returning request_count into v_count;

  delete from public.crm_inbound_rate_limits
    where window_start < now() - interval '1 day';

  return v_count <= 5;
end;
$;

revoke all on function public.consume_sitelift_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_sitelift_rate_limit(text) to service_role;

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
set search_path = pg_catalog, public, pg_temp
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
