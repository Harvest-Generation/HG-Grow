-- Create learner profiles for any existing teachers who don't have one
INSERT INTO public.learner_profiles (user_id, whatsapp_opt_in)
SELECT id, false
FROM public.users
WHERE role = 'teacher'
  AND id NOT IN (SELECT user_id FROM public.learner_profiles)
ON CONFLICT (user_id) DO NOTHING;
