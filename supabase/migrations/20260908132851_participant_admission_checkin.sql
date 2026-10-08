-- Local candidate only. Do not apply until the organiser approves entry policy.
-- Existing gen_random_uuid() pass_token remains the bearer credential. Never
-- derive it from Delegate ID or personal data, and never expose it in scan logs.
create table public.event_staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null check (length(event_key) between 3 and 160),
  event_name text not null check (length(event_name) between 1 and 200),
  gate text not null check (length(gate) between 1 and 60),
  role text not null default 'scanner' check (role in ('scanner','supervisor','admin')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,event_key,gate)
);
create table public.admission_entitlements (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete restrict,
  owner_id uuid references public.profiles(id) on delete restrict,
  event_key text not null check (length(event_key) between 3 and 160),
  event_name text not null,
  status text not null default 'issued' check (status in ('issued','used','revoked')),
  expires_at timestamptz not null,
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users(id),
  checked_in_gate text,
  created_at timestamptz not null default now(),
  unique(registration_id,event_key),
  check ((status <> 'used' or checked_in_at is not null)
    and (status <> 'issued' or checked_in_at is null))
);
create index admission_entitlements_event_status_idx on public.admission_entitlements(event_key,status);
create index admission_entitlements_owner_idx on public.admission_entitlements(owner_id);
create table public.ticket_scan_logs (
  id uuid primary key default gen_random_uuid(),
  entitlement_id uuid references public.admission_entitlements(id) on delete restrict,
  staff_user_id uuid not null references auth.users(id),
  event_key text not null,
  gate text not null,
  result text not null check (result in ('accepted','already_used','invalid_qr','expired','revoked','wrong_event','ticket_not_found','unauthorized','unapproved','identity_required','rate_limited')),
  qr_hash text not null check (qr_hash ~ '^[0-9a-f]{64}$'),
  scanned_at timestamptz not null default now()
);
create index ticket_scan_logs_staff_time_idx on public.ticket_scan_logs(staff_user_id,scanned_at desc);
create index ticket_scan_logs_entitlement_idx on public.ticket_scan_logs(entitlement_id);
create index ticket_scan_logs_event_time_idx on public.ticket_scan_logs(event_key,scanned_at desc);
create table public.staff_scan_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts between 0 and 61)
);
alter table public.staff_scan_limits enable row level security;
alter table public.staff_scan_limits force row level security;
revoke all on public.staff_scan_limits from public,anon,authenticated;
grant all on public.staff_scan_limits to service_role;
alter table public.event_staff enable row level security;
alter table public.event_staff force row level security;
alter table public.admission_entitlements enable row level security;
alter table public.admission_entitlements force row level security;
alter table public.ticket_scan_logs enable row level security;
alter table public.ticket_scan_logs force row level security;
revoke all on public.event_staff,public.admission_entitlements,public.ticket_scan_logs from public,anon,authenticated;
grant all on public.event_staff,public.admission_entitlements,public.ticket_scan_logs to service_role;
grant select on public.admission_entitlements to authenticated;
create policy admission_owner_read on public.admission_entitlements for select to authenticated using (
  owner_id=(select auth.uid())
);

-- Issuance is server-only and idempotent. Do not guess dates for other editions.
-- Ambiguous legacy event strings are deliberately excluded until mapped by an organiser.
create function public.issue_registration_admissions(p_registration_id uuid)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare r public.registrations; e jsonb; day_date date;
begin
  select * into r from public.registrations where id=p_registration_id for update;
  if not found or r.payment_status <> 'paid' or r.group_size <> 1
    or r.fest_edition not in ('2026','CEREBREXIA 2026') then return; end if;
  if r.delegate_pass_included then
    foreach day_date in array array[date '2026-12-18',date '2026-12-19',date '2026-12-20'] loop
      insert into public.admission_entitlements(registration_id,owner_id,event_key,event_name,expires_at)
      values(r.id,r.user_id,'day:'||day_date::text,'Festival day / '||day_date::text,
        ((day_date+1)::timestamp + interval '5 hours') at time zone 'Asia/Kolkata')
      on conflict(registration_id,event_key) do nothing;
    end loop;
  end if;
  for e in select value from jsonb_array_elements(
    case when jsonb_typeof(r.selected_events)='array' then r.selected_events else '[]'::jsonb end) loop
    if jsonb_typeof(e)='object' and length(e->>'id') between 1 and 150 and length(e->>'name') between 1 and 200 then
      insert into public.admission_entitlements(registration_id,owner_id,event_key,event_name,expires_at)
      values(r.id,r.user_id,'event:'||(e->>'id'),e->>'name','2026-12-21 05:00:00+05:30')
      on conflict(registration_id,event_key) do nothing;
    end if;
  end loop;
end $$;
revoke all on function public.issue_registration_admissions(uuid) from public,anon,authenticated;
grant execute on function public.issue_registration_admissions(uuid) to service_role;

create function public.registration_admissions_trigger()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  if new.payment_status='paid' then perform public.issue_registration_admissions(new.id); end if;
  if new.payment_status in ('cancelled','refunded') then
    update public.admission_entitlements set status='revoked' where registration_id=new.id;
  end if;
  return new;
end $$;
revoke all on function public.registration_admissions_trigger() from public,anon,authenticated;
grant execute on function public.registration_admissions_trigger() to service_role;
create trigger registration_admissions_after_confirmation after insert or update of payment_status
  on public.registrations for each row execute function public.registration_admissions_trigger();

-- All checks, the conditional consumption and audit insertion share one transaction.
-- Lock registration FIRST: cancellation/refund cannot race a successful check-in.
create function public.redeem_admission(p_staff uuid,p_event text,p_gate text,p_token uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare r public.registrations; ticket public.admission_entitlements;
  outcome text; details jsonb := '{}'::jsonb; attempts_now integer;
begin
  if p_hash !~ '^[0-9a-f]{64}$' or length(p_event) not between 3 and 160
    or length(p_gate) not between 1 and 60 then raise exception 'invalid_scan_request'; end if;
  insert into public.staff_scan_limits(user_id,attempts) values(p_staff,1)
  on conflict(user_id) do update set
    attempts=case when staff_scan_limits.window_started_at <= clock_timestamp()-interval '60 seconds'
      then 1 else least(staff_scan_limits.attempts+1,61) end,
    window_started_at=case when staff_scan_limits.window_started_at <= clock_timestamp()-interval '60 seconds'
      then clock_timestamp() else staff_scan_limits.window_started_at end
  returning attempts into attempts_now;
  if attempts_now>60 then return jsonb_build_object('result','rate_limited'); end if;
  perform 1 from public.event_staff where user_id=p_staff and event_key=p_event
    and gate=p_gate and active for share;
  if not found then outcome := 'unauthorized';
  else
    if p_token is null then outcome := 'invalid_qr';
    else
      select * into r from public.registrations where pass_token=p_token for update;
      if not found then outcome := 'ticket_not_found';
      elsif r.payment_status in ('cancelled','refunded') then outcome := 'revoked';
      elsif r.payment_status <> 'paid' then outcome := 'unapproved';
      elsif r.group_size <> 1 then outcome := 'identity_required';
      else
        -- Safely backfill old confirmed single-person registrations on first scan.
        perform public.issue_registration_admissions(r.id);
        select * into ticket from public.admission_entitlements
          where registration_id=r.id and event_key=p_event for update;
        if not found then outcome := 'wrong_event';
        elsif ticket.status='revoked' then outcome := 'revoked';
        elsif ticket.expires_at <= now() then outcome := 'expired';
        else
          update public.admission_entitlements set status='used',checked_in_at=now(),
            checked_in_by=p_staff,checked_in_gate=p_gate
            where id=ticket.id and event_key=p_event and status='issued'
              and checked_in_at is null and expires_at>now() returning * into ticket;
          if found then outcome := 'accepted';
          else
            outcome := 'already_used';
            select * into ticket from public.admission_entitlements
              where registration_id=r.id and event_key=p_event;
          end if;
          details := jsonb_build_object('fullName',r.full_name,'delegateId',r.delegate_id,
            'college',r.college,'eventName',ticket.event_name,'checkedInAt',ticket.checked_in_at,
            'gate',ticket.checked_in_gate,'selectedEvents',r.selected_events,
            'delegatePassIncluded',r.delegate_pass_included);
        end if;
      end if;
    end if;
  end if;
  insert into public.ticket_scan_logs(entitlement_id,staff_user_id,event_key,gate,result,qr_hash)
    values(ticket.id,p_staff,p_event,p_gate,outcome,p_hash);
  return jsonb_build_object('result',outcome,'details',details);
end $$;
revoke all on function public.redeem_admission(uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.redeem_admission(uuid,text,text,uuid,text) to service_role;

create function public.staff_admission_context(p_staff uuid) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('eventKey',event_key,'eventName',event_name,
    'gate',gate,'role',role) order by event_key,gate),'[]'::jsonb)
  from public.event_staff where user_id=p_staff and active;
$$;
revoke all on function public.staff_admission_context(uuid) from public,anon,authenticated;
grant execute on function public.staff_admission_context(uuid) to service_role;
