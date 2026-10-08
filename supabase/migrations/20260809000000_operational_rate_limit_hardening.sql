-- Close parallel-request gaps in organiser login and registration throttles.
-- These ledgers store keyed fingerprints only and remain service-role-only.

alter table public.admin_login_attempts
  add column if not exists window_started_at timestamptz not null default now();

create or replace function public.consume_admin_login_attempt(
  p_fingerprint text,
  p_window_seconds integer default 900,
  p_max_attempts integer default 5
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  attempt_record public.admin_login_attempts%rowtype;
  v_now timestamptz := clock_timestamp();
  window_length interval;
  maximum_attempts integer;
  next_attempts integer;
begin
  if p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  window_length := make_interval(
    secs => greatest(60, least(coalesce(p_window_seconds, 900), 86400))
  );
  maximum_attempts := greatest(1, least(coalesce(p_max_attempts, 5), 20));

  insert into public.admin_login_attempts (fingerprint, window_started_at)
  values (p_fingerprint, v_now)
  on conflict (fingerprint) do nothing;

  select * into attempt_record
  from public.admin_login_attempts
  where fingerprint = p_fingerprint
  for update;

  if attempt_record.blocked_until is not null
     and attempt_record.blocked_until > v_now then
    return false;
  end if;

  next_attempts := case
    when attempt_record.window_started_at <= v_now - window_length then 1
    else attempt_record.attempts + 1
  end;

  update public.admin_login_attempts
  set attempts = next_attempts,
      window_started_at = case
        when attempt_record.window_started_at <= v_now - window_length then v_now
        else attempt_record.window_started_at
      end,
      blocked_until = case
        when next_attempts >= maximum_attempts then v_now + window_length
        else null
      end,
      updated_at = v_now
  where fingerprint = p_fingerprint;

  return true;
end
$$;

revoke all on function public.consume_admin_login_attempt(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_admin_login_attempt(text, integer, integer)
  to service_role;

create table if not exists public.registration_submit_attempts (
  fingerprint text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint registration_submit_attempts_fingerprint_check
    check (fingerprint ~ '^[a-f0-9]{64}$'),
  constraint registration_submit_attempts_attempts_check
    check (attempts between 0 and 100)
);

create index if not exists registration_submit_attempts_updated_at_idx
  on public.registration_submit_attempts (updated_at);

alter table public.registration_submit_attempts enable row level security;
alter table public.registration_submit_attempts force row level security;
revoke all privileges on table public.registration_submit_attempts
  from public, anon, authenticated;
grant all privileges on table public.registration_submit_attempts to service_role;

create or replace function public.consume_registration_submit_attempt(
  p_fingerprint text,
  p_window_seconds integer default 600,
  p_max_attempts integer default 3
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  attempt_record public.registration_submit_attempts%rowtype;
  v_now timestamptz := clock_timestamp();
  window_length interval;
  maximum_attempts integer;
  next_attempts integer;
begin
  if p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  window_length := make_interval(
    secs => greatest(60, least(coalesce(p_window_seconds, 600), 86400))
  );
  maximum_attempts := greatest(1, least(coalesce(p_max_attempts, 3), 20));

  insert into public.registration_submit_attempts (fingerprint, window_started_at)
  values (p_fingerprint, v_now)
  on conflict (fingerprint) do nothing;

  select * into attempt_record
  from public.registration_submit_attempts
  where fingerprint = p_fingerprint
  for update;

  if attempt_record.blocked_until is not null
     and attempt_record.blocked_until > v_now then
    return false;
  end if;

  next_attempts := case
    when attempt_record.window_started_at <= v_now - window_length then 1
    else attempt_record.attempts + 1
  end;

  update public.registration_submit_attempts
  set attempts = next_attempts,
      window_started_at = case
        when attempt_record.window_started_at <= v_now - window_length then v_now
        else attempt_record.window_started_at
      end,
      blocked_until = case
        when next_attempts >= maximum_attempts then v_now + window_length
        else null
      end,
      updated_at = v_now
  where fingerprint = p_fingerprint;

  return true;
end
$$;

revoke all on function public.consume_registration_submit_attempt(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_registration_submit_attempt(text, integer, integer)
  to service_role;

create index if not exists registrations_created_at_idx
  on public.registrations (created_at desc);
create index if not exists registrations_payment_status_created_at_idx
  on public.registrations (payment_status, created_at desc);

comment on function public.consume_admin_login_attempt(text, integer, integer) is
  'Atomically consumes a server-only organiser login attempt to prevent parallel throttle bypass.';
comment on function public.consume_registration_submit_attempt(text, integer, integer) is
  'Atomically consumes a server-only new-registration attempt to prevent parallel throttle bypass.';
