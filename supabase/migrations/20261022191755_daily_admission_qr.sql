-- Daily entry uses a server clock sampled AFTER row locks, never browser time.
-- Existing tokens, payment rules, row locks and historical admissions are preserved.
create function public.admission_clock() returns timestamptz
language sql volatile security invoker set search_path=public,pg_temp as $$
  select clock_timestamp();
$$;
create function public.admission_day_matches(p_event text,p_at timestamptz) returns boolean
language sql immutable security invoker set search_path=public,pg_temp as $$
  select case when left(p_event,4)='day:' then
    p_event in ('day:2026-12-18','day:2026-12-19','day:2026-12-20')
    and p_event='day:'||to_char(p_at at time zone 'Asia/Kolkata','YYYY-MM-DD')
  else true end;
$$;
revoke all on function public.admission_clock(),public.admission_day_matches(text,timestamptz) from public,anon,authenticated;
grant execute on function public.admission_clock(),public.admission_day_matches(text,timestamptz) to service_role;
alter table public.ticket_scan_logs drop constraint ticket_scan_logs_result_check;
alter table public.ticket_scan_logs add constraint ticket_scan_logs_result_check check
(result in ('accepted','already_used','invalid_qr','expired','revoked','wrong_event','ticket_not_found','unauthorized','unapproved','identity_required','rate_limited','not_valid_today'));

create or replace function public.redeem_admission(p_staff uuid,p_event text,p_gate text,p_token uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare r public.registrations; ticket public.admission_entitlements;
  outcome text; scan_time timestamptz; details jsonb := '{}'::jsonb; attempts_now integer;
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
        scan_time := public.admission_clock();
        if not found then outcome := 'wrong_event';
        elsif ticket.status='revoked' then outcome := 'revoked';
        elsif not public.admission_day_matches(p_event,scan_time) then outcome := 'not_valid_today';
        elsif ticket.expires_at <= scan_time then outcome := 'expired';
        else
          update public.admission_entitlements set status='used',checked_in_at=scan_time,
            checked_in_by=p_staff,checked_in_gate=p_gate
            where id=ticket.id and event_key=p_event and status='issued'
              and checked_in_at is null and expires_at>scan_time returning * into ticket;
          if found then outcome := 'accepted';
          else
            outcome := 'already_used';
            select * into ticket from public.admission_entitlements
              where registration_id=r.id and event_key=p_event;
          end if;
          details := jsonb_build_object('fullName',r.full_name,'delegateId',r.delegate_id,
            'college',r.college,'eventName',ticket.event_name,'checkedInAt',ticket.checked_in_at,
            'gate',ticket.checked_in_gate,'checkedInBy',coalesce((select display_name from public.staff_accounts where id=ticket.checked_in_staff_id),(select full_name from public.profiles where id=ticket.checked_in_by),'Staff record unavailable'),'selectedEvents',r.selected_events,
            'delegatePassIncluded',r.delegate_pass_included);
        end if;
      end if;
    end if;
  end if;
  insert into public.ticket_scan_logs(entitlement_id,staff_user_id,event_key,gate,result,qr_hash,scanned_at)
    values(ticket.id,p_staff,p_event,p_gate,outcome,p_hash,coalesce(scan_time,public.admission_clock()));
  return jsonb_build_object('result',outcome,'details',details);
end $$;

create or replace function public.redeem_single_staff_admission(p_session_hash text,p_event text,p_gate text,p_token uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid; r registrations; ticket admission_entitlements;
  outcome text; scan_time timestamptz; details jsonb:='{}'::jsonb;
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
      scan_time := public.admission_clock();
      if not found then outcome:='wrong_event';
      elsif ticket.status='revoked' then outcome:='revoked';
      elsif not public.admission_day_matches(p_event,scan_time) then outcome := 'not_valid_today';
      elsif ticket.expires_at<=scan_time then outcome:='expired';
      else
        update admission_entitlements set status='used',checked_in_at=scan_time,checked_in_staff_id=sid,checked_in_gate=p_gate
          where id=ticket.id and status='issued' and checked_in_at is null and expires_at>scan_time returning * into ticket;
        if found then outcome:='accepted'; else
          outcome:='already_used';
          select * into ticket from admission_entitlements where registration_id=r.id and event_key=p_event;
        end if;
        details:=jsonb_build_object('fullName',r.full_name,'delegateId',r.delegate_id,'college',r.college,
          'eventName',ticket.event_name,'checkedInAt',ticket.checked_in_at,'gate',ticket.checked_in_gate,'checkedInBy',coalesce((select display_name from public.staff_accounts where id=ticket.checked_in_staff_id),(select full_name from public.profiles where id=ticket.checked_in_by),'Staff record unavailable'),
          'selectedEvents',r.selected_events,'delegatePassIncluded',r.delegate_pass_included);
      end if;
    end if;
  end if;
  insert into ticket_scan_logs(entitlement_id,staff_account_id,event_key,gate,result,qr_hash,scanned_at)
    values(ticket.id,sid,p_event,p_gate,outcome,p_hash,coalesce(scan_time,public.admission_clock()));
  return jsonb_build_object('result',outcome,'details',details);
end $$;


create or replace function public.redeem_staff_admission(p_session_hash text,p_event text,p_gate text,p_token uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid; rid uuid; r registrations; m group_pass_members; ticket member_admissions; outcome text; scan_time timestamptz; details jsonb:='{}'::jsonb;
begin
  select registration_id into rid from group_pass_members where pass_token=p_token;
  if rid is null then return redeem_single_staff_admission(p_session_hash,p_event,p_gate,p_token,p_hash); end if;
  sid:=validate_staff_session(p_session_hash);
  if sid is null then return jsonb_build_object('result','unauthorized'); end if;
  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_event is null or length(p_event) not between 3 and 160
    or p_gate is null or length(p_gate) not between 1 and 60 then raise exception 'invalid_scan_request'; end if;
  if not consume_staff_attempt(encode(sha256(convert_to('scan:'||sid::text,'UTF8')),'hex'),60,60) then return jsonb_build_object('result','rate_limited'); end if;
  perform 1 from staff_assignments where staff_id=sid and event_key=p_event and gate=p_gate for share;
  if not found then outcome:='unauthorized';
  else
    select * into r from registrations where id=rid for update;
    select * into m from group_pass_members where registration_id=rid and pass_token=p_token for update;
    if not found then outcome:='ticket_not_found';
    elsif r.payment_status in ('refunded','cancelled') or m.status='revoked' then outcome:='revoked';
    elsif r.payment_status<>'paid' or m.status<>'approved' then outcome:='unapproved';
    else
      select * into ticket from member_admissions where member_id=m.id and event_key=p_event for update;
      scan_time := public.admission_clock();
      if not found then outcome:='wrong_event';
      elsif ticket.status='revoked' then outcome:='revoked';
      elsif not public.admission_day_matches(p_event,scan_time) then outcome := 'not_valid_today';
      elsif ticket.expires_at<=scan_time then outcome:='expired';
      else
        if ticket.status='used' then outcome:='already_used';
        else
          update member_admissions set status='used',checked_in_at=scan_time,checked_in_staff_id=sid,checked_in_gate=p_gate
            where id=ticket.id and status='issued' and checked_in_at is null returning * into ticket;
          outcome:='accepted';
        end if;
        details:=jsonb_build_object('fullName',m.full_name,'delegateId',m.delegate_id,'college',m.college,
          'eventName',ticket.event_name,'checkedInAt',ticket.checked_in_at,'gate',ticket.checked_in_gate,'checkedInBy',coalesce((select display_name from public.staff_accounts where id=ticket.checked_in_staff_id),'Staff record unavailable'),
          'selectedEvents',r.selected_events,'delegatePassIncluded',r.delegate_pass_included);
      end if;
    end if;
  end if;
  insert into ticket_scan_logs(member_admission_id,staff_account_id,event_key,gate,result,qr_hash,scanned_at)
    values(ticket.id,sid,p_event,p_gate,outcome,p_hash,coalesce(scan_time,public.admission_clock()));
  return jsonb_build_object('result',outcome,'details',details);
end $$;

-- Owner-only projection. Possession of a QR or delegate ID alone is not ownership.
-- Older paid passes may predate automatic issuance. Add missing entitlements only;
-- the existing issuer locks each registration and never resets an existing entry.
select public.issue_registration_admissions(id) from public.registrations
where payment_status='paid' and group_size=1 and fest_edition in ('2026','CEREBREXIA 2026');

create function public.pass_admission_days(p_owner uuid,p_delegate text) returns jsonb
language sql volatile security invoker set search_path=public,pg_temp as $$
  with scan_clock as (select public.admission_clock() as instant),
  owned as (
    select r.id registration_id,null::uuid member_id,r.payment_status,'approved'::text member_status
      from registrations r where r.user_id=p_owner and r.delegate_id=p_delegate and r.group_size=1
    union all
    select r.id,m.id,r.payment_status,m.status from group_pass_members m
      join registrations r on r.id=m.registration_id where r.user_id=p_owner and m.delegate_id=p_delegate
  ), entries as (
    select e.event_key,e.status,e.expires_at,e.checked_in_at,e.checked_in_gate,o.payment_status,o.member_status
      from owned o join admission_entitlements e on e.registration_id=o.registration_id where o.member_id is null
    union all
    select e.event_key,e.status,e.expires_at,e.checked_in_at,e.checked_in_gate,o.payment_status,o.member_status
      from owned o join member_admissions e on e.member_id=o.member_id
  )
  select case when exists(select 1 from owned) then jsonb_build_object('serverNow',instant,'days',
    coalesce((select jsonb_agg(jsonb_build_object(
      'date',substring(event_key from 5),
      'status',case when payment_status<>'paid' or member_status<>'approved' or status='revoked' then 'revoked'
        when status='used' then 'checked_in'
        when substring(event_key from 5) < to_char(instant at time zone 'Asia/Kolkata','YYYY-MM-DD') or expires_at<=instant then 'expired'
        when public.admission_day_matches(event_key,instant) then 'available' else 'upcoming' end,
      'checkedInAt',checked_in_at,'gate',checked_in_gate) order by event_key)
      from entries where event_key in ('day:2026-12-18','day:2026-12-19','day:2026-12-20')),'[]'::jsonb))
    else null end from scan_clock;
$$;

-- Counts and pagination share the same filter. Never return QR hashes or credentials.
create function public.admin_scan_page_filtered(p_page integer,p_event text,p_date date,p_gate text,p_staff uuid,p_query text) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
  with logs as (
    select l.id,l.event_key,l.gate,l.result,l.scanned_at,
      coalesce(s.display_name,sp.full_name) as "staffName",
      coalesce(m.delegate_id,r.delegate_id) as "delegateId",
      coalesce(m.full_name,r.full_name) as "participantName",
      coalesce(me.checked_in_gate,e.checked_in_gate) as "originalGate",
      coalesce(os.display_name,op.full_name) as "originalStaffName",
      coalesce(me.checked_in_at,e.checked_in_at) as "originalCheckedInAt"
    from ticket_scan_logs l
    left join admission_entitlements e on e.id=l.entitlement_id
    left join registrations r on r.id=e.registration_id
    left join member_admissions me on me.id=l.member_admission_id
    left join group_pass_members m on m.id=me.member_id
    left join staff_accounts s on s.id=l.staff_account_id
    left join profiles sp on sp.id=l.staff_user_id
    left join staff_accounts os on os.id=coalesce(me.checked_in_staff_id,e.checked_in_staff_id)
    left join profiles op on op.id=e.checked_in_by
    where (coalesce(p_event,'')='' or l.event_key=p_event)
      and (p_date is null or (l.scanned_at >= p_date::timestamp at time zone 'Asia/Kolkata'
        and l.scanned_at < (p_date+1)::timestamp at time zone 'Asia/Kolkata'))
      and (coalesce(p_gate,'')='' or l.gate=p_gate)
      and (p_staff is null or l.staff_account_id=p_staff or l.staff_user_id=p_staff)
      and (coalesce(p_query,'')='' or strpos(lower(coalesce(m.delegate_id,r.delegate_id,'')||' '||coalesce(m.full_name,r.full_name,'')),lower(p_query))>0)
  ), page as (select * from logs order by scanned_at desc,id limit 25 offset (greatest(1,least(p_page,40000))-1)*25)
  select jsonb_build_object('total',(select count(*) from logs),'accepted',(select count(*) from logs where result='accepted'),
    'records',coalesce(jsonb_agg(to_jsonb(page) order by scanned_at desc,id),'[]'::jsonb)) from page;
$$;
revoke all on function public.pass_admission_days(uuid,text),public.admin_scan_page_filtered(integer,text,date,text,uuid,text) from public,anon,authenticated;
grant execute on function public.pass_admission_days(uuid,text),public.admin_scan_page_filtered(integer,text,date,text,uuid,text) to service_role;
create index ticket_scan_logs_gate_time_idx on public.ticket_scan_logs(gate,scanned_at desc);
