alter table public.registrations
  add column if not exists discount_amount integer;

update public.registrations
set discount_amount = 0
where discount_amount is null;

alter table public.registrations
  alter column discount_amount set default 0,
  alter column discount_amount set not null;

alter table public.registrations
  drop constraint if exists registrations_discount_amount_check;

alter table public.registrations
  add constraint registrations_discount_amount_check
  check (discount_amount >= 0) not valid;

alter table public.registrations
  validate constraint registrations_discount_amount_check;

comment on column public.registrations.discount_amount is
  'Server-calculated rupee discount applied to the registration total.';
