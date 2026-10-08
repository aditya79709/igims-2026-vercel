-- One authenticated account may securely manage several separately confirmed
-- passes. Each checkout keeps its own idempotent browser booking intent,
-- Delegate ID, payment reference, QR token and notification jobs.

alter table public.registrations
  add column if not exists booking_intent_id uuid;

drop index if exists public.registrations_user_edition_unique;

create unique index if not exists registrations_user_edition_intent_unique
  on public.registrations (user_id, fest_edition, booking_intent_id)
  where user_id is not null and booking_intent_id is not null;

create index if not exists registrations_user_edition_created_idx
  on public.registrations (user_id, fest_edition, created_at desc)
  where user_id is not null;

comment on column public.registrations.booking_intent_id is
  'Random per-checkout idempotency key. Repeated submits reuse one registration while a new intent creates a separate pass.';

-- The original resend RPC assumed one registration per account. Target the
-- authenticated account's exact Delegate ID now that an account can own many.
drop function if exists public.request_delegate_confirmation_resend(uuid, text);

create or replace function public.request_delegate_confirmation_resend(
  p_user_id uuid,
  p_delegate_id text,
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
    and delegate_id = p_delegate_id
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

revoke all on function public.request_delegate_confirmation_resend(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.request_delegate_confirmation_resend(uuid, text, text)
  to service_role;
