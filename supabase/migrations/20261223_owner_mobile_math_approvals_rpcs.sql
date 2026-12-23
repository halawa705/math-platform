-- ============================================================================
-- 20261223_owner_mobile_math_approvals_rpcs.sql
-- Owner-exclusive RPCs allowing center_operations_app (mobile & Windows) to
-- list and resolve Math Platform pending registrations & PIN reset requests.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.nexus_owner_list_math_pending_requests()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner_academy_id TEXT;
  v_pending_regs JSONB;
  v_pending_pins JSONB;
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

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'studentCode', s.student_code,
    'altNumericCode', COALESCE(s.alt_numeric_code, regexp_replace(s.student_code, '^MATH-', '', 'i')),
    'fullNameAr', s.full_name,
    'gradeId', s.grade_id,
    'gradeNameAr', COALESCE(s.grade_name_ar, s.grade_id),
    'phone', COALESCE(s.phone, ''),
    'createdAtIso', s.created_at
  ) ORDER BY s.created_at DESC), '[]'::JSONB)
  INTO v_pending_regs
  FROM (
    SELECT * FROM public.students
    WHERE approval_status = 'pending'
    ORDER BY created_at DESC
    LIMIT 100
  ) s;

  SELECT COALESCE((
    SELECT jsonb_agg(elem)
    FROM public.platform_ssot_state st,
         jsonb_array_elements(COALESCE(st.identity_json->'requests', '[]'::JSONB)) elem
    WHERE st.id = 'student_pin_reset_requests_v1'
      AND (elem->>'status') = 'pending'
  ), '[]'::JSONB)
  INTO v_pending_pins;

  RETURN jsonb_build_object(
    'academyId', v_owner_academy_id,
    'pendingRegistrations', v_pending_regs,
    'pendingPinResets', v_pending_pins
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_owner_list_math_pending_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexus_owner_list_math_pending_requests() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nexus_owner_resolve_math_request(
  p_kind TEXT,
  p_student_code TEXT DEFAULT '',
  p_action TEXT DEFAULT 'approve'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner_academy_id TEXT;
  v_clean_code TEXT := btrim(COALESCE(p_student_code, ''));
  v_stu public.students%ROWTYPE;
  v_resolved INT := 0;
  v_now_ms BIGINT := (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT;
  v_hlc TEXT := lpad(((EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT)::TEXT, 15, '0') || ':0000:math_app';
  v_entity_id TEXT;
  v_profile_json JSONB;
  v_requests JSONB;
  v_updated_requests JSONB;
  v_now_iso TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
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

  IF p_kind = 'registration' THEN
    IF p_action NOT IN ('approve', 'reject', 'approve_all') THEN
      RAISE EXCEPTION 'INVALID_ACTION';
    END IF;

    IF p_action = 'reject' THEN
      UPDATE public.students
      SET approval_status = 'rejected', is_active = FALSE, updated_at = NOW()
      WHERE lower(student_code) = lower(v_clean_code) AND approval_status = 'pending';
      GET DIAGNOSTICS v_resolved = ROW_COUNT;
      RETURN jsonb_build_object('ok', TRUE, 'resolvedCount', v_resolved);
    END IF;

    FOR v_stu IN
      SELECT * FROM public.students
      WHERE approval_status = 'pending'
        AND (p_action = 'approve_all' OR lower(student_code) = lower(v_clean_code))
    LOOP
      UPDATE public.students
      SET approval_status = 'approved',
          is_active = TRUE,
          academy_id = v_owner_academy_id,
          updated_at = NOW()
      WHERE id = v_stu.id;

      v_entity_id := 'stu_mp_' || v_stu.student_code;

      IF COALESCE(btrim(v_stu.pin_hash), '') <> '' AND COALESCE(btrim(v_stu.pin_salt), '') <> '' THEN
        INSERT INTO public.nexus_member_credentials (
          academy_id, role, entity_id, identifier_primary, identifier_phone, parent_phone,
          display_name_ar, grade_id, avatar_url, pin_hash, pin_salt, must_rotate_pin, is_active, updated_at
        )
        VALUES (
          v_owner_academy_id, 'student', v_entity_id, v_stu.student_code,
          NULLIF(public._nexus_canon_phone(v_stu.phone), ''),
          NULLIF(public._nexus_canon_phone(COALESCE(v_stu.parent_phone, v_stu.phone)), ''),
          v_stu.full_name, v_stu.grade_id, NULLIF(btrim(COALESCE(v_stu.avatar_url, '')), ''),
          v_stu.pin_hash, v_stu.pin_salt, FALSE, TRUE, NOW()
        )
        ON CONFLICT (academy_id, role, entity_id) DO UPDATE SET
          display_name_ar = EXCLUDED.display_name_ar,
          grade_id = EXCLUDED.grade_id,
          pin_hash = EXCLUDED.pin_hash,
          pin_salt = EXCLUDED.pin_salt,
          avatar_url = COALESCE(EXCLUDED.avatar_url, public.nexus_member_credentials.avatar_url),
          is_active = TRUE,
          updated_at = NOW();
      END IF;

      v_profile_json := jsonb_build_object(
        'id', v_entity_id,
        'academyId', v_owner_academy_id,
        'studentCode', v_stu.student_code,
        'fullNameAr', v_stu.full_name,
        'normalizedNameAr', lower(btrim(translate(v_stu.full_name, 'أإآىة', 'ااايه'))),
        'gradeId', v_stu.grade_id,
        'studentPhone', COALESCE(v_stu.phone, ''),
        'parentPhone', COALESCE(v_stu.parent_phone, v_stu.phone, ''),
        'secondaryParentPhone', '',
        'pricingModeName', 'perSession',
        'customDiscountPiastres', 0,
        'discountBearerName', 'proportionalBoth',
        'enrolledGroupIds', '[]'::JSONB,
        'pinHash', COALESCE(v_stu.pin_hash, ''),
        'pinSalt', COALESCE(v_stu.pin_salt, ''),
        'mustRotatePin', FALSE,
        'avatarUrl', v_stu.avatar_url,
        'hasPrintedCard', FALSE,
        'isFemale', FALSE,
        'monthlyPackageRemainingSessions', 0,
        'monthlyPackageCapacity', 8,
        'notesAr', 'تمت الموافقة من تطبيق الإدارة',
        'hlcTimestamp', v_hlc,
        'updatedAtEpochMs', v_now_ms
      );

      INSERT INTO public.nexus_sync_documents (
        academy_id, collection_name, document_id, hlc_timestamp,
        updated_at_epoch_ms, payload_json, owner_student_id, updated_at
      )
      VALUES (
        v_owner_academy_id, 'students_directory_v3', v_entity_id, v_hlc,
        v_now_ms, v_profile_json::TEXT, v_entity_id, NOW()
      )
      ON CONFLICT (academy_id, collection_name, document_id) DO UPDATE SET
        hlc_timestamp = EXCLUDED.hlc_timestamp,
        updated_at_epoch_ms = EXCLUDED.updated_at_epoch_ms,
        payload_json = EXCLUDED.payload_json,
        updated_at = NOW();

      v_resolved := v_resolved + 1;
    END LOOP;

    RETURN jsonb_build_object('ok', TRUE, 'resolvedCount', v_resolved);
  END IF;

  IF p_kind = 'pin_reset' THEN
    IF p_action NOT IN ('approve', 'reject') OR v_clean_code = '' THEN
      RAISE EXCEPTION 'INVALID_ACTION';
    END IF;

    SELECT COALESCE(identity_json->'requests', '[]'::JSONB)
    INTO v_requests
    FROM public.platform_ssot_state
    WHERE id = 'student_pin_reset_requests_v1';

    IF v_requests IS NULL THEN
      RETURN jsonb_build_object('ok', TRUE, 'resolvedCount', 0);
    END IF;

    IF p_action = 'reject' THEN
      SELECT COALESCE(jsonb_agg(elem), '[]'::JSONB)
      INTO v_updated_requests
      FROM jsonb_array_elements(v_requests) elem
      WHERE upper(COALESCE(elem->>'studentCode', '')) <> upper(v_clean_code);
    ELSE
      SELECT COALESCE(jsonb_agg(
        CASE
          WHEN upper(COALESCE(elem->>'studentCode', '')) = upper(v_clean_code)
            THEN elem || jsonb_build_object('status', 'approved', 'approvedAtIso', v_now_iso)
          ELSE elem
        END
      ), '[]'::JSONB)
      INTO v_updated_requests
      FROM jsonb_array_elements(v_requests) elem;
    END IF;

    INSERT INTO public.platform_ssot_state (id, identity_json, updated_at)
    VALUES (
      'student_pin_reset_requests_v1',
      jsonb_build_object('requests', v_updated_requests),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      identity_json = EXCLUDED.identity_json,
      updated_at = NOW();

    RETURN jsonb_build_object('ok', TRUE, 'resolvedCount', 1);
  END IF;

  RAISE EXCEPTION 'INVALID_KIND';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexus_owner_resolve_math_request(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexus_owner_resolve_math_request(TEXT, TEXT, TEXT) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
