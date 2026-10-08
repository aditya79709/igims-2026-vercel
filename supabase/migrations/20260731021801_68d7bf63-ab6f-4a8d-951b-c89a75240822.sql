REVOKE ALL ON FUNCTION public.submit_registration(text, text, text, text, text, integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_registration(text, text, text, text, text, integer, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_registration(p_full_name text, p_email text, p_phone text, p_college text, p_registration_type text DEFAULT 'Individual'::text, p_group_size integer DEFAULT 1, p_promo_code text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id text;
BEGIN
  IF length(btrim(p_full_name)) < 2 OR length(p_full_name) > 120
     OR length(btrim(p_email)) < 5 OR length(p_email) > 255
     OR p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     OR length(btrim(p_phone)) < 6 OR length(p_phone) > 20
     OR length(btrim(p_college)) < 2 OR length(p_college) > 200
     OR p_group_size < 1 OR p_group_size > 10
     OR length(coalesce(p_promo_code,'')) > 40
     OR length(coalesce(p_notes,'')) > 500 THEN
    RAISE EXCEPTION 'Invalid registration details';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registrations
    WHERE email = lower(btrim(p_email))
      AND created_at > now() - interval '30 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait a moment before submitting again';
  END IF;

  INSERT INTO public.registrations
    (full_name, email, phone, college, registration_type, group_size, promo_code, notes)
  VALUES
    (btrim(p_full_name), lower(btrim(p_email)), btrim(p_phone), btrim(p_college),
     p_registration_type, p_group_size, nullif(btrim(coalesce(p_promo_code,'')),''),
     nullif(btrim(coalesce(p_notes,'')),''))
  RETURNING delegate_id INTO v_id;

  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_registration(text, text, text, text, text, integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_registration(text, text, text, text, text, integer, text, text) TO anon, authenticated, service_role;