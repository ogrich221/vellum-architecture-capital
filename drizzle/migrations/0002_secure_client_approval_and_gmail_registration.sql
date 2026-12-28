CREATE TABLE public.account_approvals (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.account_approvals TO authenticated;
GRANT ALL ON public.account_approvals TO service_role;
ALTER TABLE public.account_approvals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own approval or administrator" ON public.account_approvals FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Administrators approve clients" ON public.account_approvals FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.account_approvals (user_id,status)
SELECT p.id, CASE WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role='admin') THEN 'approved' WHEN u.raw_user_meta_data->>'approval_status'='pending' THEN 'pending' ELSE 'approved' END FROM public.profiles p JOIN auth.users u ON u.id=p.id;
CREATE OR REPLACE FUNCTION public.validate_gmail_signup() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.email IS NULL OR lower(NEW.email) !~ '^[^@[:space:]]+@gmail[.]com$' THEN
  RAISE EXCEPTION 'New accounts require a Gmail address.';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_gmail_signup BEFORE INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.validate_gmail_signup();
CREATE OR REPLACE FUNCTION public.create_account_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.account_approvals(user_id,status) VALUES (NEW.id,CASE WHEN EXISTS (SELECT 1 FROM public.admin_emails WHERE email=lower(NEW.email)) THEN 'approved' ELSE 'pending' END) ON CONFLICT(user_id) DO NOTHING;
 RETURN NEW;
END; $$;
CREATE TRIGGER zz_create_account_approval AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_account_approval();
REVOKE ALL ON FUNCTION public.validate_gmail_signup() FROM public,anon,authenticated;
REVOKE ALL ON FUNCTION public.create_account_approval() FROM public,anon,authenticated;