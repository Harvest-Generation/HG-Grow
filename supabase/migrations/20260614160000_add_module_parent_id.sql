ALTER TABLE public.modules
ADD COLUMN parent_id UUID REFERENCES public.modules(id) ON DELETE CASCADE;

CREATE INDEX idx_modules_parent_id ON public.modules(parent_id);
