-- Fix the managed-coupon reservation function after the complimentary-coupon
-- rollout. The function returns a column named coupon_id, so PL/pgSQL also
-- exposes coupon_id as an output variable. PostgreSQL consequently treats the
-- unqualified column in `on conflict (coupon_id, registration_id)` as
-- ambiguous at execution time (SQLSTATE 42702).
--
-- Targeting the named unique constraint is equivalent, unambiguous and keeps
-- the reservation atomic. The original migration is patched as well for new
-- installations; this migration repairs databases where it is already live.

do $migration$
declare
  function_definition text;
  patched_definition text;
  ambiguous_clause constant text :=
    'on conflict (coupon_id, registration_id) do update';
  explicit_clause constant text :=
    'on conflict on constraint coupon_redemptions_coupon_registration_unique do update';
begin
  select pg_get_functiondef(
    'public.reserve_registration_coupon(uuid, uuid, text, integer)'::regprocedure
  )
  into function_definition;

  if function_definition is null then
    raise exception 'reserve_registration_coupon_function_missing';
  end if;

  if position(explicit_clause in function_definition) > 0 then
    return;
  end if;

  patched_definition := replace(
    function_definition,
    ambiguous_clause,
    explicit_clause
  );

  if patched_definition = function_definition then
    raise exception 'reserve_registration_coupon_conflict_clause_not_found';
  end if;

  execute patched_definition;
end
$migration$;

comment on function public.reserve_registration_coupon(uuid, uuid, text, integer) is
  'Atomically validates, reserves and snapshots a managed registration coupon without ambiguous conflict-target names.';
