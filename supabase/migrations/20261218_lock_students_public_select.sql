-- ============================================================================
-- القفل النهائي لقراءة جدول الطلاب من المتصفح (Lock Students Public Select)
-- تعليمات التشغيل:
-- بعد التأكد من نشر تحديث `/api/teacher/students` ووجود `SUPABASE_SERVICE_ROLE_KEY`
-- في Vercel، شغّل هذا الملف في Supabase SQL Editor لإغلاق قراءة جدول `students`
-- بالمفتاح العام نهائياً بحيث لا يرى أي شخص أرقام الهواتف أو الأكواد السرية من المتصفح.
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.students') IS NOT NULL THEN
    DROP POLICY IF EXISTS allow_public_select ON public.students;
    REVOKE SELECT ON public.students FROM anon, authenticated;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
