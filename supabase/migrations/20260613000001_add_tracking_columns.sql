ALTER TABLE public.modules
ADD COLUMN reminder_days INTEGER DEFAULT 30;

ALTER TABLE public.learner_profiles
ADD COLUMN assigned_teacher_name TEXT;
