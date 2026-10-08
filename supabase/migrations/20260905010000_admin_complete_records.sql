-- Private complete-dataset reporting. No public or delegate access to these RPCs.
begin;

create index if not exists registrations_admin_cursor_idx on public.registrations(created_at desc, id desc);
create index if not exists registrations_admin_payment_idx on public.registrations(payment_status, payment_method, created_at desc);

create or replace function public.get_admin_overview()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'registrations', count(*),
    'paid', count(*) filter (where r.payment_status = 'paid'),
    'pending', count(*) filter (where r.payment_status = 'pending'),
    'failed', count(*) filter (where r.payment_status = 'failed'),
    'demo', count(*) filter (where r.payment_status = 'test_paid' and r.payment_method = 'not_required'),
    'cashDue', coalesce(sum(r.amount_due) filter (where r.payment_method = 'cash' and r.payment_status = 'pending'), 0),
    'recordedRevenue', coalesce(sum(r.amount_due) filter (where r.payment_status = 'paid'), 0),
    'sponsors', (select count(*) from public.sponsor_inquiries),
    'newSponsors', (select count(*) from public.sponsor_inquiries where status = 'new'),
    'notifications', (select count(*) from public.registration_notification_outbox),
    'deliveryPending', (select count(*) from public.registration_notification_outbox where status in ('pending','processing')),
    'deliveryFailed', (select count(*) from public.registration_notification_outbox where status = 'failed'),
    'deliverySent', (select count(*) from public.registration_notification_outbox where status = 'sent'),
    'auditEntries', (select count(*) from public.admin_audit_log)
  ) from public.registrations r;
$$;

create or replace function public.get_admin_records(
  p_kind text,
  p_query text default '',
  p_status text default 'all',
  p_method text default 'all',
  p_offset integer default 0,
  p_limit integer default 25,
  p_before timestamptz default now(),
  p_cursor_created timestamptz default null,
  p_cursor_id uuid default null
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if p_kind is null or p_query is null or p_status is null or p_method is null
     or p_offset is null or p_limit is null or p_before is null
     or p_kind not in ('registrations', 'sponsors', 'notifications', 'audit')
     or p_offset < 0 or p_offset > 1000000 or p_limit < 1 or p_limit > 200
     or length(p_query) > 120
     or ((p_cursor_created is null) <> (p_cursor_id is null)) then
    raise exception 'invalid_admin_page';
  end if;

  if p_kind = 'registrations' then
    with matched as materialized (
      select r.id, r.created_at, to_jsonb(r) || jsonb_build_object('profiles',
        case when p.id is null then null else jsonb_build_object('year_of_study', p.year_of_study, 'city', p.city) end) as record
      from public.registrations r left join public.profiles p on p.id = r.user_id
      where r.created_at <= p_before
        and (p_status = 'all' or r.payment_status = p_status)
        and (p_method = 'all' or r.payment_method = p_method)
        and (p_query = '' or strpos(lower(concat_ws(' ', r.delegate_id, r.full_name, r.email, r.phone, r.college, r.fest_edition, r.selected_events::text, p.year_of_study, p.city)), lower(p_query)) > 0)
    ), page as (
      select * from matched
      where p_cursor_created is null or (created_at, id) < (p_cursor_created, p_cursor_id)
      order by created_at desc, id desc offset p_offset limit p_limit
    ) select jsonb_build_object('total', (select count(*) from matched),
      'records', coalesce((select jsonb_agg(record order by created_at desc, id desc) from page), '[]'::jsonb)) into result;
  elsif p_kind = 'sponsors' then
    with matched as materialized (
      select s.id, s.created_at, to_jsonb(s) as record from public.sponsor_inquiries s
      where (p_status = 'all' or s.status = p_status)
        and (p_query = '' or strpos(lower(to_jsonb(s)::text), lower(p_query)) > 0)
    ), page as (select * from matched order by created_at desc, id desc offset p_offset limit p_limit)
    select jsonb_build_object('total', (select count(*) from matched), 'records', coalesce((select jsonb_agg(record order by created_at desc, id desc) from page), '[]'::jsonb)) into result;
  elsif p_kind = 'notifications' then
    with matched as materialized (
      select n.id, n.created_at, jsonb_build_object(
        'id', n.id, 'registration_id', n.registration_id, 'kind', n.kind, 'source', n.source,
        'status', n.status, 'attempt_count', n.attempt_count, 'max_attempts', n.max_attempts,
        'next_attempt_at', n.next_attempt_at, 'last_error', n.last_error, 'sent_at', n.sent_at, 'created_at', n.created_at,
        'delivery_state', coalesce(to_jsonb(n)->>'delivery_state', 'untracked'),
        'delivery_event_at', to_jsonb(n)->>'delivery_event_at',
        'registrations', jsonb_build_object('delegate_id', r.delegate_id, 'full_name', r.full_name, 'email', r.email)) as record
      from public.registration_notification_outbox n left join public.registrations r on r.id = n.registration_id
      where (p_status = 'all' or n.status = p_status or p_status = 'delivery:' || coalesce(to_jsonb(n)->>'delivery_state', 'untracked'))
        and (p_method = 'all' or n.kind = p_method)
        and (p_query = '' or strpos(lower(concat_ws(' ', r.delegate_id, r.full_name, r.email, n.source, n.last_error)), lower(p_query)) > 0)
    ), page as (select * from matched order by created_at desc, id desc offset p_offset limit p_limit)
    select jsonb_build_object('total', (select count(*) from matched), 'records', coalesce((select jsonb_agg(record order by created_at desc, id desc) from page), '[]'::jsonb)) into result;
  else
    with matched as materialized (
      select a.id, a.created_at, to_jsonb(a) as record from public.admin_audit_log a
      where (p_status = 'all' or a.target_type = p_status)
        and (p_query = '' or strpos(lower(to_jsonb(a)::text), lower(p_query)) > 0)
    ), page as (select * from matched order by created_at desc, id desc offset p_offset limit p_limit)
    select jsonb_build_object('total', (select count(*) from matched), 'records', coalesce((select jsonb_agg(record order by created_at desc, id desc) from page), '[]'::jsonb)) into result;
  end if;
  return result;
end;
$$;

revoke all on function public.get_admin_overview() from public, anon, authenticated;
revoke all on function public.get_admin_records(text,text,text,text,integer,integer,timestamptz,timestamptz,uuid) from public, anon, authenticated;
grant execute on function public.get_admin_overview() to service_role;
grant execute on function public.get_admin_records(text,text,text,text,integer,integer,timestamptz,timestamptz,uuid) to service_role;
commit;
