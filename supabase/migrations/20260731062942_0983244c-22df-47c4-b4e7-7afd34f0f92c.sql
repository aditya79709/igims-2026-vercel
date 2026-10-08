CREATE OR REPLACE FUNCTION public.submit_registration(p_full_name text, p_email text, p_phone text, p_college text, p_registration_type text DEFAULT 'Individual'::text, p_group_size integer DEFAULT 1, p_promo_code text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id text;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_domain text;
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_mobile text;
  v_disposable text[] := ARRAY[
    'mailinator.com','yopmail.com','guerrillamail.com','10minutemail.com','tempmail.com',
    'temp-mail.org','trashmail.com','sharklasers.com','getnada.com','dispostable.com',
    'fakeinbox.com','maildrop.cc','throwawaymail.com','mailnesia.com','emailondeck.com',
    'moakt.com','luxusmail.org','tempmailo.com','inboxkitten.com','mailcatch.com',
    'spam4.me','grr.la','tmpmail.net','email-temp.com','1secmail.com'
  ];
BEGIN
  IF length(btrim(p_full_name)) < 2 OR length(p_full_name) > 120
     OR btrim(p_full_name) !~ '^[A-Za-z][A-Za-z .''\-]*$'
     OR length(btrim(p_college)) < 2 OR length(p_college) > 200
     OR p_group_size < 1 OR p_group_size > 10
     OR length(coalesce(p_promo_code,'')) > 40
     OR length(coalesce(p_notes,'')) > 500 THEN
    RAISE EXCEPTION 'Invalid registration details';
  END IF;

  -- Email checks
  IF length(v_email) < 6 OR length(v_email) > 255
     OR v_email !~ '^[a-z0-9]([a-z0-9._%+-]*[a-z0-9])?@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
     OR v_email LIKE '%..%' THEN
    RAISE EXCEPTION 'Please enter a valid email address';
  END IF;

  v_domain := split_part(v_email, '@', 2);

  IF v_domain = ANY (v_disposable) THEN
    RAISE EXCEPTION 'Temporary or disposable email addresses are not allowed';
  END IF;

  IF split_part(v_email, '@', 1) ~ '^(test|testing|abc|asdf|qwerty|example|noreply|no-reply|admin|fake|dummy|xyz)[0-9]*$'
     OR v_domain IN ('example.com','example.org','test.com','mail.com','email.com') THEN
    RAISE EXCEPTION 'Please enter a valid personal email address';
  END IF;

  -- Phone checks: Indian mobile, optional 91/0 prefix
  IF length(v_digits) = 12 AND left(v_digits, 2) = '91' THEN
    v_mobile := right(v_digits, 10);
  ELSIF length(v_digits) = 11 AND left(v_digits, 1) = '0' THEN
    v_mobile := right(v_digits, 10);
  ELSIF length(v_digits) = 10 THEN
    v_mobile := v_digits;
  ELSE
    RAISE EXCEPTION 'Please enter a valid 10-digit mobile number';
  END IF;

  IF v_mobile !~ '^[6-9][0-9]{9}$'
     OR v_mobile ~ '^(.)\1{9}$'
     OR v_mobile IN ('1234567890','9876543210','1111111111','0000000000') THEN
    RAISE EXCEPTION 'Please enter a valid mobile number';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registrations
    WHERE email = v_email
      AND created_at > now() - interval '30 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait a moment before submitting again';
  END IF;

  IF EXISTS (SELECT 1 FROM public.registrations WHERE email = v_email) THEN
    RAISE EXCEPTION 'This email address is already registered';
  END IF;

  INSERT INTO public.registrations
    (full_name, email, phone, college, registration_type, group_size, promo_code, notes)
  VALUES
    (btrim(p_full_name), v_email, '+91' || v_mobile, btrim(p_college),
     p_registration_type, p_group_size, nullif(btrim(coalesce(p_promo_code,'')),''),
     nullif(btrim(coalesce(p_notes,'')),''))
  RETURNING delegate_id INTO v_id;

  RETURN v_id;
END;
$function$;