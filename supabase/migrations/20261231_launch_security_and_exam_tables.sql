-- ============================================================================
-- 20261231_launch_security_and_exam_tables.sql
-- Non-breaking launch preparation:
-- 1) Creates exam_answer_keys and exam_attempts tables with RLS locked to server.
-- 2) Adds missing result_json and started_at columns to exam_submissions.
-- 3) Removes leftover test attempt row from platform_ssot_state.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.exam_answer_keys (
  exam_code text PRIMARY KEY,
  answer_key jsonb NOT NULL,
  reveal_answers boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_attempts (
  exam_code text NOT NULL,
  student_code text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (exam_code, student_code)
);

ALTER TABLE public.exam_submissions
  ADD COLUMN IF NOT EXISTS result_json jsonb,
  ADD COLUMN IF NOT EXISTS started_at timestamptz;

ALTER TABLE public.exam_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.exam_answer_keys FROM anon, authenticated;
REVOKE ALL ON public.exam_attempts FROM anon, authenticated;

DELETE FROM public.platform_ssot_state
WHERE id = 'exam_attempt_meta__exam_reset_test__MATH-999111';

NOTIFY pgrst, 'reload schema';
