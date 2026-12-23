-- ============================================================================
-- 20261223_academy_nexus_unified_supabase.sql
-- Unified Supabase backend for academy_nexus (multi-tenant) + Math Platform
-- (Owner-Teacher exclusively). Zero Google Firebase dependency.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- 1. Extend public.students (Math Platform Owner-Teacher students ONLY)
-- ----------------------------------------------------------------------------
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS pin_hash TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS pin_salt TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS academy_id TEXT NOT NULL DEFAULT 'acad_halawa_math';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS registration_source TEXT NOT NULL DEFAULT 'website';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'students_approval_status_check'
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_approval_status_check
      CHECK (approval_status IN ('pending', 'approved', 'rejected'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'students_registration_source_check'
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_registration_source_check
      CHECK (registration_source IN ('website', 'app', 'invite_code'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_students_approval_status
  ON public.students (approval_status);
CREATE INDEX IF NOT EXISTS idx_students_grade_approved
  ON public.students (grade_id)
  WHERE approval_status = 'approved' AND is_active = TRUE;

-- Ensure public.students stays locked from direct anon/authenticated SELECT
DO $$
BEGIN
  IF to_regclass('public.students') IS NOT NULL THEN
    DROP POLICY IF EXISTS allow_public_select ON public.students;
    REVOKE SELECT ON public.students FROM anon, authenticated;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Shared Storage Bucket: student-avatars (1 GB free tier, <=512KB per photo)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-avatars',
  'student-avatars',
  TRUE,
  524288,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 524288,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "student_avatars_public_read" ON storage.objects;
CREATE POLICY "student_avatars_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'student-avatars');

DROP POLICY IF EXISTS "student_avatars_auth_insert" ON storage.objects;
CREATE POLICY "student_avatars_auth_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'student-avatars');

DROP POLICY IF EXISTS "student_avatars_auth_update" ON storage.objects;
CREATE POLICY "student_avatars_auth_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'student-avatars')
  WITH CHECK (bucket_id = 'student-avatars');

-- ----------------------------------------------------------------------------
-- 3. Unified Multi-Tenant Tables for academy_nexus
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.nexus_academies (
  academy_id TEXT PRIMARY KEY,
  owner_uid UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  center_code TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL DEFAULT '',
  is_owner_math_platform BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nexus_academies_owner_uid
  ON public.nexus_academies (owner_uid);

CREATE TABLE IF NOT EXISTS public.nexus_sync_documents (
  academy_id TEXT NOT NULL REFERENCES public.nexus_academies(academy_id) ON DELETE CASCADE,
  collection_name TEXT NOT NULL,
  document_id TEXT NOT NULL,
  hlc_timestamp TEXT NOT NULL DEFAULT '',
  updated_at_epoch_ms BIGINT NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  owner_student_id TEXT,
  owner_teacher_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (academy_id, collection_name, document_id)
);

CREATE INDEX IF NOT EXISTS idx_nexus_sync_delta
  ON public.nexus_sync_documents (academy_id, collection_name, updated_at_epoch_ms);
CREATE INDEX IF NOT EXISTS idx_nexus_sync_student
  ON public.nexus_sync_documents (academy_id, owner_student_id)
  WHERE owner_student_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_nexus_sync_teacher
  ON public.nexus_sync_documents (academy_id, owner_teacher_id)
  WHERE owner_teacher_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.nexus_member_credentials (
  academy_id TEXT NOT NULL REFERENCES public.nexus_academies(academy_id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('teacher', 'accountant', 'student')),
  entity_id TEXT NOT NULL,
  identifier_primary TEXT NOT NULL,
  identifier_phone TEXT,
  parent_phone TEXT,
  display_name_ar TEXT NOT NULL DEFAULT '',
  grade_id TEXT,
  avatar_url TEXT,
  pin_hash TEXT NOT NULL,
  pin_salt TEXT NOT NULL,
  must_rotate_pin BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (academy_id, role, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_nexus_creds_lookup
  ON public.nexus_member_credentials (academy_id, role, lower(identifier_primary));
CREATE INDEX IF NOT EXISTS idx_nexus_creds_phone
  ON public.nexus_member_credentials (academy_id, role, identifier_phone, parent_phone);

CREATE TABLE IF NOT EXISTS public.nexus_device_sessions (
  token_hash TEXT PRIMARY KEY,
  academy_id TEXT NOT NULL REFERENCES public.nexus_academies(academy_id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'accountant', 'teacher', 'student')),
  entity_id TEXT NOT NULL,
  sibling_ids TEXT[] NOT NULL DEFAULT '{}',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nexus_device_sessions_academy
  ON public.nexus_device_sessions (academy_id, role, entity_id);

CREATE TABLE IF NOT EXISTS public.nexus_auth_rate_limits (
  scope_key TEXT PRIMARY KEY,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.math_platform_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grade_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('exam', 'homework', 'booklet', 'review', 'video', 'honor_roll', 'announcement')),
  title_ar TEXT NOT NULL,
  body_ar TEXT NOT NULL DEFAULT '',
  lesson_title_ar TEXT NOT NULL DEFAULT '',
  unit_title_ar TEXT NOT NULL DEFAULT '',
  external_item_id TEXT NOT NULL,
  deep_link_tab TEXT NOT NULL DEFAULT 'overview',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (kind, grade_id, external_item_id)
);

CREATE INDEX IF NOT EXISTS idx_math_notif_grade_created
  ON public.math_platform_notifications (grade_id, created_at DESC);

-- Enable RLS on ALL new tables
ALTER TABLE public.nexus_academies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexus_sync_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexus_member_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexus_device_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexus_auth_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.math_platform_notifications ENABLE ROW LEVEL SECURITY;

-- Grants & RLS Policies
GRANT SELECT, INSERT, UPDATE ON public.nexus_academies TO authenticated;
REVOKE ALL ON public.nexus_academies FROM anon;

DROP POLICY IF EXISTS "nexus_academies_owner_select" ON public.nexus_academies;
CREATE POLICY "nexus_academies_owner_select"
  ON public.nexus_academies FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = owner_uid);

DROP POLICY IF EXISTS "nexus_academies_owner_insert" ON public.nexus_academies;
CREATE POLICY "nexus_academies_owner_insert"
  ON public.nexus_academies FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = owner_uid);

DROP POLICY IF EXISTS "nexus_academies_owner_update" ON public.nexus_academies;
CREATE POLICY "nexus_academies_owner_update"
  ON public.nexus_academies FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = owner_uid)
  WITH CHECK ((select auth.uid()) = owner_uid);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexus_sync_documents TO authenticated;
REVOKE ALL ON public.nexus_sync_documents FROM anon;

DROP POLICY IF EXISTS "nexus_sync_owner_all" ON public.nexus_sync_documents;
CREATE POLICY "nexus_sync_owner_all"
  ON public.nexus_sync_documents FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.nexus_academies a
      WHERE a.academy_id = nexus_sync_documents.academy_id
        AND a.owner_uid = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.nexus_academies a
      WHERE a.academy_id = nexus_sync_documents.academy_id
        AND a.owner_uid = (select auth.uid())
    )
  );

-- Lock server-only credential/session/rate-limit tables completely from direct client API access
REVOKE ALL ON public.nexus_member_credentials FROM anon, authenticated;
REVOKE ALL ON public.nexus_device_sessions FROM anon, authenticated;
REVOKE ALL ON public.nexus_auth_rate_limits FROM anon, authenticated;

-- Math Platform notifications: non-sensitive grade alerts readable by apps & website
REVOKE ALL ON public.math_platform_notifications FROM anon, authenticated;
GRANT SELECT ON public.math_platform_notifications TO anon, authenticated;

DROP POLICY IF EXISTS "math_notifications_public_select" ON public.math_platform_notifications;
CREATE POLICY "math_notifications_public_select"
  ON public.math_platform_notifications FOR SELECT
  TO anon, authenticated
  USING (TRUE);

-- ----------------------------------------------------------------------------
-- 4. Pure Helper Functions (RBAC & Phone Normalization)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._nexus_is_dummy_phone(p_phone TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean TEXT := COALESCE(regexp_replace(p_phone, '[^0-9]', '', 'g'), '');
BEGIN
  IF length(v_clean) < 10 THEN RETURN TRUE; END IF;
  IF v_clean IN ('01000000000','01111111111','01222222222','01555555555','01234567890') THEN
    RETURN TRUE;
  END IF;
  RETURN v_clean ~ '(\d)\1{7,}';
END;
$$;

CREATE OR REPLACE FUNCTION public._nexus_canon_phone(p_raw TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v TEXT := COALESCE(p_raw, '');
BEGIN
  v := translate(v, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  v := regexp_replace(v, '[^0-9]', '', 'g');
  IF v LIKE '0020%' THEN v := substring(v FROM 5); END IF;
  IF v LIKE '20%' AND length(v) = 12 THEN v := substring(v FROM 3); END IF;
  IF length(v) = 10 AND v ~ '^1[0125]' THEN v := '0' || v; END IF;
  RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION public._nexus_is_allowed_collection_read(p_role TEXT, p_col TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF p_role = 'admin' THEN RETURN TRUE; END IF;
  IF p_role = 'accountant' THEN
    RETURN p_col = ANY(ARRAY[
      'academy_profile_v3','subjects_catalog_v3','classrooms_halls_v3',
      'teachers_directory_v3','students_directory_v3','study_groups_v3',
      'weekly_schedules_v3','class_sessions_v3','session_attendance_v3',
      'financial_ledger_v3','center_expenses_v3','teacher_payouts_v3',
      'automation_rules_v3'
    ]);
  END IF;
  IF p_role = 'teacher' THEN
    RETURN p_col = ANY(ARRAY[
      'academy_profile_v3','subjects_catalog_v3','classrooms_halls_v3',
      'teachers_directory_v3','students_directory_v3','study_groups_v3',
      'weekly_schedules_v3','class_sessions_v3','session_attendance_v3',
      'financial_ledger_v3','teacher_payouts_v3','grading_equations_v3',
      'daily_session_grades_v3','exam_definitions_v3','exam_score_entries_v3',
      'star_podium_locks_v3','gamification_ledger_v3','cosmetic_catalog_v3',
      'student_inventories_v3','power_card_tickets_v3','unlocked_badges_v3',
      'internal_announcements_v3','persistent_msg_outbox_v3',
      'math_platform_alerts_v3','math_platform_exams_v3','pin_reset_requests_v3'
    ]);
  END IF;
  IF p_role = 'student' THEN
    RETURN p_col = ANY(ARRAY[
      'academy_profile_v3','subjects_catalog_v3','classrooms_halls_v3',
      'study_groups_v3','weekly_schedules_v3','star_podium_locks_v3',
      'cosmetic_catalog_v3','internal_announcements_v3','math_platform_alerts_v3',
      'students_directory_v3','session_attendance_v3','financial_ledger_v3',
      'daily_session_grades_v3','exam_score_entries_v3','gamification_ledger_v3',
      'student_inventories_v3','power_card_tickets_v3','unlocked_badges_v3',
      'math_platform_exams_v3'
    ]);
  END IF;
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public._nexus_is_allowed_collection_write(p_role TEXT, p_col TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF p_role = 'admin' THEN RETURN TRUE; END IF;
  IF p_role = 'accountant' THEN
    RETURN p_col = ANY(ARRAY[
      'academy_profile_v3','subjects_catalog_v3','classrooms_halls_v3',
      'teachers_directory_v3','students_directory_v3','study_groups_v3',
      'weekly_schedules_v3','class_sessions_v3','session_attendance_v3',
      'financial_ledger_v3','center_expenses_v3','teacher_payouts_v3',
      'automation_rules_v3'
    ]);
  END IF;
  IF p_role = 'teacher' THEN
    RETURN p_col = ANY(ARRAY[
      'grading_equations_v3','daily_session_grades_v3','exam_definitions_v3',
      'exam_score_entries_v3','star_podium_locks_v3','gamification_ledger_v3',
      'cosmetic_catalog_v3','power_card_tickets_v3','unlocked_badges_v3',
      'persistent_msg_outbox_v3','math_platform_alerts_v3','pin_reset_requests_v3'
    ]);
  END IF;
  IF p_role = 'student' THEN
    RETURN p_col = ANY(ARRAY[
      'gamification_ledger_v3','student_inventories_v3','power_card_tickets_v3',
      'unlocked_badges_v3','math_platform_exams_v3','pin_reset_requests_v3'
    ]);
  END IF;
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public._nexus_is_student_scoped_collection(p_col TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_col = ANY(ARRAY[
    'students_directory_v3','session_attendance_v3','financial_ledger_v3',
    'daily_session_grades_v3','exam_score_entries_v3','gamification_ledger_v3',
    'student_inventories_v3','power_card_tickets_v3','unlocked_badges_v3',
    'math_platform_exams_v3'
  ]);
$$;

-- ----------------------------------------------------------------------------
-- 5. Internal Caller Resolver (Admin JWT OR Device Session Token)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._nexus_resolve_caller(
  p_academy_id TEXT,
  p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE(
  caller_role TEXT,
  caller_entity_id TEXT,
  caller_sibling_ids TEXT[],
  is_owner_admin BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_token_hash TEXT;
BEGIN
  IF v_uid IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.nexus_academies a
    WHERE a.academy_id = p_academy_id AND a.owner_uid = v_uid
  ) THEN
    RETURN QUERY SELECT 'admin'::TEXT, v_uid::TEXT, ARRAY[]::TEXT[], TRUE;
    RETURN;
  END IF;

  IF p_session_token IS NOT NULL AND length(btrim(p_session_token)) >= 20 THEN
    v_token_hash := encode(extensions.digest(btrim(p_session_token), 'sha256'), 'hex');
    RETURN QUERY
      SELECT s.role, s.entity_id, s.sibling_ids, (s.role = 'admin')
      FROM public.nexus_device_sessions s
      WHERE s.token_hash = v_token_hash
        AND s.academy_id = p_academy_id
        AND s.expires_at > NOW()
      LIMIT 1;
    RETURN;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._nexus_resolve_caller(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Public RPC: Student Avatars Only (Zero PII) for Honor Roll & Portal
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_student_public_avatars(p_student_codes TEXT[])
RETURNS TABLE(student_code TEXT, avatar_url TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.student_code, s.avatar_url
  FROM public.students s
  WHERE s.approval_status = 'approved'
    AND s.is_active = TRUE
    AND s.avatar_url IS NOT NULL
    AND btrim(s.avatar_url) <> ''
    AND s.student_code = ANY(p_student_codes);
$$;

REVOKE EXECUTE ON FUNCTION public.get_student_public_avatars(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_public_avatars(TEXT[]) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. RPC: Register or Link Owner Academy (Multi-Tenant Safe)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nexus_register_or_link_academy(
  p_academy_id TEXT,
  p_center_code TEXT,
  p_name_ar TEXT DEFAULT '',
  p_claim_owner_math BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_acad_id TEXT := btrim(COALESCE(p_academy_id, ''));
  v_code TEXT := btrim(COALESCE(p_center_code, ''));
  v_existing public.nexus_academies%ROWTYPE;
  v_owner_math_taken BOOLEAN;
  v_grant_math BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;
  IF v_acad_id = '' THEN
    RAISE EXCEPTION 'INVALID_ACADEMY_ID';
  END IF;
  IF v_code = '' THEN
    v_code := v_acad_id;
  END IF;

  SELECT * INTO v_existing FROM public.nexus_academies WHERE academy_id = v_acad_id;
  IF FOUND AND v_existing.owner_uid <> v_uid THEN
    RAISE EXCEPTION 'ACADEMY_OWNED_BY_ANOTHER_USER';
  END IF;

  IF p_claim_owner_math THEN
    SELECT EXISTS (
      SELECT 1 FROM public.nexus_academies
      WHERE is_owner_math_platform = TRUE AND academy_id <> v_acad_id
    ) INTO v_owner_math_taken;
    IF NOT v_owner_math_taken THEN
      v_grant_math := TRUE;
    END IF;
  END IF;

  INSERT INTO public.nexus_academies (academy_id, owner_uid, center_code, name_ar, is_owner_math_platform, updated_at)
  VALUES (v_acad_id, v_uid, v_code, COALESCE(p_name_ar, ''), v_grant_math, NOW())
  ON CONFLICT (academy_id) DO UPDATE SET
    center_code = EXCLUDED.center_code,
    name_ar = CASE WHEN EXCLUDED.name_ar <> '' THEN EXCLUDED.name_ar ELSE public.nexus_academies.name_ar END,
    is_owner_math_platform = CASE
      WHEN public.nexus_academies.is_owner_math_platform THEN TRUE
      ELSE v_grant_math
    END,
    updated_at = NOW();

  SELECT * INTO v_existing FROM public.nexus_academies WHERE academy_id = v_acad_id;
  RETURN jsonb_build_object(
    'academyId', v_existing.academy_id,
    'centerCode', v_existing.center_code,
    'nameAr', v_existing.name_ar,
    'isOwnerMathPlatform', v_existing.is_owner_math_platform
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_register_or_link_academy(TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexus_register_or_link_academy(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 8. RPCs: Cross-Device Member Login (Salt + Verify + Rate Limit + Session)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nexus_get_login_salt(
  p_center_code TEXT,
  p_role TEXT,
  p_identifier TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code TEXT := btrim(translate(COALESCE(p_center_code, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'));
  v_role TEXT := lower(btrim(COALESCE(p_role, '')));
  v_ident TEXT := btrim(translate(COALESCE(p_identifier, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'));
  v_phone TEXT := public._nexus_canon_phone(v_ident);
  v_academy_id TEXT;
  v_salts JSONB;
  v_dummy_salt TEXT;
BEGIN
  v_dummy_salt := encode(substring(extensions.digest(v_code || ':' || v_role || ':' || lower(v_ident), 'sha256') FROM 1 FOR 16), 'base64');

  IF v_code = '' OR v_ident = '' OR v_role NOT IN ('teacher', 'accountant', 'student') THEN
    RETURN jsonb_build_object('salts', jsonb_build_array(jsonb_build_object('entityId', '_none', 'pinSalt', v_dummy_salt)));
  END IF;

  SELECT a.academy_id INTO v_academy_id
  FROM public.nexus_academies a
  WHERE lower(a.center_code) = lower(v_code) OR lower(a.academy_id) = lower(v_code)
  LIMIT 1;

  IF v_academy_id IS NULL THEN
    RETURN jsonb_build_object('salts', jsonb_build_array(jsonb_build_object('entityId', '_none', 'pinSalt', v_dummy_salt)));
  END IF;

  SELECT jsonb_agg(jsonb_build_object('entityId', c.entity_id, 'pinSalt', c.pin_salt))
  INTO v_salts
  FROM public.nexus_member_credentials c
  WHERE c.academy_id = v_academy_id
    AND c.role = v_role
    AND c.is_active = TRUE
    AND (
      lower(c.identifier_primary) = lower(v_ident)
      OR (v_phone <> '' AND (c.identifier_phone = v_phone OR c.parent_phone = v_phone))
    );

  IF v_salts IS NULL OR jsonb_array_length(v_salts) = 0 THEN
    v_salts := jsonb_build_array(jsonb_build_object('entityId', '_none', 'pinSalt', v_dummy_salt));
  END IF;

  RETURN jsonb_build_object('salts', v_salts);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_get_login_salt(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_get_login_salt(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nexus_verify_member_login(
  p_center_code TEXT,
  p_role TEXT,
  p_identifier TEXT,
  p_pin_hashes JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code TEXT := btrim(translate(COALESCE(p_center_code, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'));
  v_role TEXT := lower(btrim(COALESCE(p_role, '')));
  v_ident TEXT := btrim(translate(COALESCE(p_identifier, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'));
  v_phone TEXT := public._nexus_canon_phone(v_ident);
  v_scope TEXT := v_role || ':' || lower(v_code) || ':' || lower(v_ident);
  v_rl public.nexus_auth_rate_limits%ROWTYPE;
  v_acad public.nexus_academies%ROWTYPE;
  v_cred public.nexus_member_credentials%ROWTYPE;
  v_matched BOOLEAN := FALSE;
  v_raw_token TEXT;
  v_token_hash TEXT;
  v_sibling_ids TEXT[] := ARRAY[]::TEXT[];
  v_siblings_json JSONB := '[]'::JSONB;
  v_item JSONB;
BEGIN
  IF v_code = '' OR v_ident = '' OR v_role NOT IN ('teacher', 'accountant', 'student') THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'INVALID_INPUT');
  END IF;

  SELECT * INTO v_rl FROM public.nexus_auth_rate_limits WHERE scope_key = v_scope;
  IF FOUND AND v_rl.locked_until IS NOT NULL AND v_rl.locked_until > NOW() THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'RATE_LIMITED',
      'remainingSeconds', GREATEST(1, EXTRACT(EPOCH FROM (v_rl.locked_until - NOW()))::INT)
    );
  END IF;

  SELECT * INTO v_acad
  FROM public.nexus_academies a
  WHERE lower(a.center_code) = lower(v_code) OR lower(a.academy_id) = lower(v_code)
  LIMIT 1;

  IF FOUND AND jsonb_typeof(p_pin_hashes) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_pin_hashes) LOOP
      SELECT * INTO v_cred
      FROM public.nexus_member_credentials c
      WHERE c.academy_id = v_acad.academy_id
        AND c.role = v_role
        AND c.entity_id = (v_item->>'entityId')
        AND c.is_active = TRUE
        AND (
          lower(c.identifier_primary) = lower(v_ident)
          OR (v_phone <> '' AND (c.identifier_phone = v_phone OR c.parent_phone = v_phone))
        )
        AND extensions.hmac(convert_to(c.pin_hash, 'UTF8'), convert_to('nexus_pin_cmp', 'UTF8'), 'sha256')
          = extensions.hmac(convert_to(COALESCE(v_item->>'pinHash', ''), 'UTF8'), convert_to('nexus_pin_cmp', 'UTF8'), 'sha256')
      LIMIT 1;
      IF FOUND THEN
        v_matched := TRUE;
        EXIT;
      END IF;
    END LOOP;
  END IF;

  IF NOT v_matched THEN
    INSERT INTO public.nexus_auth_rate_limits (scope_key, failed_attempts, locked_until, updated_at)
    VALUES (v_scope, 1, NULL, NOW())
    ON CONFLICT (scope_key) DO UPDATE SET
      failed_attempts = CASE
        WHEN public.nexus_auth_rate_limits.locked_until IS NOT NULL AND public.nexus_auth_rate_limits.locked_until <= NOW() THEN 1
        ELSE public.nexus_auth_rate_limits.failed_attempts + 1
      END,
      locked_until = CASE
        WHEN (CASE
          WHEN public.nexus_auth_rate_limits.locked_until IS NOT NULL AND public.nexus_auth_rate_limits.locked_until <= NOW() THEN 1
          ELSE public.nexus_auth_rate_limits.failed_attempts + 1
        END) >= 5 THEN NOW() + INTERVAL '15 minutes'
        ELSE NULL
      END,
      updated_at = NOW();
    RETURN jsonb_build_object('ok', FALSE, 'error', 'INVALID_CREDENTIALS');
  END IF;

  DELETE FROM public.nexus_auth_rate_limits WHERE scope_key = v_scope;

  IF v_role = 'student' THEN
    IF v_cred.parent_phone IS NOT NULL AND NOT public._nexus_is_dummy_phone(v_cred.parent_phone) THEN
      SELECT
        COALESCE(array_agg(s.entity_id ORDER BY s.display_name_ar), ARRAY[v_cred.entity_id]),
        COALESCE(jsonb_agg(jsonb_build_object(
          'studentId', s.entity_id,
          'fullNameAr', s.display_name_ar,
          'gradeId', COALESCE(s.grade_id, 'prep-3'),
          'studentCode', s.identifier_primary,
          'avatarUrl', s.avatar_url
        ) ORDER BY s.display_name_ar), '[]'::JSONB)
      INTO v_sibling_ids, v_siblings_json
      FROM public.nexus_member_credentials s
      WHERE s.academy_id = v_acad.academy_id
        AND s.role = 'student'
        AND s.is_active = TRUE
        AND (s.entity_id = v_cred.entity_id OR s.parent_phone = v_cred.parent_phone);
    ELSE
      v_sibling_ids := ARRAY[v_cred.entity_id];
      v_siblings_json := jsonb_build_array(jsonb_build_object(
        'studentId', v_cred.entity_id,
        'fullNameAr', v_cred.display_name_ar,
        'gradeId', COALESCE(v_cred.grade_id, 'prep-3'),
        'studentCode', v_cred.identifier_primary,
        'avatarUrl', v_cred.avatar_url
      ));
    END IF;
  END IF;

  v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');

  INSERT INTO public.nexus_device_sessions (token_hash, academy_id, role, entity_id, sibling_ids, expires_at)
  VALUES (v_token_hash, v_acad.academy_id, v_role, v_cred.entity_id, v_sibling_ids, NOW() + INTERVAL '90 days');

  RETURN jsonb_build_object(
    'ok', TRUE,
    'sessionToken', v_raw_token,
    'academyId', v_acad.academy_id,
    'centerCode', v_acad.center_code,
    'isOwnerMathPlatform', v_acad.is_owner_math_platform,
    'role', v_role,
    'entityId', v_cred.entity_id,
    'studentCode', v_cred.identifier_primary,
    'displayNameAr', v_cred.display_name_ar,
    'gradeId', COALESCE(v_cred.grade_id, 'prep-3'),
    'avatarUrl', v_cred.avatar_url,
    'mustRotatePin', v_cred.must_rotate_pin,
    'siblings', v_siblings_json
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_verify_member_login(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_verify_member_login(TEXT, TEXT, TEXT, JSONB) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 9. RPC: Upsert Member Credential (+ Auto-Mirror Owner Students -> Website)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nexus_upsert_member_credential(
  p_academy_id TEXT,
  p_role TEXT,
  p_entity_id TEXT,
  p_identifier_primary TEXT,
  p_identifier_phone TEXT,
  p_parent_phone TEXT,
  p_display_name_ar TEXT,
  p_grade_id TEXT,
  p_avatar_url TEXT,
  p_pin_hash TEXT,
  p_pin_salt TEXT,
  p_must_rotate_pin BOOLEAN DEFAULT FALSE,
  p_is_active BOOLEAN DEFAULT TRUE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_service BOOLEAN := COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role';
  v_is_owner_math BOOLEAN := FALSE;
  v_phone TEXT := NULLIF(public._nexus_canon_phone(p_identifier_phone), '');
  v_parent_phone TEXT := NULLIF(public._nexus_canon_phone(p_parent_phone), '');
BEGIN
  IF NOT v_is_service THEN
    IF v_uid IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.nexus_academies a
      WHERE a.academy_id = p_academy_id AND a.owner_uid = v_uid
    ) THEN
      RAISE EXCEPTION 'PERMISSION_DENIED';
    END IF;
  END IF;

  IF p_role NOT IN ('teacher', 'accountant', 'student') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;
  IF btrim(COALESCE(p_pin_hash, '')) = '' OR btrim(COALESCE(p_pin_salt, '')) = '' THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.nexus_member_credentials (
    academy_id, role, entity_id, identifier_primary, identifier_phone, parent_phone,
    display_name_ar, grade_id, avatar_url, pin_hash, pin_salt, must_rotate_pin, is_active, updated_at
  )
  VALUES (
    p_academy_id, p_role, p_entity_id, btrim(p_identifier_primary), v_phone, v_parent_phone,
    COALESCE(p_display_name_ar, ''), p_grade_id, NULLIF(btrim(COALESCE(p_avatar_url, '')), ''),
    p_pin_hash, p_pin_salt, COALESCE(p_must_rotate_pin, FALSE), COALESCE(p_is_active, TRUE), NOW()
  )
  ON CONFLICT (academy_id, role, entity_id) DO UPDATE SET
    identifier_primary = EXCLUDED.identifier_primary,
    identifier_phone = EXCLUDED.identifier_phone,
    parent_phone = EXCLUDED.parent_phone,
    display_name_ar = EXCLUDED.display_name_ar,
    grade_id = EXCLUDED.grade_id,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.nexus_member_credentials.avatar_url),
    pin_hash = EXCLUDED.pin_hash,
    pin_salt = EXCLUDED.pin_salt,
    must_rotate_pin = EXCLUDED.must_rotate_pin,
    is_active = EXCLUDED.is_active,
    updated_at = NOW();

  SELECT is_owner_math_platform INTO v_is_owner_math
  FROM public.nexus_academies WHERE academy_id = p_academy_id;

  IF v_is_owner_math AND p_role = 'student' THEN
    INSERT INTO public.students (
      student_code, alt_numeric_code, full_name, grade_id, phone, parent_phone,
      pin_hash, pin_salt, avatar_url, academy_id, approval_status, registration_source,
      is_active, updated_at
    )
    VALUES (
      btrim(p_identifier_primary),
      regexp_replace(btrim(p_identifier_primary), '^MATH-', '', 'i'),
      COALESCE(p_display_name_ar, ''),
      COALESCE(p_grade_id, 'prep-3'),
      COALESCE(v_phone, v_parent_phone),
      v_parent_phone,
      p_pin_hash,
      p_pin_salt,
      NULLIF(btrim(COALESCE(p_avatar_url, '')), ''),
      p_academy_id,
      'approved',
      'app',
      COALESCE(p_is_active, TRUE),
      NOW()
    )
    ON CONFLICT (student_code) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      grade_id = EXCLUDED.grade_id,
      phone = COALESCE(EXCLUDED.phone, public.students.phone),
      parent_phone = COALESCE(EXCLUDED.parent_phone, public.students.parent_phone),
      pin_hash = EXCLUDED.pin_hash,
      pin_salt = EXCLUDED.pin_salt,
      avatar_url = COALESCE(EXCLUDED.avatar_url, public.students.avatar_url),
      academy_id = EXCLUDED.academy_id,
      approval_status = 'approved',
      is_active = EXCLUDED.is_active,
      updated_at = NOW();
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_upsert_member_credential(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexus_upsert_member_credential(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 10. RPCs: Bidirectional RBAC-Scoped Delta Sync (Push & Pull)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nexus_push_sync_batch(
  p_academy_id TEXT,
  p_batch JSONB,
  p_session_token TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT;
  v_entity_id TEXT;
  v_siblings TEXT[];
  v_is_admin BOOLEAN;
  v_item JSONB;
  v_col TEXT;
  v_doc_id TEXT;
  v_owner_stu TEXT;
  v_owner_tch TEXT;
  v_hlc TEXT;
  v_updated_ms BIGINT;
  v_payload TEXT;
  v_written INT := 0;
BEGIN
  SELECT c.caller_role, c.caller_entity_id, c.caller_sibling_ids, c.is_owner_admin
  INTO v_role, v_entity_id, v_siblings, v_is_admin
  FROM public._nexus_resolve_caller(p_academy_id, p_session_token) c;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'PERMISSION_DENIED';
  END IF;

  IF jsonb_typeof(p_batch) <> 'array' THEN
    RETURN jsonb_build_object('written', 0);
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_batch) LOOP
    v_col := btrim(COALESCE(v_item->>'collectionName', ''));
    v_doc_id := btrim(COALESCE(v_item->>'documentId', ''));
    v_hlc := COALESCE(v_item->>'hlcTimestamp', '');
    v_updated_ms := COALESCE((v_item->>'updatedAtEpochMs')::BIGINT, 0);
    v_payload := COALESCE(v_item->>'payloadJson', '');
    v_owner_stu := NULLIF(btrim(COALESCE(v_item->>'ownerStudentId', '')), '');
    v_owner_tch := NULLIF(btrim(COALESCE(v_item->>'ownerTeacherId', '')), '');

    IF v_col = '' OR v_doc_id = '' OR v_payload = '' THEN CONTINUE; END IF;
    IF NOT public._nexus_is_allowed_collection_write(v_role, v_col) THEN CONTINUE; END IF;

    IF v_role = 'student' THEN
      IF v_owner_stu IS NULL OR NOT (v_owner_stu = v_entity_id OR v_owner_stu = ANY(v_siblings)) THEN
        CONTINUE;
      END IF;
    ELSIF v_role = 'teacher' THEN
      IF v_owner_tch IS NOT NULL AND v_owner_tch <> v_entity_id THEN
        CONTINUE;
      END IF;
    END IF;

    INSERT INTO public.nexus_sync_documents (
      academy_id, collection_name, document_id, hlc_timestamp,
      updated_at_epoch_ms, payload_json, owner_student_id, owner_teacher_id, updated_at
    )
    VALUES (
      p_academy_id, v_col, v_doc_id, v_hlc,
      v_updated_ms, v_payload, v_owner_stu, v_owner_tch, NOW()
    )
    ON CONFLICT (academy_id, collection_name, document_id) DO UPDATE SET
      hlc_timestamp = EXCLUDED.hlc_timestamp,
      updated_at_epoch_ms = EXCLUDED.updated_at_epoch_ms,
      payload_json = EXCLUDED.payload_json,
      owner_student_id = COALESCE(EXCLUDED.owner_student_id, public.nexus_sync_documents.owner_student_id),
      owner_teacher_id = COALESCE(EXCLUDED.owner_teacher_id, public.nexus_sync_documents.owner_teacher_id),
      updated_at = NOW()
    WHERE EXCLUDED.updated_at_epoch_ms >= public.nexus_sync_documents.updated_at_epoch_ms;

    v_written := v_written + 1;
  END LOOP;

  RETURN jsonb_build_object('written', v_written);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_push_sync_batch(TEXT, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_push_sync_batch(TEXT, JSONB, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nexus_pull_sync_deltas(
  p_academy_id TEXT,
  p_collection_name TEXT,
  p_since_epoch_ms BIGINT DEFAULT 0,
  p_session_token TEXT DEFAULT NULL
)
RETURNS TABLE(
  document_id TEXT,
  hlc_timestamp TEXT,
  updated_at_epoch_ms BIGINT,
  payload_json TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT;
  v_entity_id TEXT;
  v_siblings TEXT[];
  v_is_admin BOOLEAN;
BEGIN
  SELECT c.caller_role, c.caller_entity_id, c.caller_sibling_ids, c.is_owner_admin
  INTO v_role, v_entity_id, v_siblings, v_is_admin
  FROM public._nexus_resolve_caller(p_academy_id, p_session_token) c;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'PERMISSION_DENIED';
  END IF;

  IF NOT public._nexus_is_allowed_collection_read(v_role, p_collection_name) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT d.document_id, d.hlc_timestamp, d.updated_at_epoch_ms, d.payload_json
    FROM public.nexus_sync_documents d
    WHERE d.academy_id = p_academy_id
      AND d.collection_name = p_collection_name
      AND d.updated_at_epoch_ms > COALESCE(p_since_epoch_ms, 0)
      AND (
        v_role IN ('admin', 'accountant')
        OR (v_role = 'teacher' AND (d.owner_teacher_id IS NULL OR d.owner_teacher_id = '' OR d.owner_teacher_id = v_entity_id))
        OR (v_role = 'student' AND (
          NOT public._nexus_is_student_scoped_collection(p_collection_name)
          OR (d.owner_student_id IS NOT NULL AND (d.owner_student_id = v_entity_id OR d.owner_student_id = ANY(v_siblings)))
        ))
      )
    ORDER BY d.updated_at_epoch_ms ASC
    LIMIT 1000;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_pull_sync_deltas(TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_pull_sync_deltas(TEXT, TEXT, BIGINT, TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 11. RPC: Unified Student Avatar URL Update (App <-> Website Honor Roll)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nexus_update_student_avatar_url(
  p_academy_id TEXT,
  p_student_id TEXT,
  p_student_code TEXT,
  p_avatar_url TEXT,
  p_session_token TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT;
  v_entity_id TEXT;
  v_siblings TEXT[];
  v_is_admin BOOLEAN;
  v_is_service BOOLEAN := COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role';
  v_is_owner_math BOOLEAN := FALSE;
  v_clean_url TEXT := NULLIF(btrim(COALESCE(p_avatar_url, '')), '');
  v_doc_payload TEXT;
  v_now_ms BIGINT := (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT;
BEGIN
  IF NOT v_is_service THEN
    SELECT c.caller_role, c.caller_entity_id, c.caller_sibling_ids, c.is_owner_admin
    INTO v_role, v_entity_id, v_siblings, v_is_admin
    FROM public._nexus_resolve_caller(p_academy_id, p_session_token) c;

    IF v_role IS NULL THEN
      RAISE EXCEPTION 'PERMISSION_DENIED';
    END IF;
    IF v_role NOT IN ('admin', 'accountant')
       AND NOT (v_role = 'student' AND (p_student_id = v_entity_id OR p_student_id = ANY(v_siblings))) THEN
      RAISE EXCEPTION 'PERMISSION_DENIED';
    END IF;
  END IF;

  UPDATE public.nexus_member_credentials
  SET avatar_url = v_clean_url, updated_at = NOW()
  WHERE academy_id = p_academy_id
    AND role = 'student'
    AND (entity_id = p_student_id OR lower(identifier_primary) = lower(COALESCE(p_student_code, '')));

  SELECT payload_json INTO v_doc_payload
  FROM public.nexus_sync_documents
  WHERE academy_id = p_academy_id
    AND collection_name = 'students_directory_v3'
    AND document_id = p_student_id;

  IF v_doc_payload IS NOT NULL THEN
    BEGIN
      UPDATE public.nexus_sync_documents
      SET payload_json = jsonb_set(
            v_doc_payload::JSONB,
            '{avatarUrl}',
            CASE WHEN v_clean_url IS NULL THEN 'null'::JSONB ELSE to_jsonb(v_clean_url) END,
            TRUE
          )::TEXT,
          updated_at_epoch_ms = GREATEST(updated_at_epoch_ms + 1, v_now_ms),
          updated_at = NOW()
      WHERE academy_id = p_academy_id
        AND collection_name = 'students_directory_v3'
        AND document_id = p_student_id;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  SELECT is_owner_math_platform INTO v_is_owner_math
  FROM public.nexus_academies WHERE academy_id = p_academy_id;

  IF v_is_owner_math AND COALESCE(btrim(p_student_code), '') <> '' THEN
    UPDATE public.students
    SET avatar_url = v_clean_url, updated_at = NOW()
    WHERE lower(student_code) = lower(btrim(p_student_code));
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_update_student_avatar_url(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_update_student_avatar_url(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 12. RPCs: Session Token Validation (Server Route) & Logout Revocation
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nexus_validate_session_token(p_session_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_hash TEXT;
  v_sess public.nexus_device_sessions%ROWTYPE;
BEGIN
  IF p_session_token IS NULL OR length(btrim(p_session_token)) < 20 THEN
    RETURN jsonb_build_object('valid', FALSE);
  END IF;
  v_hash := encode(extensions.digest(btrim(p_session_token), 'sha256'), 'hex');
  SELECT * INTO v_sess
  FROM public.nexus_device_sessions
  WHERE token_hash = v_hash AND expires_at > NOW()
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', FALSE);
  END IF;
  RETURN jsonb_build_object(
    'valid', TRUE,
    'academyId', v_sess.academy_id,
    'role', v_sess.role,
    'entityId', v_sess.entity_id,
    'siblingIds', to_jsonb(v_sess.sibling_ids)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_validate_session_token(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexus_validate_session_token(TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.nexus_revoke_session_token(p_session_token TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_hash TEXT;
BEGIN
  IF p_session_token IS NULL OR length(btrim(p_session_token)) < 20 THEN
    RETURN FALSE;
  END IF;
  v_hash := encode(extensions.digest(btrim(p_session_token), 'sha256'), 'hex');
  DELETE FROM public.nexus_device_sessions WHERE token_hash = v_hash;
  RETURN TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_revoke_session_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_revoke_session_token(TEXT) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
