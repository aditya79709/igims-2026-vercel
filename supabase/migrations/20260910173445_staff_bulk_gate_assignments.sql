-- Hosted migration version assigned by Supabase on 2026-09-10.
-- Add explicit, atomic scope grants. Existing scanner checks/entitlements are unchanged.
-- No wildcard privileges: server expands the current catalogue into concrete event keys.
create or replace function public.admin_manage_staff(p_actor text,p_action text,p_id uuid,p_values jsonb)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare sid uuid:=p_id; a staff_accounts; entries jsonb; missing_count integer; granted_count integer:=0;
begin
  if p_actor is null or length(btrim(p_actor)) not between 1 and 80 then raise exception 'invalid_actor'; end if;
  if p_action='create' then
    insert into staff_accounts(username,display_name,password_hash)
      values(p_values->>'username',p_values->>'displayName',p_values->>'hash') returning id into sid;
  else
    -- Same lock as reset/revoke and scanner session validation; keep the transaction short.
    select * into a from staff_accounts where id=p_id for update;
    if not found then raise exception 'staff_not_found'; end if;
    if p_action='reset' then
      update staff_accounts set password_hash=p_values->>'hash',credential_version=credential_version+1,updated_at=now() where id=p_id;
      delete from staff_sessions where staff_id=p_id;
    elsif p_action='state' then
      update staff_accounts set active=(p_values->>'active')::boolean,credential_version=credential_version+1,updated_at=now() where id=p_id;
      delete from staff_sessions where staff_id=p_id;
    elsif p_action in ('assign','assign_scope') then
      if not a.active then raise exception 'staff_inactive'; end if;
      if p_values->>'gate' is null or length(btrim(p_values->>'gate')) not between 1 and 60 then raise exception 'invalid_gate'; end if;
      if p_action='assign_scope' then
        if coalesce(p_values->>'scope','') not in ('all_days','all_events','all') then raise exception 'invalid_scope'; end if;
        entries:=p_values->'assignments';
      else
        entries:=jsonb_build_array(jsonb_build_object('eventKey',p_values->>'eventKey','eventName',p_values->>'eventName'));
      end if;
      if coalesce(jsonb_typeof(entries),'null')<>'array' then raise exception 'invalid_assignments'; end if;
      if jsonb_array_length(entries) not between 1 and 200 then raise exception 'invalid_assignments'; end if;
      if exists(select 1 from jsonb_array_elements(entries) x where
        jsonb_typeof(x)<>'object' or coalesce(jsonb_typeof(x->'eventKey'),'null')<>'string'
        or coalesce(x->>'eventKey','') !~ '^(day:2026-12-(18|19|20)|event:[a-z0-9][a-z0-9_-]{0,149})$'
        or coalesce(jsonb_typeof(x->'eventName'),'null')<>'string'
        or length(btrim(coalesce(x->>'eventName',''))) not between 1 and 200)
        then raise exception 'invalid_assignments'; end if;
      select count(*) into missing_count from (select distinct x->>'eventKey' key from jsonb_array_elements(entries) x) requested
        where not exists(select 1 from staff_assignments s where s.staff_id=p_id and s.event_key=requested.key and s.gate=btrim(p_values->>'gate'));
      if (select count(*) from staff_assignments where staff_id=p_id)+missing_count>200 then raise exception 'assignment_limit'; end if;
      insert into staff_assignments(staff_id,event_key,event_name,gate)
        select p_id,x->>'eventKey',min(x->>'eventName'),btrim(p_values->>'gate') from jsonb_array_elements(entries) x group by x->>'eventKey'
        on conflict(staff_id,event_key,gate) do nothing;
      get diagnostics granted_count=row_count;
    elsif p_action='unassign' then
      delete from staff_assignments where staff_id=p_id and event_key=p_values->>'eventKey' and gate=p_values->>'gate';
    else raise exception 'invalid_staff_action'; end if;
  end if;
  -- Audit and every concrete grant commit together; no passwords, token hashes or participant data.
  insert into admin_audit_log(action,target_type,target_id,details)
    values('staff.'||p_action,'session',sid::text,jsonb_build_object('actorSession',p_actor,
      'eventKey',p_values->>'eventKey','gate',p_values->>'gate') || case when p_action='assign_scope' then
      jsonb_build_object('scope',p_values->>'scope','grantedCount',granted_count,
        'eventKeys',(select jsonb_agg(distinct x->>'eventKey') from jsonb_array_elements(entries) x)) else '{}'::jsonb end);
  return sid;
end $$;
revoke all on function public.admin_manage_staff(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.admin_manage_staff(text,text,uuid,jsonb) to service_role;
