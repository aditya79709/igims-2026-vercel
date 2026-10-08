alter table public.registrations
  add column if not exists accommodation_choice text,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists consent_accepted_at timestamptz;

update public.registrations
set accommodation_choice = 'self_arranged'
where accommodation_choice is null;

alter table public.registrations
  alter column accommodation_choice set default 'self_arranged',
  alter column accommodation_choice set not null;

alter table public.registrations
  drop constraint if exists registrations_accommodation_choice_check;

alter table public.registrations
  add constraint registrations_accommodation_choice_check
  check (accommodation_choice in ('self_arranged', 'campus_stay')) not valid;

alter table public.registrations
  validate constraint registrations_accommodation_choice_check;

comment on column public.registrations.accommodation_choice is
  'Delegate stay preference captured during registration. Campus stay is a request, not a confirmed booking.';

comment on column public.registrations.terms_accepted_at is
  'Timestamp when the delegate accepted the terms and refund policy.';

comment on column public.registrations.consent_accepted_at is
  'Timestamp when the delegate consented to registration data processing.';
