CREATE TABLE public.journey_enquiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
 occupation text NOT NULL DEFAULT '' CHECK (char_length(occupation) <= 100),
 email text NOT NULL CHECK (char_length(email) <= 255),
 phone text NOT NULL CHECK (char_length(phone) BETWEEN 6 AND 30),
 country text NOT NULL CHECK (char_length(country) = 2),
 city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 100),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.journey_enquiries TO authenticated;
GRANT ALL ON public.journey_enquiries TO service_role;
ALTER TABLE public.journey_enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view journey enquiries" ON public.journey_enquiries FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX journey_enquiries_created_at_id_idx ON public.journey_enquiries (created_at DESC, id DESC);