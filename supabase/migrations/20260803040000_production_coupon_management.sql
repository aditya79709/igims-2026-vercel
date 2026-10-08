-- Production coupon management and payment-lifecycle accounting.
--
-- Coupon codes are normalized and HMACed by the trusted application server.
-- The database stores only a SHA-256 HMAC and a short display hint. Preview
-- never consumes capacity; final checkout reserves capacity before an order is
-- created; the verified payment transition redeems the same reservation.

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  code_hint text not null,
  display_name text not null,
  description text,
  discount_type text not null,
  discount_value integer not null,
  maximum_discount integer,
  minimum_subtotal integer not null default 0,
  usage_limit integer,
  per_user_limit integer not null default 1,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_code_hash_check
    check (code_hash ~ '^[a-f0-9]{64}$'),
  constraint coupons_code_hint_check
    check (char_length(code_hint) between 3 and 16),
  constraint coupons_display_name_check
    check (char_length(btrim(display_name)) between 2 and 80),
  constraint coupons_description_check
    check (description is null or char_length(btrim(description)) between 1 and 240),
  constraint coupons_discount_type_check
    check (discount_type in ('fixed', 'percent')),
  constraint coupons_discount_value_check
    check (
      (discount_type = 'fixed' and discount_value between 1 and 1000000)
      or
      (discount_type = 'percent' and discount_value between 1 and 99)
    ),
  constraint coupons_maximum_discount_check
    check (
      (discount_type = 'fixed' and maximum_discount is null)
      or
      (discount_type = 'percent' and (maximum_discount is null or maximum_discount between 1 and 10000000))
    ),
  constraint coupons_minimum_subtotal_check
    check (minimum_subtotal between 0 and 10000000),
  constraint coupons_usage_limit_check
    check (usage_limit is null or usage_limit between 1 and 1000000),
  constraint coupons_per_user_limit_check
    check (per_user_limit between 1 and 100),
  constraint coupons_schedule_check
    check (starts_at is null or ends_at is null or ends_at > starts_at),
  constraint coupons_archive_state_check
    check (archived_at is null or is_active = false)
);

create index if not exists coupons_active_schedule_idx
  on public.coupons (is_active, starts_at, ends_at)
  where archived_at is null;

drop trigger if exists coupons_set_updated_at on public.coupons;
create trigger coupons_set_updated_at
before update on public.coupons
for each row execute function public.set_registration_updated_at();

alter table public.registrations
  add column if not exists coupon_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_coupon_id_fkey'
  ) then
    alter table public.registrations
      add constraint registrations_coupon_id_fkey
      foreign key (coupon_id) references public.coupons(id) on delete restrict
      not valid;
  end if;
end
$$;

alter table public.registrations
  validate constraint registrations_coupon_id_fkey;

create index if not exists registrations_coupon_id_idx
  on public.registrations (coupon_id)
  where coupon_id is not null;

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete restrict,
  registration_id uuid references public.registrations(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  delegate_id text not null,
  fest_edition text not null,
  code_hint text not null,
  discount_type text not null,
  discount_value integer not null,
  status text not null default 'reserved',
  subtotal_amount integer not null,
  discount_amount integer not null,
  final_amount integer not null,
  razorpay_order_id text,
  razorpay_payment_id text,
  reserved_at timestamptz not null default now(),
  committed_at timestamptz,
  redeemed_at timestamptz,
  released_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupon_redemptions_status_check
    check (status in ('reserved', 'committed', 'redeemed', 'released', 'refunded')),
  constraint coupon_redemptions_amounts_check
    check (
      subtotal_amount > 0
      and discount_amount > 0
      and final_amount > 0
      and subtotal_amount = discount_amount + final_amount
    ),
  constraint coupon_redemptions_discount_type_check
    check (discount_type in ('fixed', 'percent')),
  constraint coupon_redemptions_fest_edition_check
    check (fest_edition ~ '^[0-9]{4}$'),
  constraint coupon_redemptions_code_hint_check
    check (char_length(code_hint) between 3 and 16),
  constraint coupon_redemptions_coupon_registration_unique
    unique (coupon_id, registration_id)
);

create unique index if not exists coupon_redemptions_active_registration_unique
  on public.coupon_redemptions (registration_id)
  where registration_id is not null
    and status in ('reserved', 'committed', 'redeemed');
create index if not exists coupon_redemptions_coupon_status_idx
  on public.coupon_redemptions (coupon_id, status);
create index if not exists coupon_redemptions_coupon_user_idx
  on public.coupon_redemptions (coupon_id, user_id, status);
create index if not exists coupon_redemptions_created_at_idx
  on public.coupon_redemptions (created_at desc);

drop trigger if exists coupon_redemptions_set_updated_at on public.coupon_redemptions;
create trigger coupon_redemptions_set_updated_at
before update on public.coupon_redemptions
for each row execute function public.set_registration_updated_at();

alter table public.coupons enable row level security;
alter table public.coupons force row level security;
revoke all privileges on table public.coupons from public, anon, authenticated;
grant all privileges on table public.coupons to service_role;

alter table public.coupon_redemptions enable row level security;
alter table public.coupon_redemptions force row level security;
revoke all privileges on table public.coupon_redemptions from public, anon, authenticated;
grant all privileges on table public.coupon_redemptions to service_role;

-- Recheck mutable limits while holding the coupon row lock taken by UPDATE.
-- This closes the race between an organiser lowering a limit and a checkout
-- reserving the last available use at the same time.
create or replace function public.guard_coupon_admin_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  accounted_count bigint;
  maximum_user_count bigint;
begin
  if tg_op = 'UPDATE' and old.archived_at is not null then
    raise exception 'coupon_archived_immutable';
  end if;

  if new.is_active
     and new.ends_at is not null
     and new.ends_at <= now() then
    raise exception 'coupon_active_schedule_expired';
  end if;

  if tg_op = 'UPDATE' then
    select count(*) into accounted_count
    from public.coupon_redemptions cr
    where cr.coupon_id = old.id
      and cr.status in ('reserved', 'committed', 'redeemed', 'refunded');

    if new.usage_limit is not null
       and new.usage_limit < accounted_count then
      raise exception 'coupon_usage_limit_below_accounted_use';
    end if;

    select coalesce(max(account_uses), 0) into maximum_user_count
    from (
      select count(*) as account_uses
      from public.coupon_redemptions cr
      where cr.coupon_id = old.id
        and cr.user_id is not null
        and cr.status in ('reserved', 'committed', 'redeemed', 'refunded')
      group by cr.user_id
    ) usage_by_account;

    if new.per_user_limit < maximum_user_count then
      raise exception 'coupon_per_user_limit_below_accounted_use';
    end if;

    if new.code_hash is distinct from old.code_hash
       and exists (
         select 1
         from public.coupon_redemptions cr
         where cr.coupon_id = old.id
           and cr.status in ('reserved', 'committed')
       ) then
      raise exception 'coupon_code_locked_by_active_checkout';
    end if;
  end if;

  return new;
end
$$;

revoke all on function public.guard_coupon_admin_write()
  from public, anon, authenticated;

drop trigger if exists coupons_guard_admin_write on public.coupons;
create trigger coupons_guard_admin_write
before insert or update on public.coupons
for each row execute function public.guard_coupon_admin_write();

-- Deterministic rule: percentage discounts round down to the nearest rupee,
-- then apply the optional maximum cap. Ordinary coupons must leave at least
-- one rupee payable; only the separate organiser demo path can reach zero.
create or replace function public.calculate_coupon_discount(
  p_discount_type text,
  p_discount_value integer,
  p_maximum_discount integer,
  p_subtotal integer
)
returns integer
language plpgsql
immutable
set search_path = public
as $$
declare
  calculated integer;
begin
  if p_subtotal is null or p_subtotal <= 0 then
    raise exception 'coupon_invalid_subtotal';
  end if;

  if p_discount_type = 'fixed' then
    if p_discount_value is null or p_discount_value <= 0 then
      raise exception 'coupon_invalid_value';
    end if;
    calculated := p_discount_value;
  elsif p_discount_type = 'percent' then
    if p_discount_value is null or p_discount_value < 1 or p_discount_value > 99 then
      raise exception 'coupon_invalid_value';
    end if;
    calculated := floor((p_subtotal::numeric * p_discount_value::numeric) / 100)::integer;
    if p_maximum_discount is not null then
      calculated := least(calculated, p_maximum_discount);
    end if;
  else
    raise exception 'coupon_invalid_type';
  end if;

  calculated := least(calculated, p_subtotal - 1);
  if calculated <= 0 then
    raise exception 'coupon_zero_discount';
  end if;
  return calculated;
end
$$;

revoke all on function public.calculate_coupon_discount(text, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.calculate_coupon_discount(text, integer, integer, integer)
  to service_role;

create or replace function public.preview_registration_coupon(
  p_code_hash text,
  p_user_id uuid,
  p_subtotal integer
)
returns table (
  coupon_id uuid,
  code_hint text,
  display_name text,
  discount_type text,
  discount_value integer,
  discount_amount integer,
  amount_due integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  coupon_record public.coupons%rowtype;
  existing_redemption public.coupon_redemptions%rowtype;
  capacity_count bigint;
  user_count bigint;
  existing_count integer := 0;
  calculated_discount integer;
begin
  select c.* into coupon_record
  from public.coupons c
  where c.code_hash = p_code_hash;

  if not found then
    raise exception 'coupon_not_available';
  end if;

  -- A delegate may safely resume their own already-linked provider order. Its
  -- immutable reservation snapshot remains authoritative even if the coupon
  -- is later paused, archived, exhausted or edited by an organiser.
  select cr.* into existing_redemption
  from public.coupon_redemptions cr
  join public.registrations r on r.id = cr.registration_id
  where cr.coupon_id = coupon_record.id
    and cr.user_id = p_user_id
    and r.user_id = p_user_id
    and r.coupon_id = coupon_record.id
    and r.payment_status in ('pending', 'failed')
    and r.razorpay_order_id is not null
    and cr.status = 'committed'
  order by cr.created_at desc
  limit 1;

  if existing_redemption.id is not null then
    if existing_redemption.subtotal_amount <> p_subtotal then
      raise exception 'coupon_not_available';
    end if;
    return query select
      coupon_record.id,
      existing_redemption.code_hint,
      coupon_record.display_name,
      existing_redemption.discount_type,
      existing_redemption.discount_value,
      existing_redemption.discount_amount,
      existing_redemption.final_amount;
    return;
  end if;

  if not coupon_record.is_active
     or coupon_record.archived_at is not null
     or (coupon_record.starts_at is not null and coupon_record.starts_at > now())
     or (coupon_record.ends_at is not null and coupon_record.ends_at <= now())
     or p_subtotal < coupon_record.minimum_subtotal then
    raise exception 'coupon_not_available';
  end if;

  -- A provisional reservation owned by this same account must not reject its
  -- own retry when total or per-account capacity is exactly full.
  select cr.* into existing_redemption
  from public.coupon_redemptions cr
  join public.registrations r on r.id = cr.registration_id
  where cr.coupon_id = coupon_record.id
    and cr.user_id = p_user_id
    and r.user_id = p_user_id
    and r.coupon_id = coupon_record.id
    and r.payment_status in ('pending', 'failed')
    and cr.status = 'reserved'
  order by cr.created_at desc
  limit 1;
  existing_count := case when existing_redemption.id is null then 0 else 1 end;

  select count(*) into capacity_count
  from public.coupon_redemptions cr
  where cr.coupon_id = coupon_record.id
    and cr.status in ('reserved', 'committed', 'redeemed', 'refunded');
  if coupon_record.usage_limit is not null
     and capacity_count - existing_count >= coupon_record.usage_limit then
    raise exception 'coupon_not_available';
  end if;

  select count(*) into user_count
  from public.coupon_redemptions cr
  where cr.coupon_id = coupon_record.id
    and cr.user_id = p_user_id
    and cr.status in ('reserved', 'committed', 'redeemed', 'refunded');
  if user_count - existing_count >= coupon_record.per_user_limit then
    raise exception 'coupon_not_available';
  end if;

  calculated_discount := public.calculate_coupon_discount(
    coupon_record.discount_type,
    coupon_record.discount_value,
    coupon_record.maximum_discount,
    p_subtotal
  );

  return query select
    coupon_record.id,
    coupon_record.code_hint,
    coupon_record.display_name,
    coupon_record.discount_type,
    coupon_record.discount_value,
    calculated_discount,
    p_subtotal - calculated_discount;
end
$$;

revoke all on function public.preview_registration_coupon(text, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.preview_registration_coupon(text, uuid, integer)
  to service_role;

create or replace function public.reserve_registration_coupon(
  p_registration_id uuid,
  p_user_id uuid,
  p_code_hash text,
  p_subtotal integer
)
returns table (
  redemption_id uuid,
  coupon_id uuid,
  code_hint text,
  display_name text,
  discount_type text,
  discount_value integer,
  discount_amount integer,
  amount_due integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  registration_record public.registrations%rowtype;
  coupon_record public.coupons%rowtype;
  existing_redemption public.coupon_redemptions%rowtype;
  saved_redemption public.coupon_redemptions%rowtype;
  capacity_count bigint;
  user_count bigint;
  calculated_discount integer;
  already_counted boolean := false;
  pricing_unchanged boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('coupon-registration:' || p_registration_id::text, 0));

  select r.* into registration_record
  from public.registrations r
  where r.id = p_registration_id
    and r.user_id = p_user_id
  for update;
  if not found or registration_record.payment_status not in ('pending', 'failed') then
    raise exception 'coupon_registration_not_editable';
  end if;
  select c.* into coupon_record
  from public.coupons c
  where c.code_hash = p_code_hash
  for update;
  if not found then
    raise exception 'coupon_not_available';
  end if;
  if registration_record.razorpay_order_id is not null
     and registration_record.coupon_id is distinct from coupon_record.id then
    raise exception 'coupon_pricing_locked';
  end if;

  select cr.* into existing_redemption
  from public.coupon_redemptions cr
  where cr.coupon_id = coupon_record.id
    and cr.registration_id = registration_record.id;

  -- Once a provider order is linked, preserve its immutable pricing snapshot
  -- even if an organiser subsequently deactivates or edits the coupon.
  if existing_redemption.id is not null
     and existing_redemption.status = 'committed'
     and registration_record.coupon_id = coupon_record.id
     and registration_record.razorpay_order_id is not null then
    if existing_redemption.subtotal_amount <> p_subtotal then
      raise exception 'coupon_pricing_locked';
    end if;
    return query select
      existing_redemption.id,
      coupon_record.id,
      existing_redemption.code_hint,
      coupon_record.display_name,
      existing_redemption.discount_type,
      existing_redemption.discount_value,
      existing_redemption.discount_amount,
      existing_redemption.final_amount;
    return;
  end if;

  if not coupon_record.is_active
     or coupon_record.archived_at is not null
     or (coupon_record.starts_at is not null and coupon_record.starts_at > now())
     or (coupon_record.ends_at is not null and coupon_record.ends_at <= now())
     or p_subtotal < coupon_record.minimum_subtotal then
    raise exception 'coupon_not_available';
  end if;

  calculated_discount := public.calculate_coupon_discount(
    coupon_record.discount_type,
    coupon_record.discount_value,
    coupon_record.maximum_discount,
    p_subtotal
  );

  update public.coupon_redemptions cr
  set status = 'released',
      released_at = now(),
      updated_at = now()
  where cr.registration_id = registration_record.id
    and cr.coupon_id <> coupon_record.id
    and cr.status = 'reserved';

  already_counted := existing_redemption.id is not null
    and existing_redemption.status in ('reserved', 'committed', 'redeemed');

  if not already_counted then
    select count(*) into capacity_count
    from public.coupon_redemptions cr
    where cr.coupon_id = coupon_record.id
      and cr.status in ('reserved', 'committed', 'redeemed', 'refunded');
    if coupon_record.usage_limit is not null
       and capacity_count >= coupon_record.usage_limit then
      raise exception 'coupon_not_available';
    end if;

    select count(*) into user_count
    from public.coupon_redemptions cr
    where cr.coupon_id = coupon_record.id
      and cr.user_id = p_user_id
      and cr.status in ('reserved', 'committed', 'redeemed', 'refunded');
    if user_count >= coupon_record.per_user_limit then
      raise exception 'coupon_not_available';
    end if;
  end if;

  if existing_redemption.id is not null
     and existing_redemption.status in ('committed', 'redeemed') then
    if existing_redemption.subtotal_amount <> p_subtotal
       or existing_redemption.discount_amount <> calculated_discount then
      raise exception 'coupon_pricing_locked';
    end if;
  end if;

  insert into public.coupon_redemptions (
    coupon_id,
    registration_id,
    user_id,
    delegate_id,
    fest_edition,
    code_hint,
    discount_type,
    discount_value,
    status,
    subtotal_amount,
    discount_amount,
    final_amount,
    reserved_at,
    committed_at,
    redeemed_at,
    released_at,
    refunded_at,
    razorpay_order_id,
    razorpay_payment_id
  ) values (
    coupon_record.id,
    registration_record.id,
    p_user_id,
    registration_record.delegate_id,
    registration_record.fest_edition,
    coupon_record.code_hint,
    coupon_record.discount_type,
    coupon_record.discount_value,
    'reserved',
    p_subtotal,
    calculated_discount,
    p_subtotal - calculated_discount,
    now(),
    null,
    null,
    null,
    null,
    null,
    null
  )
  on conflict on constraint coupon_redemptions_coupon_registration_unique do update
  set user_id = excluded.user_id,
      delegate_id = excluded.delegate_id,
      fest_edition = excluded.fest_edition,
      code_hint = excluded.code_hint,
      discount_type = excluded.discount_type,
      discount_value = excluded.discount_value,
      status = case
        when public.coupon_redemptions.status in ('committed', 'redeemed')
          then public.coupon_redemptions.status
        else 'reserved'
      end,
      subtotal_amount = excluded.subtotal_amount,
      discount_amount = excluded.discount_amount,
      final_amount = excluded.final_amount,
      reserved_at = case
        when public.coupon_redemptions.status in ('committed', 'redeemed')
          then public.coupon_redemptions.reserved_at
        else now()
      end,
      committed_at = case
        when public.coupon_redemptions.status in ('committed', 'redeemed')
          then public.coupon_redemptions.committed_at
        else null
      end,
      redeemed_at = case
        when public.coupon_redemptions.status = 'redeemed'
          then public.coupon_redemptions.redeemed_at
        else null
      end,
      released_at = null,
      refunded_at = null,
      razorpay_order_id = case
        when public.coupon_redemptions.status in ('committed', 'redeemed')
          then public.coupon_redemptions.razorpay_order_id
        else null
      end,
      razorpay_payment_id = case
        when public.coupon_redemptions.status in ('committed', 'redeemed')
          then public.coupon_redemptions.razorpay_payment_id
        else null
      end,
      updated_at = now()
  returning * into saved_redemption;

  pricing_unchanged :=
    registration_record.coupon_id = coupon_record.id
    and registration_record.discount_amount = calculated_discount
    and registration_record.amount_due = p_subtotal - calculated_discount;

  update public.registrations
  set coupon_id = coupon_record.id,
      promo_code = coupon_record.code_hint,
      discount_amount = calculated_discount,
      amount_due = p_subtotal - calculated_discount,
      payment_method = 'razorpay',
      payment_status = 'pending',
      razorpay_order_id = case when pricing_unchanged then razorpay_order_id else null end,
      razorpay_payment_id = case when pricing_unchanged then razorpay_payment_id else null end,
      payment_attempt_id = case when pricing_unchanged then payment_attempt_id else null end,
      payment_attempt_started_at = case when pricing_unchanged then payment_attempt_started_at else null end,
      paid_at = case when pricing_unchanged then paid_at else null end
  where id = registration_record.id;

  return query select
    saved_redemption.id,
    coupon_record.id,
    coupon_record.code_hint,
    coupon_record.display_name,
    coupon_record.discount_type,
    coupon_record.discount_value,
    calculated_discount,
    p_subtotal - calculated_discount;
end
$$;

revoke all on function public.reserve_registration_coupon(uuid, uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_registration_coupon(uuid, uuid, text, integer)
  to service_role;

create or replace function public.clear_registration_coupon_reservation(
  p_registration_id uuid,
  p_user_id uuid,
  p_subtotal integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  registration_record public.registrations%rowtype;
  pricing_unchanged boolean;
begin
  if p_subtotal is null or p_subtotal <= 0 then
    raise exception 'coupon_invalid_subtotal';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('coupon-registration:' || p_registration_id::text, 0));

  select r.* into registration_record
  from public.registrations r
  where r.id = p_registration_id
    and r.user_id = p_user_id
  for update;
  if not found or registration_record.payment_status not in ('pending', 'failed') then
    raise exception 'coupon_registration_not_editable';
  end if;
  if registration_record.razorpay_order_id is not null
     and (registration_record.coupon_id is not null or registration_record.amount_due <> p_subtotal) then
    raise exception 'coupon_pricing_locked';
  end if;

  update public.coupon_redemptions cr
  set status = 'released',
      released_at = now(),
      updated_at = now()
  where cr.registration_id = registration_record.id
    and cr.status = 'reserved';

  pricing_unchanged :=
    registration_record.coupon_id is null
    and registration_record.discount_amount = 0
    and registration_record.amount_due = p_subtotal;

  update public.registrations
  set coupon_id = null,
      promo_code = null,
      discount_amount = 0,
      amount_due = p_subtotal,
      razorpay_order_id = case when pricing_unchanged then razorpay_order_id else null end,
      razorpay_payment_id = case when pricing_unchanged then razorpay_payment_id else null end,
      payment_attempt_id = case when pricing_unchanged then payment_attempt_id else null end,
      payment_attempt_started_at = case when pricing_unchanged then payment_attempt_started_at else null end,
      paid_at = case when pricing_unchanged then paid_at else null end
  where id = registration_record.id;

  return true;
end
$$;

revoke all on function public.clear_registration_coupon_reservation(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.clear_registration_coupon_reservation(uuid, uuid, integer)
  to service_role;

-- Order linking commits a reservation; verified payment redeems it. This
-- trigger never blocks a verified payment merely because accounting was
-- already settled or a legacy row lacks a reservation.
create or replace function public.sync_coupon_redemption_with_registration()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.coupon_id is null then
    return new;
  end if;

  if new.razorpay_order_id is not null
     and old.razorpay_order_id is distinct from new.razorpay_order_id then
    update public.coupon_redemptions
    set status = case when status = 'reserved' then 'committed' else status end,
        razorpay_order_id = coalesce(razorpay_order_id, new.razorpay_order_id),
        committed_at = case when status = 'reserved' then coalesce(committed_at, now()) else committed_at end,
        updated_at = now()
    where registration_id = new.id
      and coupon_id = new.coupon_id
      and status in ('reserved', 'committed');
  end if;

  if new.payment_status = 'paid'
     and old.payment_status is distinct from new.payment_status then
    update public.coupon_redemptions
    set status = 'redeemed',
        razorpay_order_id = coalesce(razorpay_order_id, new.razorpay_order_id),
        razorpay_payment_id = coalesce(razorpay_payment_id, new.razorpay_payment_id),
        committed_at = coalesce(committed_at, now()),
        redeemed_at = coalesce(redeemed_at, now()),
        updated_at = now()
    where registration_id = new.id
      and coupon_id = new.coupon_id
      and status in ('reserved', 'committed');
  elsif new.payment_status = 'test_paid'
        and new.payment_method = 'razorpay'
        and old.payment_status is distinct from new.payment_status then
    -- A verified Razorpay test payment proves the integration only. It must
    -- not consume production coupon capacity or activate a live pass.
    update public.coupon_redemptions
    set status = 'released',
        razorpay_order_id = coalesce(razorpay_order_id, new.razorpay_order_id),
        razorpay_payment_id = coalesce(razorpay_payment_id, new.razorpay_payment_id),
        released_at = coalesce(released_at, now()),
        updated_at = now()
    where registration_id = new.id
      and coupon_id = new.coupon_id
      and status in ('reserved', 'committed');
  elsif new.payment_status = 'refunded'
        and old.payment_status is distinct from new.payment_status then
    update public.coupon_redemptions
    set status = 'refunded',
        refunded_at = coalesce(refunded_at, now()),
        updated_at = now()
    where registration_id = new.id
      and coupon_id = new.coupon_id
      and status = 'redeemed';
  end if;

  return new;
end
$$;

revoke all on function public.sync_coupon_redemption_with_registration()
  from public, anon, authenticated;

drop trigger if exists registrations_sync_coupon_redemption on public.registrations;
create trigger registrations_sync_coupon_redemption
after update of razorpay_order_id, payment_status on public.registrations
for each row execute function public.sync_coupon_redemption_with_registration();

create or replace function public.release_coupon_reservation_before_registration_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.coupon_redemptions
  set status = 'released',
      released_at = coalesce(released_at, now()),
      updated_at = now()
  where registration_id = old.id
    and status in ('reserved', 'committed')
    and old.payment_status in ('pending', 'failed');
  return old;
end
$$;

revoke all on function public.release_coupon_reservation_before_registration_delete()
  from public, anon, authenticated;

drop trigger if exists registrations_release_coupon_before_delete on public.registrations;
create trigger registrations_release_coupon_before_delete
before delete on public.registrations
for each row execute function public.release_coupon_reservation_before_registration_delete();

create or replace function public.admin_delete_or_archive_coupon(p_coupon_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  coupon_record public.coupons%rowtype;
  has_history boolean;
begin
  select c.* into coupon_record
  from public.coupons c
  where c.id = p_coupon_id
  for update;
  if not found then
    raise exception 'coupon_not_found';
  end if;

  if coupon_record.archived_at is not null then
    return 'archived';
  end if;

  select exists(
    select 1 from public.coupon_redemptions cr where cr.coupon_id = coupon_record.id
  ) into has_history;

  if has_history then
    update public.coupons
    set is_active = false,
        archived_at = coalesce(archived_at, now())
    where id = coupon_record.id;
    return 'archived';
  end if;

  delete from public.coupons where id = coupon_record.id;
  return 'deleted';
end
$$;

revoke all on function public.admin_delete_or_archive_coupon(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_delete_or_archive_coupon(uuid)
  to service_role;

alter table public.admin_audit_log
  drop constraint if exists admin_audit_log_target_type_check;
alter table public.admin_audit_log
  add constraint admin_audit_log_target_type_check
  check (target_type in ('session', 'registration', 'announcement', 'notification', 'coupon'))
  not valid;
alter table public.admin_audit_log
  validate constraint admin_audit_log_target_type_check;

comment on table public.coupons is
  'Server-only managed coupons. Stores an HMAC and display hint, never the usable coupon code.';
comment on table public.coupon_redemptions is
  'Immutable-history coupon capacity ledger spanning reservation, order, verified payment and refund states.';
comment on column public.registrations.coupon_id is
  'Server-managed coupon association. Null for no coupon and the separate organiser demo flow.';

-- Intentionally seed no active coupon. Every usable coupon must be created by
-- an authenticated organiser through the protected Admin workflow.
