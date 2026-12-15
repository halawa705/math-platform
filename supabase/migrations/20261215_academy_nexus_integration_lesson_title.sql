-- ============================================================================
-- ترقية قاعدة البيانات لتكامل Academy Nexus ↔ Math Platform
-- يضيف عمود اسم الدرس (lesson_title_ar) في جداول المحتوى الثلاثة
-- ويضيف grade_id لجدول المذكرات لتمكين تصفية وإشعارات الصفوف بدقة.
-- ============================================================================

ALTER TABLE public.electronic_exams
  ADD COLUMN IF NOT EXISTS lesson_title_ar TEXT;

ALTER TABLE public.homework_assignments
  ADD COLUMN IF NOT EXISTS lesson_title_ar TEXT;

ALTER TABLE public.drive_archived_documents
  ADD COLUMN IF NOT EXISTS grade_id TEXT;

ALTER TABLE public.drive_archived_documents
  ADD COLUMN IF NOT EXISTS lesson_title_ar TEXT;

NOTIFY pgrst, 'reload schema';
