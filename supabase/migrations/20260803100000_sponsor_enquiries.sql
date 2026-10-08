-- Private sponsorship lead pipeline. Public browsers never receive direct
-- table or RPC privileges; submissions are validated and rate-limited by the
-- Vercel server before the service role invokes this transaction.

create table if not exists public.sponsor_inquiries (
  id uuid primary key default gen_random_uuid(),
  submission_intent_id uuid not null unique,
  organisation text not null,
  contact_name text not null,
  work_email text not null,
  phone text not null,
  interest text not null,
  budget_range text,
  message text not null,
  consent boolean not null default false,
  status text not null default 'new',
  admin_notes text,
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sponsor_inquiries_organisation_check
    check (char_length(btrim(organisation)) between 2 and 120),
  constraint sponsor_inquiries_contact_name_check
    check (char_length(btrim(contact_name)) between 2 and 100),
  constraint sponsor_inquiries_email_check
    check (
      char_length(work_email) between 6 and 255
      and work_email = lower(btrim(work_email))
      and work_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  constraint sponsor_inquiries_phone_check
    check (char_length(phone) between 7 and 20),
  constraint sponsor_inquiries_interest_check
    check (interest in ('title', 'event', 'hospitality', 'media', 'community', 'other')),
  constraint sponsor_inquiries_message_check
    check (char_length(btrim(message)) between 10 and 2000),
  constraint sponsor_inquiries_consent_check check (consent is true),
  constraint sponsor_inquiries_status_check
    check (status in ('new', 'contacted', 'in_discussion', 'confirmed', 'declined', 'archived')),
  constraint sponsor_inquiries_admin_notes_check
    check (admin_notes is null or char_length(admin_notes) <= 4000)
);

create index if not exists sponsor_inquiries_status_created_idx
  on public.sponsor_inquiries (status, created_at desc);

create table if not exists public.sponsor_inquiry_attempts (
  fingerprint text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sponsor_inquiry_attempts_count_check check (attempts between 0 and 100)
);

create or replace function public.set_sponsor_inquiry_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

revoke all on function public.set_sponsor_inquiry_updated_at() from public, anon, authenticated;

drop trigger if exists sponsor_inquiries_set_updated_at on public.sponsor_inquiries;
create trigger sponsor_inquiries_set_updated_at
before update on public.sponsor_inquiries
for each row execute function public.set_sponsor_inquiry_updated_at();

create or replace function public.submit_sponsor_inquiry(
  p_organisation text,
  p_contact_name text,
  p_work_email text,
  p_phone text,
  p_interest text,
  p_budget_range text,
  p_message text,
  p_consent boolean,
  p_fingerprint text,
  p_submission_intent_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  submitted_id uuid;
  attempt_count integer;
  current_time timestamptz := clock_timestamp();
begin
  if p_fingerprint is null or char_length(p_fingerprint) <> 64 then
    raise exception 'sponsor_request_invalid';
  end if;

  select id into submitted_id
  from public.sponsor_inquiries
  where submission_intent_id = p_submission_intent_id;
  if submitted_id is not null then
    return submitted_id;
  end if;

  insert into public.sponsor_inquiry_attempts as attempts (
    fingerprint,
    attempts,
    window_started_at,
    updated_at
  ) values (
    p_fingerprint,
    1,
    current_time,
    current_time
  )
  on conflict (fingerprint) do update
  set attempts = case
        when attempts.window_started_at <= current_time - interval '30 minutes' then 1
        else attempts.attempts + 1
      end,
      window_started_at = case
        when attempts.window_started_at <= current_time - interval '30 minutes' then current_time
        else attempts.window_started_at
      end,
      updated_at = current_time
  returning attempts into attempt_count;

  if attempt_count > 3 then
    raise exception 'sponsor_rate_limit';
  end if;

  insert into public.sponsor_inquiries (
    submission_intent_id,
    organisation,
    contact_name,
    work_email,
    phone,
    interest,
    budget_range,
    message,
    consent
  ) values (
    p_submission_intent_id,
    btrim(p_organisation),
    btrim(p_contact_name),
    lower(btrim(p_work_email)),
    btrim(p_phone),
    p_interest,
    nullif(btrim(coalesce(p_budget_range, '')), ''),
    btrim(p_message),
    p_consent
  )
  returning id into submitted_id;

  return submitted_id;
end
$$;

revoke all on function public.submit_sponsor_inquiry(text, text, text, text, text, text, text, boolean, text, uuid)
  from public, anon, authenticated;
grant execute on function public.submit_sponsor_inquiry(text, text, text, text, text, text, text, boolean, text, uuid)
  to service_role;

do $$
declare
  table_name text;
  policy_record record;
begin
  foreach table_name in array array['sponsor_inquiries', 'sponsor_inquiry_attempts']
  loop
    for policy_record in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = table_name
    loop
      execute format('drop policy if exists %I on public.%I', policy_record.policyname, table_name);
    end loop;
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
    execute format('revoke all privileges on table public.%I from public, anon, authenticated', table_name);
    execute format('grant all privileges on table public.%I to service_role', table_name);
  end loop;
end
$$;

comment on table public.sponsor_inquiries is
  'Private sponsor enquiries. Browser roles have no access; organisers use authenticated server functions.';
comment on table public.sponsor_inquiry_attempts is
  'Short-lived keyed rate-limit counters containing no raw IP address or enquiry content.';
