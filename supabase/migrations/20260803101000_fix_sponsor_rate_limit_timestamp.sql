-- `current_time` is a PostgreSQL time-with-time-zone keyword. Use an explicit
-- timestamp variable so the atomic sponsor rate limiter compares timestamptz
-- values on every supported PostgreSQL runtime.

create or replace function public.submit_sponsor_inquiry(
  p_organisation text,
  p_contact_name text,
  p_work_email text,
  p_phone text,
  p_interest text,
  p_budget_range text,
  p_message text,
  p_consent boolean,
  p_fingerprint text,
  p_submission_intent_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  submitted_id uuid;
  attempt_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if p_fingerprint is null or char_length(p_fingerprint) <> 64 then
    raise exception 'sponsor_request_invalid';
  end if;

  select id into submitted_id
  from public.sponsor_inquiries
  where submission_intent_id = p_submission_intent_id;
  if submitted_id is not null then
    return submitted_id;
  end if;

  insert into public.sponsor_inquiry_attempts as attempts (
    fingerprint,
    attempts,
    window_started_at,
    updated_at
  ) values (
    p_fingerprint,
    1,
    v_now,
    v_now
  )
  on conflict (fingerprint) do update
  set attempts = case
        when attempts.window_started_at <= v_now - interval '30 minutes' then 1
        else attempts.attempts + 1
      end,
      window_started_at = case
        when attempts.window_started_at <= v_now - interval '30 minutes' then v_now
        else attempts.window_started_at
      end,
      updated_at = v_now
  returning attempts into attempt_count;

  if attempt_count > 3 then
    raise exception 'sponsor_rate_limit';
  end if;

  insert into public.sponsor_inquiries (
    submission_intent_id,
    organisation,
    contact_name,
    work_email,
    phone,
    interest,
    budget_range,
    message,
    consent
  ) values (
    p_submission_intent_id,
    btrim(p_organisation),
    btrim(p_contact_name),
    lower(btrim(p_work_email)),
    btrim(p_phone),
    p_interest,
    nullif(btrim(coalesce(p_budget_range, '')), ''),
    btrim(p_message),
    p_consent
  )
  returning id into submitted_id;

  return submitted_id;
end
$$;

revoke all on function public.submit_sponsor_inquiry(text, text, text, text, text, text, text, boolean, text, uuid)
  from public, anon, authenticated;
grant execute on function public.submit_sponsor_inquiry(text, text, text, text, text, text, text, boolean, text, uuid)
  to service_role;
