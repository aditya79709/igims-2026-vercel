-- Additive staff identity system. Separate from Google accounts and organiser login.
create table public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,39}$'),
  display_name text not null check (length(display_name) between 2 and 100),
  password_hash text not null check (password_hash like 'scrypt$staff1$%'),
  credential_version integer not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.staff_sessions (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  staff_id uuid not null references public.staff_accounts(id),
  credential_version integer not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '8 hours')
);
create index staff_sessions_staff_idx on public.staff_sessions(staff_id);
create index staff_sessions_expiry_idx on public.staff_sessions(expires_at);
create table public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_accounts(id),
  event_key text not null check (length(event_key) between 3 and 160),
  event_name text not null check (length(event_name) between 1 and 200),
  gate text not null check (length(gate) between 1 and 60),
  unique(staff_id,event_key,gate)
);
create table public.staff_access_limits (
  fingerprint text primary key check (fingerprint ~ '^[a-f0-9]{64}$'),
  attempts integer not null default 1,
  window_started_at timestamptz not null default now()
);
create index staff_access_limits_expiry_idx on public.staff_access_limits(window_started_at);
alter table public.ticket_scan_logs alter column staff_user_id drop not null;
alter table public.ticket_scan_logs add column staff_account_id uuid references public.staff_accounts(id);
alter table public.ticket_scan_logs add constraint scan_exactly_one_staff
  check (num_nonnulls(staff_user_id,staff_account_id)=1);
create index ticket_scan_logs_account_time_idx on public.ticket_scan_logs(staff_account_id,scanned_at desc);
alter table public.admission_entitlements add column checked_in_staff_id uuid references public.staff_accounts(id);

alter table public.staff_accounts enable row level security;
alter table public.staff_accounts force row level security;
alter table public.staff_sessions enable row level security;
alter table public.staff_sessions force row level security;
alter table public.staff_assignments enable row level security;
alter table public.staff_assignments force row level security;
alter table public.staff_access_limits enable row level security;
alter table public.staff_access_limits force row level security;
revoke all on public.staff_accounts,public.staff_sessions,public.staff_assignments,public.staff_access_limits from public,anon,authenticated;
grant all on public.staff_accounts,public.staff_sessions,public.staff_assignments,public.staff_access_limits to service_role;

create function public.consume_staff_attempt(p_key text,p_max integer,p_seconds integer)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare n integer;
begin
  if p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_max not between 1 and 120
    or p_seconds not between 60 and 3600 then return false; end if;
  -- Bounded housekeeping, outside every active throttle window; skip locked rows.
  delete from staff_access_limits where fingerprint in (
    select fingerprint from staff_access_limits where window_started_at<clock_timestamp()-interval '1 day'
      order by window_started_at limit 50 for update skip locked
  );
  insert into staff_access_limits(fingerprint) values(p_key)
  on conflict(fingerprint) do update set
    attempts=case when staff_access_limits.window_started_at<clock_timestamp()-make_interval(secs=>p_seconds)
      then 1 else least(staff_access_limits.attempts+1,p_max+1) end,
    window_started_at=case when staff_access_limits.window_started_at<clock_timestamp()-make_interval(secs=>p_seconds)
      then clock_timestamp() else staff_access_limits.window_started_at end
  returning attempts into n;
  return n<=p_max;
end $$;

create function public.staff_login_record(p_username text) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
  select jsonb_build_object('id',id,'hash',password_hash,'active',active)
  from staff_accounts where username=p_username;
$$;
create function public.start_staff_session(p_staff uuid,p_expected_hash text,p_token_hash text)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare a staff_accounts;
begin
  select * into a from staff_accounts where id=p_staff for update;
  if not found or not a.active or a.password_hash<>p_expected_hash then return false; end if;
  -- One session per staff identity; signing in again revokes a shared/lost device.
  delete from staff_sessions where staff_id=p_staff;
  insert into staff_sessions(token_hash,staff_id,credential_version) values(p_token_hash,a.id,a.credential_version);
  insert into admin_audit_log(action,target_type,target_id,details)
    values('staff.login','session',a.id::text,jsonb_build_object('username',a.username));
  return true;
end $$;
create function public.validate_staff_session(p_hash text) returns uuid
language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid; a staff_accounts;
begin
  select staff_id into sid from staff_sessions where token_hash=p_hash;
  if sid is null then return null; end if;
  -- Account lock precedes session lock everywhere, including reset and disable.
  select * into a from staff_accounts where id=sid and active for share;
  if not found then return null; end if;
  update staff_sessions set last_seen_at=clock_timestamp() where token_hash=p_hash
    and credential_version=a.credential_version and expires_at>clock_timestamp()
    and last_seen_at>clock_timestamp()-interval '30 minutes' returning staff_id into sid;
  return sid;
end $$;
create function public.staff_password_context(p_hash text) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid; result jsonb;
begin
  sid:=validate_staff_session(p_hash);
  if sid is null then return null; end if;
  select jsonb_build_object('id',id,'username',username,'displayName',display_name,
    'assignments',(select coalesce(jsonb_agg(jsonb_build_object('eventKey',event_key,'eventName',event_name,
       'gate',gate,'role','scanner') order by event_key,gate),'[]'::jsonb) from staff_assignments where staff_id=sid))
  into result from staff_accounts where id=sid;
  return result;
end $$;
create function public.end_staff_session(p_hash text) returns void
language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid;
begin
  delete from staff_sessions where token_hash=p_hash returning staff_id into sid;
  if sid is not null then insert into admin_audit_log(action,target_type,target_id,details)
    values('staff.logout','session',sid::text,'{}'); end if;
end $$;

create function public.admin_manage_staff(p_actor text,p_action text,p_id uuid,p_values jsonb)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid:=p_id; a staff_accounts;
begin
  if p_actor is null or length(p_actor)>80 then raise exception 'invalid_actor'; end if;
  if p_action='create' then
    insert into staff_accounts(username,display_name,password_hash)
      values(p_values->>'username',p_values->>'displayName',p_values->>'hash') returning id into sid;
  else
    select * into a from staff_accounts where id=p_id for update;
    if not found then raise exception 'staff_not_found'; end if;
    if p_action='reset' then
      update staff_accounts set password_hash=p_values->>'hash',credential_version=credential_version+1,updated_at=now() where id=p_id;
      delete from staff_sessions where staff_id=p_id;
    elsif p_action='state' then
      update staff_accounts set active=(p_values->>'active')::boolean,credential_version=credential_version+1,updated_at=now() where id=p_id;
      delete from staff_sessions where staff_id=p_id;
    elsif p_action='assign' then
      if (select count(*) from staff_assignments where staff_id=p_id)>=30 then raise exception 'assignment_limit'; end if;
      insert into staff_assignments(staff_id,event_key,event_name,gate)
        values(p_id,p_values->>'eventKey',p_values->>'eventName',p_values->>'gate')
        on conflict(staff_id,event_key,gate) do nothing;
    elsif p_action='unassign' then
      delete from staff_assignments where staff_id=p_id and event_key=p_values->>'eventKey' and gate=p_values->>'gate';
    else raise exception 'invalid_staff_action'; end if;
  end if;
  -- Same transaction as mutation. Passwords, tokens and their hashes are never audited.
  insert into admin_audit_log(action,target_type,target_id,details)
    values('staff.'||p_action,'session',sid::text,jsonb_build_object('actorSession',p_actor,
      'eventKey',p_values->>'eventKey','gate',p_values->>'gate'));
  return sid;
end $$;
create function public.admin_staff_page(p_page integer,p_query text) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
  with filtered as (select id,username,display_name,active,created_at from staff_accounts
    where username ilike '%'||left(coalesce(p_query,''),80)||'%' or display_name ilike '%'||left(coalesce(p_query,''),80)||'%'),
  page as (select * from filtered order by created_at desc,id limit 25 offset (greatest(1,least(p_page,40000))-1)*25)
  select jsonb_build_object('total',(select count(*) from filtered),'records',coalesce(jsonb_agg(
    to_jsonb(page)||jsonb_build_object('assignments',(select coalesce(jsonb_agg(jsonb_build_object('eventKey',event_key,
      'eventName',event_name,'gate',gate,'role','scanner') order by event_key,gate),'[]'::jsonb)
      from staff_assignments where staff_id=page.id))), '[]'::jsonb)) from page;
$$;
create function public.admin_scan_page(p_page integer,p_event text) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
  with logs as (select * from ticket_scan_logs where coalesce(p_event,'')='' or event_key=p_event),
  page as (select id,entitlement_id,staff_account_id,staff_user_id,event_key,gate,result,scanned_at
    from logs order by scanned_at desc,id limit 25 offset (greatest(1,least(p_page,40000))-1)*25)
  select jsonb_build_object('total',(select count(*) from logs),'accepted',(select count(*) from logs where result='accepted'),
    'records',coalesce(jsonb_agg(to_jsonb(page)||jsonb_build_object('staffName',(select display_name from staff_accounts where id=page.staff_account_id),
      'delegateId',(select r.delegate_id from admission_entitlements e join registrations r on r.id=e.registration_id where e.id=page.entitlement_id))), '[]'::jsonb)) from page;
$$;

create function public.redeem_staff_admission(p_session_hash text,p_event text,p_gate text,p_token uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid; r registrations; ticket admission_entitlements;
  outcome text; details jsonb:='{}'::jsonb;
begin
  sid:=validate_staff_session(p_session_hash);
  if sid is null then return jsonb_build_object('result','unauthorized'); end if;
  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_event is null or length(p_event) not between 3 and 160
    or p_gate is null or length(p_gate) not between 1 and 60 then raise exception 'invalid_scan_request'; end if;
  if not consume_staff_attempt(encode(sha256(convert_to('scan:'||sid::text,'UTF8')),'hex'),60,60)
    then return jsonb_build_object('result','rate_limited'); end if;
  perform 1 from staff_assignments where staff_id=sid and event_key=p_event and gate=p_gate for share;
  if not found then outcome:='unauthorized';
  elsif p_token is null then outcome:='invalid_qr';
  else
    select * into r from registrations where pass_token=p_token for update;
    if not found then outcome:='ticket_not_found';
    elsif r.payment_status in ('cancelled','refunded') then outcome:='revoked';
    elsif r.payment_status<>'paid' then outcome:='unapproved';
    elsif r.group_size<>1 then outcome:='identity_required';
    else
      perform issue_registration_admissions(r.id);
      select * into ticket from admission_entitlements where registration_id=r.id and event_key=p_event for update;
      if not found then outcome:='wrong_event';
      elsif ticket.status='revoked' then outcome:='revoked';
      elsif ticket.expires_at<=now() then outcome:='expired';
      else
        update admission_entitlements set status='used',checked_in_at=now(),checked_in_staff_id=sid,checked_in_gate=p_gate
          where id=ticket.id and status='issued' and checked_in_at is null and expires_at>now() returning * into ticket;
        if found then outcome:='accepted'; else
          outcome:='already_used';
          select * into ticket from admission_entitlements where registration_id=r.id and event_key=p_event;
        end if;
        details:=jsonb_build_object('fullName',r.full_name,'delegateId',r.delegate_id,'college',r.college,
          'eventName',ticket.event_name,'checkedInAt',ticket.checked_in_at,'gate',ticket.checked_in_gate,
          'selectedEvents',r.selected_events,'delegatePassIncluded',r.delegate_pass_included);
      end if;
    end if;
  end if;
  insert into ticket_scan_logs(entitlement_id,staff_account_id,event_key,gate,result,qr_hash)
    values(ticket.id,sid,p_event,p_gate,outcome,p_hash);
  return jsonb_build_object('result',outcome,'details',details);
end $$;

revoke all on function public.consume_staff_attempt(text,integer,integer),public.staff_login_record(text),
 public.start_staff_session(uuid,text,text),public.validate_staff_session(text),public.staff_password_context(text),
 public.end_staff_session(text),public.admin_manage_staff(text,text,uuid,jsonb),public.admin_staff_page(integer,text),
 public.admin_scan_page(integer,text),public.redeem_staff_admission(text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.consume_staff_attempt(text,integer,integer),public.staff_login_record(text),
 public.start_staff_session(uuid,text,text),public.validate_staff_session(text),public.staff_password_context(text),
 public.end_staff_session(text),public.admin_manage_staff(text,text,uuid,jsonb),public.admin_staff_page(integer,text),
 public.admin_scan_page(integer,text),public.redeem_staff_admission(text,text,text,uuid,text) to service_role;
