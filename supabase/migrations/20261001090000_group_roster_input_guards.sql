-- Local candidate: preserve draft rosters and optimistic versions on SQL NULL input.
-- The web endpoints already reject these inputs. No application change depends on this migration.
create or replace function public.save_group_roster(p_delegate text,p_owner uuid,p_version integer,p_members jsonb) returns void
language plpgsql security invoker set search_path=public,pg_temp as $$
declare r registrations; m jsonb; n integer:=0;
begin
  if p_owner is null then raise exception 'owner_required'; end if;
  select * into r from registrations where delegate_id=p_delegate and user_id=p_owner for update;
  if not found or r.group_size<=1 or r.payment_status<>'paid' then raise exception 'paid_group_required'; end if;
  if r.group_roster_version is distinct from p_version then raise exception 'stale_roster'; end if;
  if exists(select 1 from group_pass_members where registration_id=r.id and status<>'draft') then raise exception 'roster_locked'; end if;
  if coalesce(jsonb_typeof(p_members),'null')<>'array' or jsonb_array_length(p_members)<>r.group_size then raise exception 'member_count_mismatch'; end if;
  -- Only unissued draft rows can be replaced. Issued credentials and admission history remain immutable.
  delete from group_pass_members where registration_id=r.id and status='draft';
  for m in select value from jsonb_array_elements(p_members) loop
    n:=n+1;
    insert into group_pass_members(registration_id,position,full_name,college) values(r.id,n,m->>'fullName',m->>'college');
  end loop;
  update registrations set group_roster_version=group_roster_version+1 where id=r.id;
end $$;

create or replace function public.approve_group_roster(p_actor text,p_delegate text,p_version integer) returns void
language plpgsql security invoker set search_path=public,pg_temp as $$
declare r registrations; m group_pass_members; e jsonb; d date; code text;
begin
  select * into r from registrations where delegate_id=p_delegate for update;
  if not found or r.payment_status<>'paid' or r.group_size<=1 or r.fest_edition not in ('2026','CEREBREXIA 2026') then raise exception 'paid_group_required'; end if;
  if r.group_roster_version is distinct from p_version then raise exception 'stale_roster'; end if;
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

revoke all on function public.save_group_roster(text,uuid,integer,jsonb),public.approve_group_roster(text,text,integer)
  from public,anon,authenticated;
grant execute on function public.save_group_roster(text,uuid,integer,jsonb),public.approve_group_roster(text,text,integer)
  to service_role;
