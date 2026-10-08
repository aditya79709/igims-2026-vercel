-- Cover profile/account foreign-key lookups independently of coupon ID.
-- The existing (coupon_id, user_id, status) index cannot serve a user_id-only
-- lookup. Keep existing constraints, RLS, prices and redemption states intact.
-- Apply during the normal database release, before the app release.
set lock_timeout = '5s';
set statement_timeout = '30s';
create index if not exists coupon_redemptions_user_id_idx
  on public.coupon_redemptions (user_id);
reset lock_timeout;
reset statement_timeout;
