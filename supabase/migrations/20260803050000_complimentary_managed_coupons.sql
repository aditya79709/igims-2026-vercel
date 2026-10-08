-- Allow a tightly controlled, server-confirmed 100% managed coupon. A full
-- discount creates a real complimentary registration without pretending that
-- Razorpay captured a payment. The coupon must expire within 31 days.

alter table public.coupons
  drop constraint if exists coupons_discount_value_check;
alter table public.coupons
  add constraint coupons_discount_value_check
  check (
    (discount_type = 'fixed' and discount_value between 1 and 1000000)
    or
    (discount_type = 'percent' and discount_value between 1 and 100)
  );

alter table public.coupon_redemptions
  drop constraint if exists coupon_redemptions_amounts_check;
alter table public.coupon_redemptions
  add constraint coupon_redemptions_amounts_check
  check (
    subtotal_amount > 0
    and discount_amount > 0
    and final_amount >= 0
    and subtotal_amount = discount_amount + final_amount
  );

create or replace function public.guard_full_discount_coupon()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  effective_start timestamptz;
begin
  if new.discount_type = 'percent' and new.discount_value = 100 then
    effective_start := coalesce(new.starts_at, now());
    if new.maximum_discount is not null then
      raise exception 'complimentary_coupon_cannot_have_cap';
    end if;
    if new.ends_at is null or new.ends_at > effective_start + interval '31 days' then
      raise exception 'complimentary_coupon_expiry_required';
    end if;
  end if;
  return new;
end
$$;

revoke all on function public.guard_full_discount_coupon()
  from public, anon, authenticated;

drop trigger if exists coupons_guard_full_discount on public.coupons;
create trigger coupons_guard_full_discount
before insert or update on public.coupons
for each row execute function public.guard_full_discount_coupon();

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
    calculated := least(p_discount_value, p_subtotal - 1);
  elsif p_discount_type = 'percent' then
    if p_discount_value is null or p_discount_value < 1 or p_discount_value > 100 then
      raise exception 'coupon_invalid_value';
    end if;
    if p_discount_value = 100 and p_maximum_discount is not null then
      raise exception 'complimentary_coupon_cannot_have_cap';
    end if;
    calculated := floor((p_subtotal::numeric * p_discount_value::numeric) / 100)::integer;
    if p_maximum_discount is not null then
      calculated := least(calculated, p_maximum_discount);
    end if;
    if p_discount_value < 100 then
      calculated := least(calculated, p_subtotal - 1);
    end if;
  else
    raise exception 'coupon_invalid_type';
  end if;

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

-- This is the only path that turns a reserved zero-value managed coupon into
-- an active pass. It is service-role-only and rechecks every authoritative
-- record while holding locks, making retries safe and preventing the browser
-- from confirming a registration by itself.
create or replace function public.confirm_complimentary_registration(
  p_registration_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  registration_record public.registrations%rowtype;
  coupon_record public.coupons%rowtype;
  redemption_record public.coupon_redemptions%rowtype;
  already_confirmed boolean := false;
begin
  perform pg_advisory_xact_lock(
    hashtextextended('coupon-registration:' || p_registration_id::text, 0)
  );

  select r.* into registration_record
  from public.registrations r
  where r.id = p_registration_id
    and r.user_id = p_user_id
  for update;

  if not found then
    raise exception 'complimentary_registration_not_available';
  end if;

  already_confirmed :=
    registration_record.payment_status = 'paid'
    and registration_record.payment_method = 'not_required'
    and registration_record.amount_due = 0
    and registration_record.coupon_id is not null;

  if not already_confirmed
     and (registration_record.payment_status not in ('pending', 'failed')
     or registration_record.payment_method <> 'razorpay'
     or registration_record.amount_due <> 0
     or registration_record.discount_amount <= 0
     or registration_record.coupon_id is null
     or registration_record.razorpay_order_id is not null
     or registration_record.razorpay_payment_id is not null) then
    raise exception 'complimentary_registration_not_available';
  end if;

  select c.* into coupon_record
  from public.coupons c
  where c.id = registration_record.coupon_id
  for update;

  if not found
     or coupon_record.discount_type <> 'percent'
     or coupon_record.discount_value <> 100
     or coupon_record.maximum_discount is not null
     or (not already_confirmed and (
       not coupon_record.is_active
       or coupon_record.archived_at is not null
       or (coupon_record.starts_at is not null and coupon_record.starts_at > now())
       or coupon_record.ends_at is null
       or coupon_record.ends_at <= now()
     )) then
    raise exception 'complimentary_coupon_not_available';
  end if;

  select cr.* into redemption_record
  from public.coupon_redemptions cr
  where cr.coupon_id = coupon_record.id
    and cr.registration_id = registration_record.id
    and cr.user_id = p_user_id
  for update;

  if not found
     or (already_confirmed and redemption_record.status <> 'redeemed')
     or (not already_confirmed and redemption_record.status <> 'reserved')
     or redemption_record.discount_type <> 'percent'
     or redemption_record.discount_value <> 100
     or redemption_record.final_amount <> 0
     or redemption_record.discount_amount <> registration_record.discount_amount
     or redemption_record.subtotal_amount <> registration_record.discount_amount then
    raise exception 'complimentary_coupon_not_reserved';
  end if;

  if already_confirmed then
    return true;
  end if;

  update public.registrations
  set payment_method = 'not_required',
      payment_status = 'paid',
      paid_at = coalesce(paid_at, now()),
      razorpay_order_id = null,
      razorpay_payment_id = null,
      payment_attempt_id = null,
      payment_attempt_started_at = null
  where id = registration_record.id;

  return true;
end
$$;

revoke all on function public.confirm_complimentary_registration(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.confirm_complimentary_registration(uuid, uuid)
  to service_role;

alter table public.registration_notification_outbox
  drop constraint if exists registration_notification_source_check;
alter table public.registration_notification_outbox
  add constraint registration_notification_source_check
  check (
    source in (
      'verified_payment',
      'admin_cash',
      'user_resend',
      'demo_coupon',
      'complimentary_coupon'
    )
  );

create or replace function public.enqueue_registration_notifications_after_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  notification_source text;
  became_confirmed boolean;
begin
  if tg_op = 'UPDATE' then
    if new.payment_status = 'refunded'
       and old.payment_status is distinct from new.payment_status then
      update public.registration_notification_outbox
      set status = 'cancelled',
          processing_token = null,
          locked_at = null,
          last_error = 'Registration refunded; delivery cancelled.'
      where registration_id = new.id
        and status in ('pending', 'processing', 'failed');
      return new;
    end if;

    became_confirmed :=
      old.payment_status is distinct from new.payment_status
      or old.payment_method is distinct from new.payment_method;
  else
    became_confirmed := true;
  end if;

  if new.payment_status = 'paid' and became_confirmed then
    notification_source := case
      when new.payment_method = 'cash' then 'admin_cash'
      when new.payment_method = 'not_required'
           and new.amount_due = 0
           and new.discount_amount > 0
           and new.coupon_id is not null then 'complimentary_coupon'
      else 'verified_payment'
    end;

    update public.registrations
    set confirmation_email_last_requested_at = coalesce(
      confirmation_email_last_requested_at,
      now()
    )
    where id = new.id;

    insert into public.registration_notification_outbox (
      registration_id, kind, source, dedupe_key
    ) values
      (
        new.id,
        'delegate_confirmation',
        notification_source,
        'registration:' || new.id::text || ':delegate:v1'
      ),
      (
        new.id,
        'admin_registration',
        notification_source,
        'registration:' || new.id::text || ':admin:v1'
      )
    on conflict (dedupe_key) do nothing;
  elsif new.payment_status = 'test_paid'
        and new.payment_method = 'not_required'
        and new.amount_due = 0
        and new.discount_amount > 0
        and new.promo_code is not null
        and became_confirmed then
    update public.registrations
    set confirmation_email_last_requested_at = coalesce(
      confirmation_email_last_requested_at,
      now()
    )
    where id = new.id;

    insert into public.registration_notification_outbox (
      registration_id, kind, source, dedupe_key
    ) values
      (
        new.id,
        'delegate_confirmation',
        'demo_coupon',
        'registration:' || new.id::text || ':delegate:demo:v1'
      ),
      (
        new.id,
        'admin_registration',
        'demo_coupon',
        'registration:' || new.id::text || ':admin:demo:v1'
      )
    on conflict (dedupe_key) do nothing;
  end if;

  return new;
end
$$;

revoke all on function public.enqueue_registration_notifications_after_payment()
  from public, anon, authenticated;

comment on function public.confirm_complimentary_registration(uuid, uuid) is
  'Atomically confirms a server-reserved 100% managed coupon as a real complimentary registration.';
