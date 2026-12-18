-- ============================================================================
-- ترحيل إغلاق الصلاحيات قبل الإطلاق (Launch RLS Hardening)
-- تعليمات التشغيل المهمة:
-- 1. أضف أولاً متغير SUPABASE_SERVICE_ROLE_KEY في إعدادات Vercel ثم أعد النشر (Redeploy).
-- 2. بعد التأكد من وجود المفتاح في Vercel، انسخ هذا الملف وشغّله في Supabase SQL Editor.
-- الهدف: منع القراءة أو التعديل المباشر من المتصفح على الجداول الحساسة (الطلاب،
-- مفاتيح الإجابة، المحاولات، التسليمات، وبنك الألعاب)، وقصر الكتابة على الخادم فقط.
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'students',
    'electronic_exams',
    'exam_submissions',
    'exam_answer_keys',
    'exam_attempts',
    'game_question_bank'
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

-- حماية جدول مفاتيح الإجابات والمحاولات السرية بالكامل من القراءة المباشرة بالمفتاح العام
DO $$
BEGIN
  IF to_regclass('public.exam_answer_keys') IS NOT NULL THEN
    DROP POLICY IF EXISTS allow_public_select ON public.exam_answer_keys;
    REVOKE SELECT ON public.exam_answer_keys FROM anon, authenticated;
  END IF;
  IF to_regclass('public.exam_attempts') IS NOT NULL THEN
    DROP POLICY IF EXISTS allow_public_select ON public.exam_attempts;
    REVOKE SELECT ON public.exam_attempts FROM anon, authenticated;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
