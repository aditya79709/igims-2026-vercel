-- Track how each registration will be paid without weakening the server-only
-- database access established by the security baseline.

alter table public.registrations
  add column if not exists payment_method text;

update public.registrations
set payment_method = case
  when amount_due = 0 then 'not_required'
  when razorpay_order_id is not null then 'razorpay'
  else 'cash'
end
where payment_method is null;

alter table public.registrations
  alter column payment_method set default 'cash',
  alter column payment_method set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.registrations'::regclass
      and conname = 'registrations_payment_method_check'
  ) then
    alter table public.registrations
      add constraint registrations_payment_method_check
      check (payment_method in ('cash', 'razorpay', 'not_required')) not valid;
  end if;
end
$$;

alter table public.registrations
  drop constraint if exists registrations_payment_status_check;

alter table public.registrations
  add constraint registrations_payment_status_check
  check (payment_status in ('pending', 'paid', 'test_paid', 'failed', 'refunded')) not valid;

comment on column public.registrations.payment_method is
  'cash = due at entry; razorpay = online checkout; not_required = zero-value registration.';
