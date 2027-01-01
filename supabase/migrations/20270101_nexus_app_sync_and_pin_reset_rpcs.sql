-- Migration: 20270101_nexus_app_sync_and_pin_reset_rpcs.sql
-- Adds SECURITY DEFINER RPCs for Academy Nexus:
-- 1) nexus_sync_student_to_math_platform (owner/staff -> Math Platform students)
-- 2) nexus_pull_math_exam_submissions (Admin, Teacher & Student grade sync)
-- 3) nexus_student_quick_zero_pin_reset (Student app temporary 000000 PIN reset)

CREATE OR REPLACE FUNCTION public.nexus_sync_student_to_math_platform(
  p_student JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_owner_academy_id TEXT;
  v_code TEXT := btrim(COALESCE(p_student->>'student_code', ''));
  v_full_name TEXT := btrim(COALESCE(p_student->>'full_name', ''));
  v_grade_id TEXT := btrim(COALESCE(NULLIF(p_student->>'grade_id', ''), 'prep-3'));
  v_alt_code TEXT := btrim(COALESCE(NULLIF(p_student->>'alt_numeric_code', ''), regexp_replace(v_code, '^MATH-', '', 'i')));
  v_parent_phone TEXT := btrim(COALESCE(p_student->>'parent_phone', ''));
  v_phone TEXT := btrim(COALESCE(NULLIF(p_student->>'phone', ''), v_parent_phone));
  v_pin_hash TEXT := NULLIF(btrim(COALESCE(p_student->>'pin_hash', '')), '');
  v_pin_salt TEXT := NULLIF(btrim(COALESCE(p_student->>'pin_salt', '')), '');
  v_avatar TEXT := NULLIF(btrim(COALESCE(p_student->>'avatar_url', '')), '');
  v_is_active BOOLEAN := COALESCE((p_student->>'is_active')::BOOLEAN, TRUE);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  SELECT a.academy_id INTO v_owner_academy_id
  FROM public.nexus_academies a
  WHERE a.owner_uid = v_uid AND a.is_owner_math_platform = TRUE
  LIMIT 1;

  IF v_owner_academy_id IS NULL THEN
    RAISE EXCEPTION 'PERMISSION_DENIED';
  END IF;

  IF v_code = '' OR v_full_name = '' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'MISSING_STUDENT_CODE_OR_NAME');
  END IF;

  INSERT INTO public.students (
    student_code,
    alt_numeric_code,
    full_name,
    grade_id,
    grade_name_ar,
    phone,
    parent_phone,
    secondary_parent_phone,
    is_female,
    pricing_mode_name,
    custom_discount_piastres,
    discount_bearer_name,
    monthly_package_capacity,
    monthly_package_remaining_sessions,
    notes_ar,
    must_rotate_pin,
    normalized_name_ar,
    phonetic_name_key,
    pin_hash,
    pin_salt,
    avatar_url,
    approval_status,
    registration_source,
    is_active,
    academy_id,
    updated_at
  )
  VALUES (
    v_code,
    v_alt_code,
    v_full_name,
    v_grade_id,
    btrim(COALESCE(NULLIF(p_student->>'grade_name_ar', ''), v_grade_id)),
    v_phone,
    v_parent_phone,
    COALESCE(p_student->>'secondary_parent_phone', ''),
    COALESCE((p_student->>'is_female')::BOOLEAN, FALSE),
    COALESCE(NULLIF(btrim(p_student->>'pricing_mode_name'), ''), 'perSession'),
    GREATEST(0, COALESCE((p_student->>'custom_discount_piastres')::INT, 0)),
    COALESCE(NULLIF(btrim(p_student->>'discount_bearer_name'), ''), 'proportionalBoth'),
    GREATEST(1, LEAST(30, COALESCE((p_student->>'monthly_package_capacity')::INT, 8))),
    GREATEST(0, COALESCE((p_student->>'monthly_package_remaining_sessions')::INT, 0)),
    COALESCE(p_student->>'notes_ar', ''),
    COALESCE((p_student->>'must_rotate_pin')::BOOLEAN, FALSE),
    COALESCE(NULLIF(btrim(p_student->>'normalized_name_ar'), ''), lower(btrim(translate(v_full_name, 'أإآىة', 'ااايه')))),
    COALESCE(p_student->>'phonetic_name_key', ''),
    v_pin_hash,
    v_pin_salt,
    v_avatar,
    'approved',
    'app',
    v_is_active,
    v_owner_academy_id,
    NOW()
  )
  ON CONFLICT (student_code) DO UPDATE SET
    alt_numeric_code = EXCLUDED.alt_numeric_code,
    full_name = EXCLUDED.full_name,
    grade_id = EXCLUDED.grade_id,
    grade_name_ar = EXCLUDED.grade_name_ar,
    phone = EXCLUDED.phone,
    parent_phone = EXCLUDED.parent_phone,
    secondary_parent_phone = EXCLUDED.secondary_parent_phone,
    is_female = EXCLUDED.is_female,
    pricing_mode_name = EXCLUDED.pricing_mode_name,
    custom_discount_piastres = EXCLUDED.custom_discount_piastres,
    discount_bearer_name = EXCLUDED.discount_bearer_name,
    monthly_package_capacity = EXCLUDED.monthly_package_capacity,
    monthly_package_remaining_sessions = EXCLUDED.monthly_package_remaining_sessions,
    notes_ar = EXCLUDED.notes_ar,
    must_rotate_pin = EXCLUDED.must_rotate_pin,
    normalized_name_ar = EXCLUDED.normalized_name_ar,
    phonetic_name_key = EXCLUDED.phonetic_name_key,
    pin_hash = COALESCE(EXCLUDED.pin_hash, public.students.pin_hash),
    pin_salt = COALESCE(EXCLUDED.pin_salt, public.students.pin_salt),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.students.avatar_url),
    approval_status = 'approved',
    is_active = EXCLUDED.is_active,
    academy_id = v_owner_academy_id,
    updated_at = NOW();

  RETURN jsonb_build_object('ok', TRUE, 'studentCode', v_code);
END;
$function$;

CREATE OR REPLACE FUNCTION public.nexus_pull_math_exam_submissions(
  p_student_codes TEXT[],
  p_grade_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_codes TEXT[];
  v_grade TEXT := NULLIF(btrim(COALESCE(p_grade_id, '')), '');
  v_rows JSONB;
BEGIN
  SELECT COALESCE(array_agg(DISTINCT upper(btrim(c))), ARRAY[]::TEXT[])
  INTO v_codes
  FROM unnest(COALESCE(p_student_codes, ARRAY[]::TEXT[])) AS c
  WHERE btrim(COALESCE(c, '')) <> ''
  LIMIT 200;

  IF array_length(v_codes, 1) IS NULL THEN
    RETURN '[]'::JSONB;
  END IF;

  SELECT COALESCE(jsonb_agg(sub_row), '[]'::JSONB)
  INTO v_rows
  FROM (
    SELECT jsonb_build_object(
      'id', es.id::TEXT,
      'student_code', es.student_code,
      'student_name', es.student_name,
      'exam_code', COALESCE(NULLIF(es.exam_code, ''), ee.exam_code, es.submission_code, es.id::TEXT),
      'submission_code', COALESCE(es.submission_code, ''),
      'exam_title_ar', COALESCE(NULLIF(es.exam_title_ar, ''), ee.title_ar, 'اختبار إلكتروني'),
      'unit_title_ar', COALESCE(NULLIF(ee.unit_title_ar, ''), 'الوحدة العامة'),
      'lesson_title_ar', COALESCE(ee.lesson_title_ar, ''),
      'grade_id', COALESCE(NULLIF(es.grade_id, ''), ee.grade_id, ''),
      'score', COALESCE(es.score, 0),
      'total_marks', COALESCE(es.total_marks, 100),
      'percentage', COALESCE(es.percentage, 0),
      'submitted_at', es.submitted_at
    ) AS sub_row
    FROM public.exam_submissions es
    LEFT JOIN public.electronic_exams ee
      ON ee.exam_code = es.exam_code OR ee.id = es.exam_id
    WHERE upper(btrim(es.student_code)) = ANY(v_codes)
      AND (v_grade IS NULL OR es.grade_id = v_grade OR ee.grade_id = v_grade)
    ORDER BY es.submitted_at DESC NULLS LAST
    LIMIT 500
  ) ordered_rows;

  RETURN v_rows;
END;
$function$;

CREATE OR REPLACE FUNCTION public.nexus_student_quick_zero_pin_reset(
  p_full_name TEXT,
  p_parent_phone TEXT,
  p_grade_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_name_norm TEXT := lower(btrim(regexp_replace(translate(COALESCE(p_full_name, ''), 'أإآىةًٌٍَُِّْـ', 'ااايه'), '\s+', ' ', 'g')));
  v_phone_digits TEXT := regexp_replace(translate(COALESCE(p_parent_phone, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9]', '', 'g');
  v_phone_canon TEXT;
  v_grade TEXT := btrim(COALESCE(p_grade_id, ''));
  v_match public.students%ROWTYPE;
BEGIN
  IF length(v_name_norm) < 2 OR length(v_phone_digits) < 10 OR v_grade = '' THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'أدخل الاسم ورقم هاتف ولي الأمر واختر الصف الدراسي بشكل صحيح.'
    );
  END IF;

  IF length(v_phone_digits) = 12 AND left(v_phone_digits, 2) = '20' THEN
    v_phone_canon := '0' || substr(v_phone_digits, 3);
  ELSIF length(v_phone_digits) = 10 AND left(v_phone_digits, 1) = '1' THEN
    v_phone_canon := '0' || v_phone_digits;
  ELSE
    v_phone_canon := v_phone_digits;
  END IF;

  SELECT s.*
  INTO v_match
  FROM public.students s
  WHERE s.grade_id = v_grade
    AND s.approval_status = 'approved'
    AND s.is_active = TRUE
    AND (
      regexp_replace(COALESCE(s.parent_phone, ''), '[^0-9]', '', 'g') = v_phone_canon
      OR regexp_replace(COALESCE(s.phone, ''), '[^0-9]', '', 'g') = v_phone_canon
      OR regexp_replace(COALESCE(s.secondary_parent_phone, ''), '[^0-9]', '', 'g') = v_phone_canon
    )
    AND (
      lower(btrim(regexp_replace(translate(COALESCE(s.full_name, ''), 'أإآىةًٌٍَُِّْـ', 'ااايه'), '\s+', ' ', 'g'))) = v_name_norm
      OR lower(btrim(regexp_replace(translate(COALESCE(s.full_name, ''), 'أإآىةًٌٍَُِّْـ', 'ااايه'), '\s+', ' ', 'g'))) LIKE '%' || v_name_norm || '%'
      OR v_name_norm LIKE '%' || lower(btrim(regexp_replace(translate(COALESCE(s.full_name, ''), 'أإآىةًٌٍَُِّْـ', 'ااايه'), '\s+', ' ', 'g'))) || '%'
    )
  ORDER BY s.updated_at DESC NULLS LAST
  LIMIT 1;

  IF v_match.id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'لم يتم العثور على طالب مطابق لهذه البيانات في الصف المختار.'
    );
  END IF;

  UPDATE public.students
  SET pin_code = '000000',
      pin_hash = NULL,
      pin_salt = NULL,
      must_rotate_pin = TRUE,
      updated_at = NOW()
  WHERE id = v_match.id;

  UPDATE public.nexus_member_credentials
  SET must_rotate_pin = TRUE,
      updated_at = NOW()
  WHERE role = 'student'
    AND upper(identifier_primary) = upper(v_match.student_code);

  RETURN jsonb_build_object(
    'ok', TRUE,
    'studentCode', v_match.student_code,
    'altNumericCode', COALESCE(NULLIF(v_match.alt_numeric_code, ''), regexp_replace(v_match.student_code, '^MATH-', '', 'i')),
    'fullNameAr', v_match.full_name,
    'messageAr', 'تم تصفير الرمز مؤقتاً إلى (000000) — سجّل الدخول به لتعيين رمز قوي جديد ✓'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.nexus_sync_student_to_math_platform(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_sync_student_to_math_platform(JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.nexus_pull_math_exam_submissions(TEXT[], TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_pull_math_exam_submissions(TEXT[], TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.nexus_student_quick_zero_pin_reset(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexus_student_quick_zero_pin_reset(TEXT, TEXT, TEXT) TO anon, authenticated;
