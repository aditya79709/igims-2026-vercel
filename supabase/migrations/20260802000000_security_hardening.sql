-- CEREBREXIA 2026 security baseline.
-- Public clients receive no table or function write access. All registration,
-- payment and administration operations run through the Vercel server only.

create extension if not exists pgcrypto;

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  delegate_id text not null unique default ('CRB26-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  full_name text not null,
  email text not null,
  phone text not null,
  college text not null,
  registration_type text not null default 'Individual',
  group_size integer not null default 1,
  promo_code text,
  notes text,
  payment_status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.registrations
  alter column delegate_id set default ('CRB26-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  add column if not exists amount_due integer not null default 0,
  add column if not exists selected_events jsonb not null default '[]'::jsonb,
  add column if not exists selected_pronites jsonb not null default '[]'::jsonb,
  add column if not exists client_fingerprint text,
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text,
  add column if not exists paid_at timestamptz,
  add column if not exists pass_token uuid not null default gen_random_uuid(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists registrations_email_unique
  on public.registrations (lower(email));
create unique index if not exists registrations_pass_token_unique
  on public.registrations (pass_token);
create unique index if not exists registrations_razorpay_order_unique
  on public.registrations (razorpay_order_id)
  where razorpay_order_id is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_group_size_check'
  ) then
    alter table public.registrations
      add constraint registrations_group_size_check check (group_size between 1 and 10) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_amount_due_check'
  ) then
    alter table public.registrations
      add constraint registrations_amount_due_check check (amount_due >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_payment_status_check'
  ) then
    alter table public.registrations
      add constraint registrations_payment_status_check
      check (payment_status in ('pending', 'paid', 'failed', 'refunded')) not valid;
  end if;
end
$$;

create or replace function public.set_registration_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

revoke all on function public.set_registration_updated_at() from public, anon, authenticated;

drop trigger if exists registrations_set_updated_at on public.registrations;
create trigger registrations_set_updated_at
before update on public.registrations
for each row execute function public.set_registration_updated_at();

-- Remove every existing public-facing registration policy. The service role
-- bypasses RLS and is the only role granted table privileges below.
do $$
declare
  policy_record record;
begin
  for policy_record in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'registrations'
  loop
    execute format('drop policy if exists %I on public.registrations', policy_record.policyname);
  end loop;
end
$$;

alter table public.registrations enable row level security;
alter table public.registrations force row level security;
revoke all privileges on table public.registrations from public, anon, authenticated;
grant all privileges on table public.registrations to service_role;

-- Login throttling is server-only and contains only HMAC fingerprints.
create table if not exists public.admin_login_attempts (
  fingerprint text primary key,
  attempts integer not null default 0,
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.admin_login_attempts enable row level security;
alter table public.admin_login_attempts force row level security;
revoke all privileges on table public.admin_login_attempts from public, anon, authenticated;
grant all privileges on table public.admin_login_attempts to service_role;

-- If a previous organiser-role table exists, prevent self-assignment and
-- browser reads. The current admin dashboard authenticates on the server.
do $$
declare
  policy_record record;
begin
  if to_regclass('public.user_roles') is not null then
    for policy_record in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = 'user_roles'
    loop
      execute format('drop policy if exists %I on public.user_roles', policy_record.policyname);
    end loop;
    execute 'alter table public.user_roles enable row level security';
    execute 'alter table public.user_roles force row level security';
    execute 'revoke all privileges on table public.user_roles from public, anon, authenticated';
    execute 'grant all privileges on table public.user_roles to service_role';
  end if;
end
$$;

-- Revoke the legacy anonymous registration RPC and the advisor-flagged helper.
do $$
begin
  if to_regprocedure('public.submit_registration(text,text,text,text,text,integer,text,text)') is not null then
    execute 'revoke all on function public.submit_registration(text,text,text,text,text,integer,text,text) from public, anon, authenticated';
    execute 'grant execute on function public.submit_registration(text,text,text,text,text,integer,text,text) to service_role';
  end if;

  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$$;

alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

comment on table public.registrations is
  'Server-only CEREBREXIA registrations. Never grant anon or authenticated table access.';
