-- Existing child rows remain lessons directly under their tracks. A module
-- heading is optional, so current sessions, progress, and PDFs keep their IDs.
ALTER TABLE public.modules
  ADD COLUMN module_group text;

ALTER TABLE public.modules
  ADD CONSTRAINT modules_module_group_child_only
  CHECK (module_group IS NULL OR (
    parent_id IS NOT NULL
    AND length(btrim(module_group)) BETWEEN 1 AND 100
  ));

COMMENT ON COLUMN public.modules.module_group IS
  'Optional module heading for a lesson within a track; null means a direct track lesson.';
