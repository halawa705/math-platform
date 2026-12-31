-- ============================================================================
-- 20261231_launch_rls_lockdown.sql
-- Final launch RLS lockdown (applied ONLY after server proxy APIs went live):
-- 1) Revokes anon/authenticated writes on platform_ssot_state and secondary tables.
-- 2) Revokes anon/authenticated direct SELECT on platform_ssot_state and exam_submissions.
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'platform_ssot_state',
    'curriculum_units',
    'curriculum_tree',
    'homework_assignments',
    'homework_submissions',
    'drive_archived_documents'
  ]
  LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('DROP POLICY IF EXISTS allow_public_insert ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS allow_public_update ON public.%I', tbl);
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM anon, authenticated', tbl);
    END IF;
  END LOOP;
END $$;

DROP POLICY IF EXISTS allow_public_select ON public.platform_ssot_state;
REVOKE SELECT ON public.platform_ssot_state FROM anon, authenticated;

DROP POLICY IF EXISTS allow_public_select ON public.exam_submissions;
DROP POLICY IF EXISTS anon_read_submissions ON public.exam_submissions;
REVOKE SELECT ON public.exam_submissions FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
