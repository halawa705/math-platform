-- ============================================================================
-- 20261228_unified_student_registration_and_dedup.sql
-- Unifies student registration schema between Math Platform & academy_nexus:
-- 1) Adds full financial, group, gender, phone, offset & dedup columns to public.students.
-- 2) Upgrades Owner pending-request listing RPC with all unified fields.
-- 3) Upgrades Owner approval RPC to accept completion JSON (groups, pricing,
--    discount, missed sessions offset, notes) and enroll student in study_groups_v3.
-- ============================================================================

ALTER TABLE public.students ADD COLUMN IF NOT EXISTS secondary_parent_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS is_female BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS preferred_group_id TEXT NOT NULL DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS preferred_group_name_ar TEXT NOT NULL DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS pricing_mode_name TEXT NOT NULL DEFAULT 'perSession';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS custom_discount_piastres INT NOT NULL DEFAULT 0;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS discount_bearer_name TEXT NOT NULL DEFAULT 'proportionalBoth';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS monthly_package_capacity INT NOT NULL DEFAULT 8;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS monthly_package_remaining_sessions INT NOT NULL DEFAULT 0;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS missed_sessions_at_join INT NOT NULL DEFAULT 0;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS notes_ar TEXT NOT NULL DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS must_rotate_pin BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS normalized_name_ar TEXT NOT NULL DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS phonetic_name_key TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_students_parent_phone
  ON public.students (parent_phone);
CREATE INDEX IF NOT EXISTS idx_students_phone
  ON public.students (phone);
CREATE INDEX IF NOT EXISTS idx_students_grade_phonetic
  ON public.students (grade_id, phonetic_name_key);

-- ----------------------------------------------------------------------------
-- Upgrade pending requests listing RPC to return all unified registration data
-- ----------------------------------------------------------------------------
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
    'studentPhone', COALESCE(s.phone, ''),
    'parentPhone', COALESCE(NULLIF(s.parent_phone, ''), s.phone, ''),
    'secondaryParentPhone', COALESCE(s.secondary_parent_phone, ''),
    'isFemale', COALESCE(s.is_female, FALSE),
    'preferredGroupId', COALESCE(s.preferred_group_id, ''),
    'preferredGroupNameAr', COALESCE(s.preferred_group_name_ar, ''),
    'notesAr', COALESCE(s.notes_ar, ''),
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

-- ----------------------------------------------------------------------------
-- Upgrade resolve RPC with optional p_completion_json (groups, pricing, offset)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.nexus_owner_resolve_math_request(TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.nexus_owner_resolve_math_request(
  p_kind TEXT,
  p_student_code TEXT DEFAULT '',
  p_action TEXT DEFAULT 'approve',
  p_completion_json JSONB DEFAULT NULL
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

  v_full_name TEXT;
  v_grade_id TEXT;
  v_is_female BOOLEAN;
  v_parent_phone TEXT;
  v_sec_parent_phone TEXT;
  v_student_phone TEXT;
  v_group_ids JSONB;
  v_pricing_mode TEXT;
  v_discount_piastres INT;
  v_discount_bearer TEXT;
  v_pkg_cap INT;
  v_pkg_rem INT;
  v_missed_sessions INT;
  v_notes_ar TEXT;

  v_gid TEXT;
  v_grp_payload TEXT;
  v_grp_json JSONB;
  v_grp_enrolled JSONB;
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
      v_full_name := COALESCE(NULLIF(btrim(p_completion_json->>'fullNameAr'), ''), v_stu.full_name);
      v_grade_id := COALESCE(NULLIF(btrim(p_completion_json->>'gradeId'), ''), v_stu.grade_id);
      v_is_female := COALESCE((p_completion_json->>'isFemale')::BOOLEAN, v_stu.is_female, FALSE);
      v_parent_phone := COALESCE(NULLIF(btrim(p_completion_json->>'parentPhone'), ''), NULLIF(v_stu.parent_phone, ''), v_stu.phone, '');
      v_sec_parent_phone := COALESCE(p_completion_json->>'secondaryParentPhone', v_stu.secondary_parent_phone, '');
      v_student_phone := COALESCE(p_completion_json->>'studentPhone', v_stu.phone, '');
      v_group_ids := CASE
        WHEN p_completion_json IS NOT NULL AND jsonb_typeof(p_completion_json->'enrolledGroupIds') = 'array'
          THEN p_completion_json->'enrolledGroupIds'
        WHEN COALESCE(v_stu.preferred_group_id, '') <> ''
          THEN jsonb_build_array(v_stu.preferred_group_id)
        ELSE '[]'::JSONB
      END;
      v_pricing_mode := COALESCE(NULLIF(btrim(p_completion_json->>'pricingModeName'), ''), NULLIF(v_stu.pricing_mode_name, ''), 'perSession');
      v_discount_piastres := GREATEST(0, COALESCE((p_completion_json->>'customDiscountPiastres')::INT, v_stu.custom_discount_piastres, 0));
      v_discount_bearer := COALESCE(NULLIF(btrim(p_completion_json->>'discountBearerName'), ''), NULLIF(v_stu.discount_bearer_name, ''), 'proportionalBoth');
      v_pkg_cap := GREATEST(1, LEAST(30, COALESCE((p_completion_json->>'monthlyPackageCapacity')::INT, v_stu.monthly_package_capacity, 8)));
      v_pkg_rem := GREATEST(0, COALESCE((p_completion_json->>'monthlyPackageRemainingSessions')::INT, v_stu.monthly_package_remaining_sessions, 0));
      v_missed_sessions := GREATEST(0, COALESCE((p_completion_json->>'missedSessionsAtJoin')::INT, v_stu.missed_sessions_at_join, 0));
      v_notes_ar := COALESCE(p_completion_json->>'notesAr', NULLIF(v_stu.notes_ar, ''), 'تمت الموافقة من تطبيق الإدارة');

      UPDATE public.students
      SET full_name = v_full_name,
          grade_id = v_grade_id,
          is_female = v_is_female,
          parent_phone = v_parent_phone,
          secondary_parent_phone = v_sec_parent_phone,
          phone = CASE WHEN btrim(v_student_phone) <> '' THEN v_student_phone ELSE v_parent_phone END,
          pricing_mode_name = v_pricing_mode,
          custom_discount_piastres = v_discount_piastres,
          discount_bearer_name = v_discount_bearer,
          monthly_package_capacity = v_pkg_cap,
          monthly_package_remaining_sessions = v_pkg_rem,
          missed_sessions_at_join = v_missed_sessions,
          notes_ar = v_notes_ar,
          approval_status = 'approved',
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
          NULLIF(public._nexus_canon_phone(v_student_phone), ''),
          NULLIF(public._nexus_canon_phone(v_parent_phone), ''),
          v_full_name, v_grade_id, NULLIF(btrim(COALESCE(v_stu.avatar_url, '')), ''),
          v_stu.pin_hash, v_stu.pin_salt, COALESCE(v_stu.must_rotate_pin, FALSE), TRUE, NOW()
        )
        ON CONFLICT (academy_id, role, entity_id) DO UPDATE SET
          display_name_ar = EXCLUDED.display_name_ar,
          grade_id = EXCLUDED.grade_id,
          identifier_phone = EXCLUDED.identifier_phone,
          parent_phone = EXCLUDED.parent_phone,
          pin_hash = EXCLUDED.pin_hash,
          pin_salt = EXCLUDED.pin_salt,
          avatar_url = COALESCE(EXCLUDED.avatar_url, public.nexus_member_credentials.avatar_url),
          must_rotate_pin = EXCLUDED.must_rotate_pin,
          is_active = TRUE,
          updated_at = NOW();
      END IF;

      v_profile_json := jsonb_build_object(
        'id', v_entity_id,
        'academyId', v_owner_academy_id,
        'studentCode', v_stu.student_code,
        'fullNameAr', v_full_name,
        'normalizedNameAr', lower(btrim(translate(v_full_name, 'أإآىة', 'ااايه'))),
        'gradeId', v_grade_id,
        'studentPhone', v_student_phone,
        'parentPhone', v_parent_phone,
        'secondaryParentPhone', v_sec_parent_phone,
        'pricingModeName', v_pricing_mode,
        'customDiscountPiastres', v_discount_piastres,
        'discountBearerName', v_discount_bearer,
        'enrolledGroupIds', v_group_ids,
        'pinHash', COALESCE(v_stu.pin_hash, ''),
        'pinSalt', COALESCE(v_stu.pin_salt, ''),
        'mustRotatePin', COALESCE(v_stu.must_rotate_pin, FALSE),
        'avatarUrl', v_stu.avatar_url,
        'hasPrintedCard', FALSE,
        'isFemale', v_is_female,
        'monthlyPackageRemainingSessions', v_pkg_rem,
        'monthlyPackageCapacity', v_pkg_cap,
        'notesAr', v_notes_ar,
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

      -- Append student ID to every selected study_groups_v3 document
      IF jsonb_typeof(v_group_ids) = 'array' THEN
        FOR v_gid IN SELECT jsonb_array_elements_text(v_group_ids) LOOP
          SELECT payload_json INTO v_grp_payload
          FROM public.nexus_sync_documents
          WHERE academy_id = v_owner_academy_id
            AND collection_name = 'study_groups_v3'
            AND document_id = v_gid;
          IF v_grp_payload IS NOT NULL THEN
            BEGIN
              v_grp_json := v_grp_payload::JSONB;
              v_grp_enrolled := COALESCE(v_grp_json->'enrolledStudentIds', '[]'::JSONB);
              IF NOT EXISTS (
                SELECT 1 FROM jsonb_array_elements_text(v_grp_enrolled) e WHERE e = v_entity_id
              ) THEN
                v_grp_enrolled := v_grp_enrolled || to_jsonb(v_entity_id);
                v_grp_json := jsonb_set(v_grp_json, '{enrolledStudentIds}', v_grp_enrolled, TRUE);
                v_grp_json := jsonb_set(v_grp_json, '{updatedAtEpochMs}', to_jsonb(v_now_ms), TRUE);
                v_grp_json := jsonb_set(v_grp_json, '{hlcTimestamp}', to_jsonb(v_hlc), TRUE);
                UPDATE public.nexus_sync_documents
                SET payload_json = v_grp_json::TEXT,
                    hlc_timestamp = v_hlc,
                    updated_at_epoch_ms = GREATEST(updated_at_epoch_ms + 1, v_now_ms),
                    updated_at = NOW()
                WHERE academy_id = v_owner_academy_id
                  AND collection_name = 'study_groups_v3'
                  AND document_id = v_gid;
              END IF;
            EXCEPTION WHEN OTHERS THEN
              NULL;
            END;
          END IF;
        END LOOP;
      END IF;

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

REVOKE EXECUTE ON FUNCTION public.nexus_owner_resolve_math_request(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexus_owner_resolve_math_request(TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
