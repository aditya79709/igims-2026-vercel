-- Server-only pricing support for the event builder and the temporary,
-- allowlisted zero-value demo flow. The browser never receives the demo code
-- or allowlist and cannot write either table directly.

alter table public.registrations
  add column if not exists refund_policy_accepted_at timestamptz;

comment on column public.registrations.refund_policy_accepted_at is
  'Server-recorded timestamp for the explicit refund-policy acceptance used by the 2026 builder.';

create table if not exists public.demo_coupon_attempts (
  fingerprint text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint demo_coupon_attempts_fingerprint_check
    check (fingerprint ~ '^[a-f0-9]{64}$'),
  constraint demo_coupon_attempts_attempts_check
    check (attempts between 0 and 100)
);

create index if not exists demo_coupon_attempts_updated_at_idx
  on public.demo_coupon_attempts (updated_at);

alter table public.demo_coupon_attempts enable row level security;
alter table public.demo_coupon_attempts force row level security;
revoke all privileges on table public.demo_coupon_attempts
  from public, anon, authenticated;
grant all privileges on table public.demo_coupon_attempts to service_role;

-- Atomically records a coupon decision using only an HMAC request
-- fingerprint. It never stores an email address or a submitted coupon. A
-- successful, eligible submission clears prior mistakes unless the caller is
-- already inside a temporary block.
create or replace function public.consume_demo_coupon_attempt(
  p_fingerprint text,
  p_success boolean,
  p_window_seconds integer default 900,
  p_max_attempts integer default 5
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  attempt_record public.demo_coupon_attempts%rowtype;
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

  insert into public.demo_coupon_attempts (fingerprint)
  values (p_fingerprint)
  on conflict (fingerprint) do nothing;

  select * into attempt_record
  from public.demo_coupon_attempts
  where fingerprint = p_fingerprint
  for update;

  if attempt_record.blocked_until is not null
     and attempt_record.blocked_until > now() then
    update public.demo_coupon_attempts
    set updated_at = now()
    where fingerprint = p_fingerprint;
    return false;
  end if;

  if p_success then
    delete from public.demo_coupon_attempts where fingerprint = p_fingerprint;
    return true;
  end if;

  next_attempts := case
    when attempt_record.window_started_at <= now() - window_length then 1
    else attempt_record.attempts + 1
  end;

  update public.demo_coupon_attempts
  set attempts = next_attempts,
      window_started_at = case
        when attempt_record.window_started_at <= now() - window_length then now()
        else attempt_record.window_started_at
      end,
      blocked_until = case
        when next_attempts >= maximum_attempts then now() + window_length
        else null
      end,
      updated_at = now()
  where fingerprint = p_fingerprint;

  return false;
end
$$;

revoke all on function public.consume_demo_coupon_attempt(text, boolean, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_demo_coupon_attempt(text, boolean, integer, integer)
  to service_role;

alter table public.registration_notification_outbox
  drop constraint if exists registration_notification_source_check;
alter table public.registration_notification_outbox
  add constraint registration_notification_source_check
  check (source in ('verified_payment', 'admin_cash', 'user_resend', 'demo_coupon'))
  not valid;
alter table public.registration_notification_outbox
  validate constraint registration_notification_source_check;

-- Preserve the verified-payment behaviour while adding a separate, explicit
-- demo source and dedupe namespace. A demo can never be mistaken for a paid
-- admission record because all three state markers are required.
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

drop trigger if exists registrations_enqueue_notifications
  on public.registrations;
create trigger registrations_enqueue_notifications
after update of payment_status, payment_method on public.registrations
for each row execute function public.enqueue_registration_notifications_after_payment();

drop trigger if exists registrations_enqueue_notifications_insert
  on public.registrations;
create trigger registrations_enqueue_notifications_insert
after insert on public.registrations
for each row execute function public.enqueue_registration_notifications_after_payment();

comment on table public.demo_coupon_attempts is
  'Server-only HMAC attempt ledger for the temporary allowlisted demo coupon; stores no coupon or identity data.';
comment on function public.consume_demo_coupon_attempt(text, boolean, integer, integer) is
  'Atomically rate-limits demo coupon attempts. Callable only with the service role.';
