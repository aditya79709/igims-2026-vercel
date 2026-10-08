-- Profiles are written only by authenticated server functions. Browser clients
-- retain read access to their own row but cannot forge identity-backed fields.

drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

revoke insert, update, delete on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant all privileges on table public.profiles to service_role;

comment on table public.profiles is
  'CEREBREXIA delegate profiles. Reads are owner-scoped; writes are validated by authenticated server functions using the service role.';
