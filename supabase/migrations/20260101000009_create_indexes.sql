CREATE INDEX idx_activity_logs_user_id ON public.activity_logs(user_id);
CREATE INDEX idx_activity_logs_created_at ON public.activity_logs(created_at DESC);

CREATE INDEX idx_learner_progress_learner ON public.learner_progress(learner_id);
CREATE INDEX idx_learner_progress_module ON public.learner_progress(module_id);
CREATE INDEX idx_teacher_assignments_teacher ON public.teacher_assignments(teacher_id);
CREATE INDEX idx_teacher_assignments_learner ON public.teacher_assignments(learner_id);
CREATE INDEX idx_modules_order ON public.modules(module_order) WHERE deleted_at IS NULL;
CREATE INDEX idx_modules_category ON public.modules(category) WHERE deleted_at IS NULL;
