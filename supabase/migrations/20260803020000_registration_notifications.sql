-- Durable, server-only registration confirmation and notification delivery.
-- Payment state remains authoritative: notification jobs are created only when
-- a registration becomes paid, and pending work is cancelled after a refund.

alter table public.registrations
  add column if not exists confirmation_email_last_requested_at timestamptz;

create table if not exists public.registration_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  kind text not null,
  source text not null,
  dedupe_key text not null,
  status text not null default 'pending',
  attempt_count integer not null default 0,
  max_attempts integer not null default 5,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  processing_token uuid,
  provider text not null default 'resend',
  provider_message_id text,
  last_error text,
  delivery_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint registration_notification_kind_check
    check (kind in ('delegate_confirmation', 'admin_registration')),
  constraint registration_notification_source_check
    check (source in ('verified_payment', 'admin_cash', 'user_resend')),
  constraint registration_notification_status_check
    check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  constraint registration_notification_attempt_check
    check (attempt_count >= 0 and max_attempts between 1 and 20),
  constraint registration_notification_provider_check
    check (provider = 'resend'),
  constraint registration_notification_error_check
    check (last_error is null or char_length(last_error) <= 1000),
  constraint registration_notification_dedupe_key_unique unique (dedupe_key)
);

create index if not exists registration_notification_due_idx
  on public.registration_notification_outbox (next_attempt_at, created_at)
  where status in ('pending', 'failed');
create index if not exists registration_notification_registration_idx
  on public.registration_notification_outbox (registration_id, created_at desc);

drop trigger if exists registration_notification_set_updated_at
  on public.registration_notification_outbox;
create trigger registration_notification_set_updated_at
before update on public.registration_notification_outbox
for each row execute function public.set_registration_updated_at();

alter table public.registration_notification_outbox enable row level security;
alter table public.registration_notification_outbox force row level security;
revoke all privileges on table public.registration_notification_outbox
  from public, anon, authenticated;
grant all privileges on table public.registration_notification_outbox to service_role;

create or replace function public.enqueue_registration_notifications_after_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  notification_source text;
begin
  if new.payment_status = 'paid'
     and old.payment_status is distinct from new.payment_status then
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
  elsif new.payment_status = 'refunded'
        and old.payment_status is distinct from new.payment_status then
    update public.registration_notification_outbox
    set status = 'cancelled',
        processing_token = null,
        locked_at = null,
        last_error = 'Registration refunded; delivery cancelled.'
    where registration_id = new.id
      and status in ('pending', 'processing', 'failed');
  end if;

  return new;
end
$$;

revoke all on function public.enqueue_registration_notifications_after_payment()
  from public, anon, authenticated;

drop trigger if exists registrations_enqueue_notifications
  on public.registrations;
create trigger registrations_enqueue_notifications
after update of payment_status on public.registrations
for each row execute function public.enqueue_registration_notifications_after_payment();

-- Repairs missing original jobs for an already-paid registration without ever
-- creating duplicates. This also handles a harmless repeated payment webhook.
create or replace function public.ensure_registration_notification_jobs(
  p_registration_id uuid
)
returns setof uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  registration_record public.registrations%rowtype;
  notification_source text;
begin
  select * into registration_record
  from public.registrations
  where id = p_registration_id;

  if not found or registration_record.payment_status <> 'paid' then
    return;
  end if;

  notification_source := case
    when registration_record.payment_method = 'cash' then 'admin_cash'
    else 'verified_payment'
  end;

  return query
  insert into public.registration_notification_outbox (
    registration_id, kind, source, dedupe_key
  ) values
    (
      registration_record.id,
      'delegate_confirmation',
      notification_source,
      'registration:' || registration_record.id::text || ':delegate:v1'
    ),
    (
      registration_record.id,
      'admin_registration',
      notification_source,
      'registration:' || registration_record.id::text || ':admin:v1'
    )
  on conflict (dedupe_key) do nothing
  returning id;
end
$$;

revoke all on function public.ensure_registration_notification_jobs(uuid)
  from public, anon, authenticated;
grant execute on function public.ensure_registration_notification_jobs(uuid)
  to service_role;

-- Atomically enforces the user resend cooldown and creates a new delivery job.
-- The pass token and Delegate ID stay unchanged because they live on the
-- registration, never on an email job.
create or replace function public.request_delegate_confirmation_resend(
  p_user_id uuid,
  p_fest_edition text default '2026'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  registration_record public.registrations%rowtype;
  job_id uuid;
begin
  select * into registration_record
  from public.registrations
  where user_id = p_user_id
    and fest_edition = p_fest_edition
  for update;

  if not found or registration_record.payment_status <> 'paid' then
    raise exception 'confirmation_resend_not_available';
  end if;

  if registration_record.confirmation_email_last_requested_at is not null
     and registration_record.confirmation_email_last_requested_at > now() - interval '10 minutes' then
    raise exception 'confirmation_resend_rate_limited';
  end if;

  update public.registrations
  set confirmation_email_last_requested_at = now()
  where id = registration_record.id;

  insert into public.registration_notification_outbox (
    registration_id,
    kind,
    source,
    dedupe_key
  ) values (
    registration_record.id,
    'delegate_confirmation',
    'user_resend',
    'registration:' || registration_record.id::text || ':delegate:resend:' || gen_random_uuid()::text
  )
  returning id into job_id;

  return job_id;
end
$$;

revoke all on function public.request_delegate_confirmation_resend(uuid, text)
  from public, anon, authenticated;
grant execute on function public.request_delegate_confirmation_resend(uuid, text)
  to service_role;

-- Claims due work with SKIP LOCKED so webhook, resend and cron workers can run
-- concurrently. A crashed processing job is reclaimed after ten minutes.
create or replace function public.claim_registration_notification_jobs(
  p_processing_token uuid,
  p_limit integer default 10,
  p_registration_id uuid default null,
  p_job_id uuid default null
)
returns setof public.registration_notification_outbox
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.registration_notification_outbox
  set status = 'failed',
      processing_token = null,
      locked_at = null,
      next_attempt_at = now(),
      last_error = coalesce(last_error, 'Delivery worker timed out; retrying.')
  where status = 'processing'
    and locked_at < now() - interval '10 minutes';

  return query
  with candidates as (
    select id
    from public.registration_notification_outbox
    where status in ('pending', 'failed')
      and next_attempt_at <= now()
      and attempt_count < max_attempts
      and (p_registration_id is null or registration_id = p_registration_id)
      and (p_job_id is null or id = p_job_id)
    order by created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 10), 50))
  )
  update public.registration_notification_outbox as jobs
  set status = 'processing',
      attempt_count = jobs.attempt_count + 1,
      processing_token = p_processing_token,
      locked_at = now(),
      last_error = null
  from candidates
  where jobs.id = candidates.id
  returning jobs.*;
end
$$;

revoke all on function public.claim_registration_notification_jobs(uuid, integer, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.claim_registration_notification_jobs(uuid, integer, uuid, uuid)
  to service_role;

comment on table public.registration_notification_outbox is
  'Server-only durable email outbox. Payload snapshots can contain personal data and must never be browser-readable.';
comment on column public.registration_notification_outbox.dedupe_key is
  'Stable provider idempotency key for one logical delivery; repeated payment webhooks reuse the same key.';
comment on column public.registrations.confirmation_email_last_requested_at is
  'Server-managed rate-limit timestamp for confirmation email resends.';
