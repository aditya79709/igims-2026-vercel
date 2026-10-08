-- Group credentials are issued only after the paid booking's complete roster is reviewed.
alter table public.registrations add column group_roster_version integer not null default 0;
create table public.group_pass_members (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete restrict,
  position integer not null check(position between 1 and 100),
  full_name text not null check(length(full_name) between 2 and 100),
  college text not null check(length(college) between 2 and 200),
  status text not null default 'draft' check(status in ('draft','approved','revoked')),
  delegate_id text unique,
  pass_token uuid unique,
  approved_at timestamptz,
  unique(registration_id,position),
  check(status<>'approved' or (delegate_id is not null and pass_token is not null and approved_at is not null))
);
create table public.member_admissions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.group_pass_members(id) on delete restrict,
  event_key text not null,
  event_name text not null,
  status text not null default 'issued' check(status in ('issued','used','revoked')),
  expires_at timestamptz not null,
  checked_in_at timestamptz,
  checked_in_staff_id uuid references public.staff_accounts(id),
  checked_in_gate text,
  unique(member_id,event_key),
  check((status<>'used' or checked_in_at is not null) and (status<>'issued' or checked_in_at is null))
);
create index member_admissions_event_idx on public.member_admissions(event_key,status);
alter table public.ticket_scan_logs add column member_admission_id uuid references public.member_admissions(id);
create index ticket_scan_logs_member_idx on public.ticket_scan_logs(member_admission_id);
alter table public.group_pass_members enable row level security;
alter table public.group_pass_members force row level security;
alter table public.member_admissions enable row level security;
alter table public.member_admissions force row level security;
revoke all on public.group_pass_members,public.member_admissions from public,anon,authenticated;
grant all on public.group_pass_members,public.member_admissions to service_role;

create function public.group_roster_view(p_delegate text,p_owner uuid) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare r registrations;
begin
  select * into r from registrations where delegate_id=p_delegate and (p_owner is null or user_id=p_owner);
  if not found or r.group_size<=1 then return null; end if;
  return jsonb_build_object('delegateId',r.delegate_id,'version',r.group_roster_version,'count',r.group_size,
    'paymentStatus',r.payment_status,'bookingName',r.full_name,'members',(select coalesce(jsonb_agg(
      jsonb_build_object('id',id,'position',position,'fullName',full_name,'college',college,'status',status,
        'delegateId',delegate_id,'passToken',case when r.payment_status='paid' and status='approved' then pass_token else null end)
      order by position),'[]'::jsonb) from group_pass_members where registration_id=r.id));
end $$;
create function public.save_group_roster(p_delegate text,p_owner uuid,p_version integer,p_members jsonb) returns void
language plpgsql security invoker set search_path=public,pg_temp as $$
declare r registrations; m jsonb; n integer:=0;
begin
  if p_owner is null then raise exception 'owner_required'; end if;
  select * into r from registrations where delegate_id=p_delegate and user_id=p_owner for update;
  if not found or r.group_size<=1 or r.payment_status<>'paid' then raise exception 'paid_group_required'; end if;
  if r.group_roster_version<>p_version then raise exception 'stale_roster'; end if;
  if exists(select 1 from group_pass_members where registration_id=r.id and status<>'draft') then raise exception 'roster_locked'; end if;
  if jsonb_typeof(p_members)<>'array' or jsonb_array_length(p_members)<>r.group_size then raise exception 'member_count_mismatch'; end if;
  -- Only unissued draft rows can be replaced. Issued credentials and admission history remain immutable.
  delete from group_pass_members where registration_id=r.id and status='draft';
  for m in select value from jsonb_array_elements(p_members) loop
    n:=n+1;
    insert into group_pass_members(registration_id,position,full_name,college) values(r.id,n,m->>'fullName',m->>'college');
  end loop;
  update registrations set group_roster_version=group_roster_version+1 where id=r.id;
end $$;
create function public.approve_group_roster(p_actor text,p_delegate text,p_version integer) returns void
language plpgsql security invoker set search_path=public,pg_temp as $$
declare r registrations; m group_pass_members; e jsonb; d date; code text;
begin
  select * into r from registrations where delegate_id=p_delegate for update;
  if not found or r.payment_status<>'paid' or r.group_size<=1 or r.fest_edition not in ('2026','CEREBREXIA 2026') then raise exception 'paid_group_required'; end if;
  if r.group_roster_version<>p_version then raise exception 'stale_roster'; end if;
  if (select count(*) from group_pass_members where registration_id=r.id)<>r.group_size then raise exception 'incomplete_roster'; end if;
  for m in select * from group_pass_members where registration_id=r.id order by position for update loop
    if m.status='revoked' then raise exception 'roster_revoked'; end if;
    if m.status='approved' then continue; end if;
    loop
      -- G separates member IDs from the booking generator's six hexadecimal characters.
      code:='CRB26-G'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,5));
      if exists(select 1 from registrations where delegate_id=code) then continue; end if;
      begin
        update group_pass_members set status='approved',delegate_id=code,pass_token=gen_random_uuid(),approved_at=now() where id=m.id;
        exit;
      exception when unique_violation then
        -- Another paid group may be issuing simultaneously. Preserve the roster and retry only the random identifier.
      end;
    end loop;
    if r.delegate_pass_included then
      foreach d in array array[date '2026-12-18',date '2026-12-19',date '2026-12-20'] loop
        insert into member_admissions(member_id,event_key,event_name,expires_at) values(m.id,'day:'||d::text,'Festival day / '||d::text,
          ((d+1)::timestamp+interval '5 hours') at time zone 'Asia/Kolkata');
      end loop;
    end if;
    for e in select value from jsonb_array_elements(case when jsonb_typeof(r.selected_events)='array' then r.selected_events else '[]'::jsonb end) loop
      if jsonb_typeof(e)='object' and length(e->>'id') between 1 and 150 and length(e->>'name') between 1 and 200 then
        insert into member_admissions(member_id,event_key,event_name,expires_at) values(m.id,'event:'||(e->>'id'),e->>'name','2026-12-21 05:00:00+05:30')
          on conflict(member_id,event_key) do nothing;
      end if;
    end loop;
  end loop;
  insert into admin_audit_log(action,target_type,target_id,details) values('staff.group_roster_approved','registration',r.delegate_id,
    jsonb_build_object('actorSession',p_actor,'version',p_version,'members',r.group_size));
end $$;
create function public.group_refund_revoke() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  if new.payment_status in ('cancelled','refunded') then
    update group_pass_members set status='revoked' where registration_id=new.id and status='approved';
    update member_admissions set status='revoked' where member_id in(select id from group_pass_members where registration_id=new.id);
  end if;
  return new;
end $$;
create trigger group_refund_revoke after update of payment_status on registrations for each row execute function group_refund_revoke();

create function public.member_pass_status(p_token uuid) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
 select jsonb_build_object('delegate_id',m.delegate_id,'registration_type','Group member pass',
   'delegate_pass_included',r.delegate_pass_included,'fest_edition',r.fest_edition,'payment_method',r.payment_method,
   'payment_status',case when m.status='approved' and r.payment_status='paid' then 'paid' else 'invalid' end)
 from group_pass_members m join registrations r on r.id=m.registration_id where m.pass_token=p_token;
$$;

-- Preserve the single-pass transaction. Group path performs the same checks under its own member lock.
alter function public.redeem_staff_admission(text,text,text,uuid,text) rename to redeem_single_staff_admission;
create function public.redeem_staff_admission(p_session_hash text,p_event text,p_gate text,p_token uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid; rid uuid; r registrations; m group_pass_members; ticket member_admissions; outcome text; details jsonb:='{}'::jsonb;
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
      if not found then outcome:='wrong_event';
      elsif ticket.status='revoked' then outcome:='revoked';
      elsif ticket.expires_at<=now() then outcome:='expired';
      else
        if ticket.status='used' then outcome:='already_used';
        else
          update member_admissions set status='used',checked_in_at=now(),checked_in_staff_id=sid,checked_in_gate=p_gate
            where id=ticket.id and status='issued' and checked_in_at is null returning * into ticket;
          outcome:='accepted';
        end if;
        details:=jsonb_build_object('fullName',m.full_name,'delegateId',m.delegate_id,'college',m.college,
          'eventName',ticket.event_name,'checkedInAt',ticket.checked_in_at,'gate',ticket.checked_in_gate,
          'selectedEvents',r.selected_events,'delegatePassIncluded',r.delegate_pass_included);
      end if;
    end if;
  end if;
  insert into ticket_scan_logs(member_admission_id,staff_account_id,event_key,gate,result,qr_hash)
    values(ticket.id,sid,p_event,p_gate,outcome,p_hash);
  return jsonb_build_object('result',outcome,'details',details);
end $$;
create or replace function public.admin_scan_page(p_page integer,p_event text) returns jsonb
language sql stable security invoker set search_path=public,pg_temp as $$
  with logs as (select * from ticket_scan_logs where coalesce(p_event,'')='' or event_key=p_event),
  page as (select id,entitlement_id,member_admission_id,staff_account_id,staff_user_id,event_key,gate,result,scanned_at
    from logs order by scanned_at desc,id limit 25 offset (greatest(1,least(p_page,40000))-1)*25)
  select jsonb_build_object('total',(select count(*) from logs),'accepted',(select count(*) from logs where result='accepted'),
    'records',coalesce(jsonb_agg(to_jsonb(page)||jsonb_build_object('staffName',(select display_name from staff_accounts where id=page.staff_account_id),
      'delegateId',coalesce((select r.delegate_id from admission_entitlements e join registrations r on r.id=e.registration_id where e.id=page.entitlement_id),
        (select m.delegate_id from member_admissions e join group_pass_members m on m.id=e.member_id where e.id=page.member_admission_id)))), '[]'::jsonb)) from page;
$$;
revoke all on function public.group_roster_view(text,uuid),public.save_group_roster(text,uuid,integer,jsonb),
 public.approve_group_roster(text,text,integer),public.group_refund_revoke(),public.member_pass_status(uuid),
 public.redeem_staff_admission(text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.group_roster_view(text,uuid),public.save_group_roster(text,uuid,integer,jsonb),
 public.approve_group_roster(text,text,integer),public.group_refund_revoke(),public.member_pass_status(uuid),
 public.redeem_staff_admission(text,text,text,uuid,text) to service_role;
