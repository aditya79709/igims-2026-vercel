-- Additive security follow-up. This intentionally repeats the final policies
-- and grants so an environment that already recorded the base migration still
-- receives the Google-only, email-sync and QR-capability hardening.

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

alter table public.registrations enable row level security;
alter table public.registrations force row level security;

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

revoke all privileges on table public.registrations from public, anon, authenticated;
grant all privileges on table public.registrations to service_role;

alter table public.payment_webhook_events
  add column if not exists processing_token uuid not null default gen_random_uuid();

revoke all privileges on table public.payment_webhook_events
  from public, anon, authenticated;
grant all privileges on table public.payment_webhook_events to service_role;

comment on table public.registrations is
  'Server-only CEREBREXIA registrations. Authenticated server functions enforce ownership and reveal QR capabilities only after verified payment.';
