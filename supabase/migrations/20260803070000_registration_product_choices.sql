-- Persist the exact registration product selected at checkout. Existing
-- registrations retain their Delegate Pass and are upgraded to the combined
-- label when they already contain event participation snapshots.

alter table public.registrations
  add column if not exists delegate_pass_included boolean not null default true,
  alter column registration_type set default 'Three-Day Delegate Pass';

update public.registrations
set registration_type = case
  when delegate_pass_included
       and jsonb_typeof(selected_events) = 'array'
       and jsonb_array_length(selected_events) > 0
    then 'Delegate + Events Pass'
  when delegate_pass_included
    then 'Three-Day Delegate Pass'
  else 'Event Participant Pass'
end;

alter table public.registrations
  drop constraint if exists registrations_product_choice_check;
alter table public.registrations
  add constraint registrations_product_choice_check
  check (
    case
      when jsonb_typeof(selected_events) <> 'array' then false
      when delegate_pass_included and jsonb_array_length(selected_events) = 0
        then registration_type = 'Three-Day Delegate Pass'
      when delegate_pass_included and jsonb_array_length(selected_events) > 0
        then registration_type = 'Delegate + Events Pass'
      when not delegate_pass_included and jsonb_array_length(selected_events) > 0
        then registration_type = 'Event Participant Pass'
      else false
    end
  );

comment on column public.registrations.delegate_pass_included is
  'Checkout snapshot indicating whether the three-day Delegate Pass was selected.';
comment on column public.registrations.registration_type is
  'Server-derived product label: Three-Day Delegate Pass, Event Participant Pass, or Delegate + Events Pass.';
