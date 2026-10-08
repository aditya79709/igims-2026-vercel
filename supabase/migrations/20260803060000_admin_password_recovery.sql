-- Server-only organiser credential state and one-time password recovery.
-- The configured ADMIN_DASHBOARD_PASSWORD remains the initial credential until
-- a successful recovery stores a versioned scrypt hash here.

create table if not exists public.admin_security_state (
  singleton boolean primary key default true,
  password_hash text,
  session_version bigint not null default 1,
  password_changed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint admin_security_state_singleton_check check (singleton),
  constraint admin_security_state_session_version_check check (session_version > 0),
  constraint admin_security_state_password_hash_check check (
    password_hash is null or (
      char_length(password_hash) between 80 and 512 and
      password_hash like 'scrypt$%'
    )
  )
);

insert into public.admin_security_state (singleton)
values (true)
on conflict (singleton) do nothing;

create table if not exists public.admin_recovery_challenges (
  id uuid primary key default gen_random_uuid(),
  account_fingerprint text not null,
  network_fingerprint text not null,
  otp_hash text not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  expires_at timestamptz not null,
  verified_at timestamptz,
  reset_token_hash text,
  reset_token_expires_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint admin_recovery_account_fingerprint_check
    check (account_fingerprint ~ '^[a-f0-9]{64}$'),
  constraint admin_recovery_network_fingerprint_check
    check (network_fingerprint ~ '^[a-f0-9]{64}$'),
  constraint admin_recovery_otp_hash_check check (otp_hash ~ '^[a-f0-9]{64}$'),
  constraint admin_recovery_attempts_check check (attempts between 0 and max_attempts),
  constraint admin_recovery_max_attempts_check check (max_attempts between 1 and 5),
  constraint admin_recovery_reset_token_hash_check
    check (reset_token_hash is null or reset_token_hash ~ '^[a-f0-9]{64}$'),
  constraint admin_recovery_expiry_check check (expires_at > created_at),
  constraint admin_recovery_reset_state_check check (
    (verified_at is null and reset_token_hash is null and reset_token_expires_at is null) or
    (
      verified_at is not null and
      (
        (consumed_at is null and reset_token_hash is not null and reset_token_expires_at is not null) or
        (consumed_at is not null and reset_token_hash is null and reset_token_expires_at is null)
      )
    )
  )
);

create index if not exists admin_recovery_challenges_expiry_idx
  on public.admin_recovery_challenges (expires_at);
create index if not exists admin_recovery_challenges_account_idx
  on public.admin_recovery_challenges (account_fingerprint, created_at desc);

create table if not exists public.admin_recovery_rate_limits (
  fingerprint text not null,
  action text not null,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (fingerprint, action),
  constraint admin_recovery_rate_fingerprint_check check (fingerprint ~ '^[a-f0-9]{64}$'),
  constraint admin_recovery_rate_action_check check (
    action in ('request-account', 'request-network', 'verify-account', 'verify-network')
  ),
  constraint admin_recovery_rate_attempts_check check (attempts >= 0)
);

alter table public.admin_security_state enable row level security;
alter table public.admin_security_state force row level security;
alter table public.admin_recovery_challenges enable row level security;
alter table public.admin_recovery_challenges force row level security;
alter table public.admin_recovery_rate_limits enable row level security;
alter table public.admin_recovery_rate_limits force row level security;

revoke all privileges on table public.admin_security_state from public, anon, authenticated;
revoke all privileges on table public.admin_recovery_challenges from public, anon, authenticated;
revoke all privileges on table public.admin_recovery_rate_limits from public, anon, authenticated;
grant all privileges on table public.admin_security_state to service_role;
grant all privileges on table public.admin_recovery_challenges to service_role;
grant all privileges on table public.admin_recovery_rate_limits to service_role;

create or replace function public.consume_admin_recovery_rate_limit(
  p_fingerprint text,
  p_action text,
  p_limit integer,
  p_window_seconds integer,
  p_block_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.admin_recovery_rate_limits%rowtype;
  v_attempts integer;
begin
  if p_fingerprint !~ '^[a-f0-9]{64}$' or
     p_action not in ('request-account', 'request-network', 'verify-account', 'verify-network') or
     p_limit not between 1 and 100 or
     p_window_seconds not between 60 and 86400 or
     p_block_seconds not between 60 and 86400 then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_action || ':' || p_fingerprint, 0));

  select * into v_row
  from public.admin_recovery_rate_limits
  where fingerprint = p_fingerprint and action = p_action
  for update;

  if found and v_row.blocked_until is not null and v_row.blocked_until > v_now then
    return false;
  end if;

  if not found or v_row.window_started_at <= v_now - make_interval(secs => p_window_seconds) then
    v_attempts := 1;
    insert into public.admin_recovery_rate_limits (
      fingerprint, action, attempts, window_started_at, blocked_until, updated_at
    ) values (
      p_fingerprint, p_action, v_attempts, v_now, null, v_now
    )
    on conflict (fingerprint, action) do update set
      attempts = excluded.attempts,
      window_started_at = excluded.window_started_at,
      blocked_until = null,
      updated_at = excluded.updated_at;
    return true;
  end if;

  v_attempts := v_row.attempts + 1;
  update public.admin_recovery_rate_limits set
    attempts = v_attempts,
    blocked_until = case when v_attempts > p_limit
      then v_now + make_interval(secs => p_block_seconds)
      else null
    end,
    updated_at = v_now
  where fingerprint = p_fingerprint and action = p_action;

  return v_attempts <= p_limit;
end;
$$;

create or replace function public.verify_admin_recovery_challenge(
  p_challenge_id uuid,
  p_account_fingerprint text,
  p_otp_hash text,
  p_reset_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.admin_recovery_challenges%rowtype;
begin
  if p_account_fingerprint !~ '^[a-f0-9]{64}$' or
     p_otp_hash !~ '^[a-f0-9]{64}$' or
     p_reset_token_hash !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  select * into v_row
  from public.admin_recovery_challenges
  where id = p_challenge_id
  for update;

  if not found or
     v_row.account_fingerprint <> p_account_fingerprint or
     v_row.consumed_at is not null or
     v_row.verified_at is not null or
     v_row.expires_at <= v_now or
     v_row.attempts >= v_row.max_attempts then
    return false;
  end if;

  if v_row.otp_hash <> p_otp_hash then
    update public.admin_recovery_challenges
    set attempts = least(max_attempts, attempts + 1)
    where id = p_challenge_id;
    return false;
  end if;

  update public.admin_recovery_challenges set
    verified_at = v_now,
    reset_token_hash = p_reset_token_hash,
    reset_token_expires_at = v_now + interval '10 minutes'
  where id = p_challenge_id;
  return true;
end;
$$;

create or replace function public.complete_admin_password_reset(
  p_challenge_id uuid,
  p_account_fingerprint text,
  p_reset_token_hash text,
  p_password_hash text
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.admin_recovery_challenges%rowtype;
  v_session_version bigint;
begin
  if p_account_fingerprint !~ '^[a-f0-9]{64}$' or
     p_reset_token_hash !~ '^[a-f0-9]{64}$' or
     char_length(p_password_hash) not between 80 and 512 or
     p_password_hash not like 'scrypt$%' then
    return null;
  end if;

  select * into v_row
  from public.admin_recovery_challenges
  where id = p_challenge_id
  for update;

  if not found or
     v_row.account_fingerprint <> p_account_fingerprint or
     v_row.consumed_at is not null or
     v_row.verified_at is null or
     v_row.reset_token_expires_at is null or
     v_row.reset_token_expires_at <= v_now or
     v_row.reset_token_hash <> p_reset_token_hash then
    return null;
  end if;

  update public.admin_recovery_challenges
  set consumed_at = v_now, reset_token_hash = null, reset_token_expires_at = null
  where id = p_challenge_id;

  update public.admin_security_state set
    password_hash = p_password_hash,
    password_changed_at = v_now,
    session_version = session_version + 1,
    updated_at = v_now
  where singleton = true
  returning session_version into v_session_version;

  return v_session_version;
end;
$$;

revoke all on function public.consume_admin_recovery_rate_limit(text, text, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function public.verify_admin_recovery_challenge(uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function public.complete_admin_password_reset(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.consume_admin_recovery_rate_limit(text, text, integer, integer, integer)
  to service_role;
grant execute on function public.verify_admin_recovery_challenge(uuid, text, text, text)
  to service_role;
grant execute on function public.complete_admin_password_reset(uuid, text, text, text)
  to service_role;

comment on table public.admin_security_state is
  'Server-only organiser credential hash override and global session invalidation version.';
comment on table public.admin_recovery_challenges is
  'Short-lived organiser recovery challenges containing only keyed hashes, never email addresses, OTPs or reset tokens.';
comment on table public.admin_recovery_rate_limits is
  'Server-only keyed rate-limit ledger for organiser password recovery.';
