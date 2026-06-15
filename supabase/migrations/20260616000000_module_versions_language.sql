-- Add language column to module_versions
ALTER TABLE public.module_versions 
ADD COLUMN language TEXT NOT NULL DEFAULT 'en';

-- By default, existing rows will have language = 'en'
