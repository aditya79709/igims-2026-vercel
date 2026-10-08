-- Bounded, service-role-only aggregates for the private organiser dashboard.
-- The browser never receives coupon hashes, raw redemption rows or provider secrets.

create or replace function public.get_admin_coupon_metrics()
returns table (
  coupon_id uuid,
  reserved_count bigint,
  redeemed_count bigint,
  refunded_count bigint,
  accounted_count bigint,
  max_user_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with coupon_totals as (
    select
      redemption.coupon_id,
      count(*) filter (where redemption.status in ('reserved', 'committed')) as reserved_count,
      count(*) filter (where redemption.status = 'redeemed') as redeemed_count,
      count(*) filter (where redemption.status = 'refunded') as refunded_count,
      count(*) filter (
        where redemption.status in ('reserved', 'committed', 'redeemed', 'refunded')
      ) as accounted_count
    from public.coupon_redemptions as redemption
    group by redemption.coupon_id
  ),
  user_totals as (
    select
      per_user.coupon_id,
      max(per_user.user_count)::bigint as max_user_count
    from (
      select
        redemption.coupon_id,
        redemption.user_id,
        count(*)::bigint as user_count
      from public.coupon_redemptions as redemption
      where redemption.status in ('reserved', 'committed', 'redeemed', 'refunded')
        and redemption.user_id is not null
      group by redemption.coupon_id, redemption.user_id
    ) as per_user
    group by per_user.coupon_id
  )
  select
    coupon.id as coupon_id,
    coalesce(totals.reserved_count, 0)::bigint,
    coalesce(totals.redeemed_count, 0)::bigint,
    coalesce(totals.refunded_count, 0)::bigint,
    coalesce(totals.accounted_count, 0)::bigint,
    coalesce(users.max_user_count, 0)::bigint
  from public.coupons as coupon
  left join coupon_totals as totals on totals.coupon_id = coupon.id
  left join user_totals as users on users.coupon_id = coupon.id;
$$;

revoke all on function public.get_admin_coupon_metrics() from public, anon, authenticated;
grant execute on function public.get_admin_coupon_metrics() to service_role;

create index if not exists registrations_admin_created_idx
  on public.registrations (created_at desc);

create index if not exists sponsor_inquiries_admin_created_idx
  on public.sponsor_inquiries (created_at desc);

create index if not exists registration_notification_outbox_admin_status_created_idx
  on public.registration_notification_outbox (status, created_at desc);

comment on function public.get_admin_coupon_metrics() is
  'Service-role-only aggregate used by the private organiser dashboard; returns counts, never coupon secrets or delegate data.';
