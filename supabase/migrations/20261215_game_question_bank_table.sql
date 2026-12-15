-- ============================================================================
-- بنك أسئلة الألعاب التعليمية فائق الخفة (Math Platform -> Academy Nexus)
-- يحفظ فقط أسئلة الاختيار من متعدد النظيفة والمبسطة بدون رسومات أو جداول معقدة.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.game_question_bank (
  id TEXT PRIMARY KEY,
  grade_id TEXT NOT NULL,
  lesson_title_ar TEXT NOT NULL DEFAULT '',
  prompt_ar TEXT NOT NULL,
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_question_bank_grade ON public.game_question_bank (grade_id);

ALTER TABLE public.game_question_bank ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.game_question_bank TO anon, authenticated;

DROP POLICY IF EXISTS allow_public_select ON public.game_question_bank;
CREATE POLICY allow_public_select ON public.game_question_bank FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS allow_public_insert ON public.game_question_bank;
CREATE POLICY allow_public_insert ON public.game_question_bank FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS allow_public_update ON public.game_question_bank;
CREATE POLICY allow_public_update ON public.game_question_bank FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
