begin;

alter table public.registration_notification_outbox
  add column if not exists delivery_state text not null default 'untracked'
    check (delivery_state in ('untracked','sent','delivery_delayed','delivered','failed','suppressed','bounced','complained')),
  add column if not exists delivery_event_at timestamptz,
  add column if not exists provider_first_attempt_at timestamptz;

-- No email addresses, message bodies, API secrets or QR tokens in this event log.
create table if not exists public.email_delivery_receipts (
  event_id text primary key check (length(event_id) between 1 and 128),
  provider_message_id text not null check (length(provider_message_id) between 1 and 128),
  event_type text not null check (event_type in ('sent','delivery_delayed','delivered','failed','suppressed','bounced','complained')),
  event_created_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index if not exists email_delivery_receipts_message_idx on public.email_delivery_receipts(provider_message_id, event_created_at desc);
create index if not exists notification_provider_message_idx on public.registration_notification_outbox(provider_message_id) where provider_message_id is not null;
alter table public.email_delivery_receipts enable row level security;
alter table public.email_delivery_receipts force row level security;
revoke all on table public.email_delivery_receipts from public, anon, authenticated;
grant select, insert on public.email_delivery_receipts to service_role;

-- Terminal rejection/spam signals take precedence; delayed or sent replays must
-- never turn a delivered/bounced message back into a lower-confidence state.
create or replace function public.email_delivery_priority(p_state text)
returns integer language sql immutable security invoker set search_path = '' as $$
  select case p_state when 'complained' then 7 when 'bounced' then 6 when 'suppressed' then 5
    when 'failed' then 4 when 'delivered' then 3 when 'delivery_delayed' then 2 when 'sent' then 1 else 0 end;
$$;

create or replace function public.sync_email_delivery_receipt(p_message_id text)
returns void language sql security invoker set search_path = '' as $$
  update public.registration_notification_outbox n
  set delivery_state = e.event_type, delivery_event_at = e.event_created_at
  from (
    select event_type, event_created_at from public.email_delivery_receipts
    where provider_message_id = p_message_id
    order by public.email_delivery_priority(event_type) desc, event_created_at desc, event_id desc limit 1
  ) e
  where n.provider_message_id = p_message_id
    and (public.email_delivery_priority(e.event_type) > public.email_delivery_priority(n.delivery_state)
      or (e.event_type = n.delivery_state and (n.delivery_event_at is null or e.event_created_at > n.delivery_event_at)));
$$;

create or replace function public.record_email_delivery_receipt(
  p_event_id text, p_message_id text, p_event_type text, p_created_at timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_created_at is null or p_created_at > now() + interval '5 minutes' then
    raise exception 'invalid_delivery_timestamp';
  end if;
  insert into public.email_delivery_receipts(event_id, provider_message_id, event_type, event_created_at)
    values (p_event_id, p_message_id, p_event_type, p_created_at)
    on conflict (event_id) do nothing;
  perform public.sync_email_delivery_receipt(p_message_id);
end;
$$;

-- A provider can call the webhook before the sender stores its message ID.
-- Keep the receipt, and reconcile it as soon as that ID is committed.
create or replace function public.match_pending_email_receipts()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.provider_message_id is not null then
    perform public.sync_email_delivery_receipt(new.provider_message_id);
  end if;
  return new;
end;
$$;
drop trigger if exists match_pending_email_receipts on public.registration_notification_outbox;
create trigger match_pending_email_receipts
  after insert or update of provider_message_id on public.registration_notification_outbox
  for each row execute function public.match_pending_email_receipts();

revoke all on function public.email_delivery_priority(text) from public, anon, authenticated;
revoke all on function public.sync_email_delivery_receipt(text) from public, anon, authenticated;
revoke all on function public.record_email_delivery_receipt(text,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.match_pending_email_receipts() from public, anon, authenticated;
grant execute on function public.email_delivery_priority(text) to service_role;
grant execute on function public.sync_email_delivery_receipt(text) to service_role;
grant execute on function public.record_email_delivery_receipt(text,text,text,timestamptz) to service_role;
grant execute on function public.match_pending_email_receipts() to service_role;
commit;
