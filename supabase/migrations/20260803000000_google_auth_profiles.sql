-- Authenticated CEREBREXIA profiles and account-owned delegate registrations.
-- Existing registrations remain valid with a nullable user_id; every registration
-- created by the authenticated 2026 flow must supply a user_id on the server.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  profile_image_url text,
  college text not null,
  year_of_study text not null,
  city text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_check
    check (
      char_length(email) between 5 and 255
      and email = lower(btrim(email))
      and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  constraint profiles_full_name_check
    check (char_length(btrim(full_name)) between 2 and 120),
  constraint profiles_image_url_check
    check (
      profile_image_url is null
      or (
        char_length(profile_image_url) between 8 and 2048
        and profile_image_url ~ '^https://'
      )
    ),
  constraint profiles_college_check
    check (char_length(btrim(college)) between 2 and 200),
  constraint profiles_year_of_study_check
    check (
      year_of_study in (
        'First Year',
        'Second Year',
        'Third Year',
        'Final Year',
        'Intern',
        'Postgraduate',
        'Other'
      )
    ),
  constraint profiles_city_check
    check (char_length(btrim(city)) between 2 and 120)
);

create unique index if not exists profiles_email_unique
  on public.profiles (lower(email));

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_registration_updated_at();

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
on public.profiles for select
to authenticated
using (
  (select auth.uid()) = id
  and (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'provider'), '') = 'google'
    or coalesce(
      (select auth.jwt() -> 'app_metadata' -> 'providers'),
      '[]'::jsonb
    ) ? 'google'
  )
);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own
on public.profiles for insert
to authenticated
with check (
  (select auth.uid()) = id
  and (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'provider'), '') = 'google'
    or coalesce(
      (select auth.jwt() -> 'app_metadata' -> 'providers'),
      '[]'::jsonb
    ) ? 'google'
  )
  and email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  and profile_image_url is not distinct from nullif(
    coalesce(
      (select auth.jwt() -> 'user_metadata' ->> 'avatar_url'),
      (select auth.jwt() -> 'user_metadata' ->> 'picture'),
      ''
    ),
    ''
  )
);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
on public.profiles for update
to authenticated
using (
  (select auth.uid()) = id
  and (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'provider'), '') = 'google'
    or coalesce(
      (select auth.jwt() -> 'app_metadata' -> 'providers'),
      '[]'::jsonb
    ) ? 'google'
  )
)
with check (
  (select auth.uid()) = id
  and (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'provider'), '') = 'google'
    or coalesce(
      (select auth.jwt() -> 'app_metadata' -> 'providers'),
      '[]'::jsonb
    ) ? 'google'
  )
  and email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
);

revoke all privileges on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant insert (id, email, full_name, profile_image_url, college, year_of_study, city)
  on public.profiles to authenticated;
grant update (email, full_name, college, year_of_study, city)
  on table public.profiles to authenticated;
grant all privileges on table public.profiles to service_role;

alter table public.registrations
  add column if not exists user_id uuid,
  add column if not exists fest_edition text not null default '2026',
  add column if not exists payment_attempt_id uuid,
  add column if not exists payment_attempt_started_at timestamptz,
  alter column phone drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_user_id_fkey'
  ) then
    alter table public.registrations
      add constraint registrations_user_id_fkey
      foreign key (user_id) references public.profiles(id) on delete restrict
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_fest_edition_check'
  ) then
    alter table public.registrations
      add constraint registrations_fest_edition_check
      check (fest_edition ~ '^[0-9]{4}$') not valid;
  end if;
end
$$;

alter table public.registrations
  validate constraint registrations_user_id_fkey;
alter table public.registrations
  validate constraint registrations_fest_edition_check;

-- The former lower(email) index prevented a delegate from registering for a
-- later edition. Supabase identity plus the edition is now authoritative.
drop index if exists public.registrations_email_unique;

create unique index if not exists registrations_user_edition_unique
  on public.registrations (user_id, fest_edition)
  where user_id is not null;

create unique index if not exists registrations_razorpay_payment_unique
  on public.registrations (razorpay_payment_id)
  where razorpay_payment_id is not null;

create unique index if not exists registrations_payment_attempt_unique
  on public.registrations (payment_attempt_id)
  where payment_attempt_id is not null;

drop policy if exists registrations_select_own on public.registrations;
create policy registrations_select_own
on public.registrations for select
to authenticated
using (
  (select auth.uid()) = user_id
  and (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'provider'), '') = 'google'
    or coalesce(
      (select auth.jwt() -> 'app_metadata' -> 'providers'),
      '[]'::jsonb
    ) ? 'google'
  )
);

-- Registration reads and writes go through authenticated server functions.
-- In particular, pass_token must never be selectable before payment.
revoke all privileges on table public.registrations from public, anon, authenticated;
grant all privileges on table public.registrations to service_role;

-- A hash-only ledger lets the signed Razorpay webhook handler reject replays
-- idempotently without retaining the raw webhook body or payment credentials.
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'razorpay',
  event_key text not null,
  payload_hash text not null,
  event_type text not null,
  status text not null default 'processing',
  processing_token uuid not null default gen_random_uuid(),
  error_message text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint payment_webhook_events_provider_check
    check (provider = 'razorpay'),
  constraint payment_webhook_events_event_key_check
    check (char_length(event_key) between 8 and 255),
  constraint payment_webhook_events_payload_hash_check
    check (payload_hash ~ '^[a-f0-9]{64}$'),
  constraint payment_webhook_events_event_type_check
    check (char_length(event_type) between 3 and 100),
  constraint payment_webhook_events_status_check
    check (status in ('processing', 'processed', 'failed')),
  constraint payment_webhook_events_error_check
    check (error_message is null or char_length(error_message) <= 500)
);

alter table public.payment_webhook_events
  add column if not exists processing_token uuid not null default gen_random_uuid();

create unique index if not exists payment_webhook_events_provider_key_unique
  on public.payment_webhook_events (provider, event_key);
create unique index if not exists payment_webhook_events_provider_hash_unique
  on public.payment_webhook_events (provider, payload_hash);
create index if not exists payment_webhook_events_received_at_idx
  on public.payment_webhook_events (received_at desc);

drop trigger if exists payment_webhook_events_set_updated_at
  on public.payment_webhook_events;
create trigger payment_webhook_events_set_updated_at
before update on public.payment_webhook_events
for each row execute function public.set_registration_updated_at();

alter table public.payment_webhook_events enable row level security;
alter table public.payment_webhook_events force row level security;
revoke all privileges on table public.payment_webhook_events
  from public, anon, authenticated;
grant all privileges on table public.payment_webhook_events to service_role;

comment on table public.profiles is
  'Authenticated CEREBREXIA delegate profiles. Email and image originate from the auth identity.';
comment on column public.registrations.user_id is
  'Supabase auth owner. Nullable only for registrations created before account migration.';
comment on table public.registrations is
  'Server-only CEREBREXIA registrations. Authenticated server functions enforce ownership and reveal QR capabilities only after verified payment.';
comment on table public.payment_webhook_events is
  'Server-only hash ledger for idempotent signed payment webhook processing.';
