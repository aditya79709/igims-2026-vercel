-- Read-only organiser analytics. Returns counts only, never Auth rows or personal data.
-- No account/profile/registration mutations and no auth-schema access grants.
begin;

create or replace function public.get_admin_dashboard_analytics()
returns jsonb language sql stable security definer set search_path = '' as $$
  with bounds as (
    select (now() at time zone 'Asia/Kolkata')::date as today,
      (((now() at time zone 'Asia/Kolkata')::date - 29)::timestamp
        at time zone 'Asia/Kolkata') as starts_at
  ), days as (
    select b.today - 29 + n as day from bounds b cross join generate_series(0, 29) n
  ), account_totals as (
    select count(*) as accounts, count(*) filter (where last_sign_in_at is not null) as signed_in
    from auth.users
  ), registration_totals as (
    select count(distinct user_id) as registered_accounts,
      count(distinct user_id) filter (where payment_status = 'paid' and amount_due > 0) as purchasers,
      count(*) filter (where payment_status = 'paid' and amount_due > 0) as purchases,
      count(*) filter (where payment_status = 'paid' and payment_method = 'not_required'
        and amount_due = 0) as complimentary,
      count(*) filter (where payment_status = 'paid' and amount_due > 0 and paid_at is null) as undated
    from public.registrations
  ), delivery_totals as (
    select count(*) filter (where status = 'pending') as pending,
      count(*) filter (where status = 'processing') as processing,
      count(*) filter (where status = 'failed') as failed,
      count(*) filter (where status = 'sent') as sent,
      count(*) filter (where delivery_state = 'delivered') as delivered,
      count(*) filter (where delivery_state = 'bounced') as bounced,
      count(*) filter (where delivery_state = 'complained') as complained
    from public.registration_notification_outbox
  ), account_days as (
    select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as accounts
    from auth.users, bounds where created_at >= starts_at and created_at <= now()
    group by 1
  ), registration_days as (
    select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as registrations
    from public.registrations, bounds where created_at >= starts_at and created_at <= now()
    group by 1
  ), payment_days as (
    -- Do not substitute creation dates for missing payment dates.
    select (paid_at at time zone 'Asia/Kolkata')::date as day,
      count(*) filter (where amount_due > 0) as purchases,
      count(*) filter (where payment_method = 'not_required' and amount_due = 0) as complimentary,
      coalesce(sum(amount_due) filter (where amount_due > 0), 0) as revenue
    from public.registrations, bounds
    where payment_status = 'paid' and paid_at >= starts_at and paid_at <= now()
    group by 1
  )
  select jsonb_build_object(
    'generatedAt', now(), 'timezone', 'Asia/Kolkata', 'windowDays', 30,
    'accounts', a.accounts, 'signedInAccounts', a.signed_in,
    'profiles', (select count(*) from public.profiles),
    'registeredAccounts', r.registered_accounts, 'paidPurchasers', r.purchasers,
    'paidRegistrations', r.purchases, 'complimentaryRegistrations', r.complimentary,
    'undatedPaidRegistrations', r.undated,
    'delivery', jsonb_build_object('pending', d.pending, 'processing', d.processing,
      'failed', d.failed, 'sent', d.sent, 'delivered', d.delivered,
      'bounced', d.bounced, 'complained', d.complained),
    'daily', (select jsonb_agg(jsonb_build_object(
      'date', to_char(days.day, 'YYYY-MM-DD'), 'accounts', coalesce(ad.accounts, 0),
      'registrations', coalesce(rd.registrations, 0), 'paidRegistrations', coalesce(pd.purchases, 0),
      'complimentaryRegistrations', coalesce(pd.complimentary, 0), 'revenue', coalesce(pd.revenue, 0)
    ) order by days.day) from days left join account_days ad using (day)
      left join registration_days rd using (day) left join payment_days pd using (day))
  ) from account_totals a cross join registration_totals r cross join delivery_totals d;
$$;

revoke all on function public.get_admin_dashboard_analytics() from public, anon, authenticated;
grant execute on function public.get_admin_dashboard_analytics() to service_role;
comment on function public.get_admin_dashboard_analytics() is
  'Private count-only analytics: created accounts, ever-signed-in accounts, distinct positive-paid purchasers, zero-cost confirmed registrations and 30 IST calendar days. Payments use paid_at.';
commit;
