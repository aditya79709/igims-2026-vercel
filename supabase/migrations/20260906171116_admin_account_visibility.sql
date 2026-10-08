-- Read only: enrich a bounded page returned by the server-only Auth Admin API.
-- No auth-schema grants, triggers, invented profiles or registration writes.
create or replace function public.get_admin_account_details(p_user_ids uuid[])
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if p_user_ids is null or cardinality(p_user_ids) > 100
     or array_position(p_user_ids, null) is not null then
    raise exception 'invalid_account_page';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id, 'profileComplete', p.id is not null,
    'fullName', p.full_name, 'college', p.college,
    'yearOfStudy', p.year_of_study, 'city', p.city,
    'registrationCount', r.total, 'confirmedCount', r.confirmed,
    'pendingCount', r.pending,
    'phone', (select phone from public.registrations where user_id = u.id
      and nullif(btrim(phone), '') is not null order by created_at desc, id desc limit 1)
  )), '[]'::jsonb) into result
  from (select distinct unnest(p_user_ids) as id) u
  left join public.profiles p on p.id = u.id
  cross join lateral (
    select count(*) as total,
      count(*) filter (where payment_status = 'paid') as confirmed,
      count(*) filter (where payment_status = 'pending') as pending
    from public.registrations where user_id = u.id
  ) r;
  return result;
end;
$$;
revoke all on function public.get_admin_account_details(uuid[]) from public, anon, authenticated;
grant execute on function public.get_admin_account_details(uuid[]) to service_role;
comment on function public.get_admin_account_details(uuid[]) is
  'Server-only account page enrichment. No auth secrets, QR capabilities or payment credentials returned.';
