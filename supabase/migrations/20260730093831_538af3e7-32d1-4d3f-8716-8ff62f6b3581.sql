CREATE TABLE public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delegate_id text NOT NULL UNIQUE DEFAULT ('CRB25-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6))),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  college text NOT NULL,
  registration_type text NOT NULL DEFAULT 'Individual',
  group_size integer NOT NULL DEFAULT 1,
  promo_code text,
  notes text,
  payment_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.registrations TO anon;
GRANT INSERT ON public.registrations TO authenticated;
GRANT ALL ON public.registrations TO service_role;

ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit a registration"
  ON public.registrations FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(full_name) BETWEEN 2 AND 120
    AND length(email) BETWEEN 5 AND 255
    AND length(phone) BETWEEN 6 AND 20
    AND length(college) BETWEEN 2 AND 200
    AND group_size BETWEEN 1 AND 10
  );