/**
 * @file nexus-owner-student-mirror-helper.ts
 * @description مرآة مزامنة الطالب المعتمد في موقع الرياضيات إلى سنتر المعلم المالك فقط في `academy_nexus`
 * (`nexus_member_credentials` + `nexus_sync_documents` + `study_groups_v3`) بكامل بيانات التسجيل والمالية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const MODULE_ID_NEXUS_OWNER_STUDENT_MIRROR_HELPER =
  "nexus_owner_student_mirror_helper" as const;

export interface MirrorApprovedStudentInput {
  readonly studentCode: string;
  readonly fullNameAr: string;
  readonly gradeId: string;
  readonly phone?: string | null;
  readonly parentPhone?: string | null;
  readonly secondaryParentPhone?: string | null;
  readonly isFemale?: boolean;
  readonly enrolledGroupIds?: readonly string[];
  readonly pricingModeName?: string;
  readonly customDiscountPiastres?: number;
  readonly discountBearerName?: string;
  readonly monthlyPackageCapacity?: number;
  readonly monthlyPackageRemainingSessions?: number;
  readonly notesAr?: string;
  readonly mustRotatePin?: boolean;
  readonly pinHash?: string | null;
  readonly pinSalt?: string | null;
  readonly avatarUrl?: string | null;
  readonly isActive?: boolean;
}

export async function resolveOwnerMathAcademyId(): Promise<string | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/nexus_academies?is_owner_math_platform=eq.true&select=academy_id&limit=1`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ academy_id?: string }>;
    const academyId = rows[0]?.academy_id?.trim();
    return academyId || null;
  } catch {
    return null;
  }
}

function normalizeSearchArabic(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

async function enrollStudentInCloudStudyGroups(
  academyId: string,
  entityId: string,
  groupIds: readonly string[],
  hlc: string,
  nowMs: number
): Promise<void> {
  for (const gid of groupIds) {
    const cleanGid = gid.trim();
    if (!cleanGid) continue;
    try {
      const getRes = await fetch(
        `${SUPABASE_URL}/rest/v1/nexus_sync_documents?academy_id=eq.${encodeURIComponent(academyId)}&collection_name=eq.study_groups_v3&document_id=eq.${encodeURIComponent(cleanGid)}&select=payload_json&limit=1`,
        { headers: buildSupabaseServerHeaders(), cache: "no-store" }
      );
      if (!getRes.ok) continue;
      const rows = (await getRes.json()) as Array<{ payload_json?: string }>;
      const rawJson = rows[0]?.payload_json;
      if (!rawJson) continue;
      const groupObj = JSON.parse(rawJson) as Record<string, unknown>;
      const current = Array.isArray(groupObj.enrolledStudentIds)
        ? (groupObj.enrolledStudentIds as string[])
        : [];
      if (current.includes(entityId)) continue;
      const updated = {
        ...groupObj,
        enrolledStudentIds: [...current, entityId],
        hlcTimestamp: hlc,
        updatedAtEpochMs: nowMs,
      };
      await fetch(
        `${SUPABASE_URL}/rest/v1/nexus_sync_documents?academy_id=eq.${encodeURIComponent(academyId)}&collection_name=eq.study_groups_v3&document_id=eq.${encodeURIComponent(cleanGid)}`,
        {
          method: "PATCH",
          headers: buildSupabaseServerHeaders("return=minimal"),
          body: JSON.stringify({
            payload_json: JSON.stringify(updated),
            hlc_timestamp: hlc,
            updated_at_epoch_ms: nowMs,
            updated_at: new Date(nowMs).toISOString(),
          }),
        }
      );
    } catch {
      // ignore individual group patch errors
    }
  }
}

export async function mirrorApprovedMathStudentToNexus(
  input: MirrorApprovedStudentInput
): Promise<{ readonly mirrored: boolean; readonly academyId: string | null }> {
  const academyId = await resolveOwnerMathAcademyId();
  if (!academyId) return { mirrored: false, academyId: null };

  const cleanCode = input.studentCode.trim();
  const entityId = `stu_mp_${cleanCode}`;
  const nowMs = Date.now();
  const hlc = `${nowMs.toString().padStart(15, "0")}:0000:math_web`;
  const cleanPhone = (input.phone || "").trim();
  const cleanParent = (input.parentPhone || cleanPhone).trim();
  const cleanSecParent = (input.secondaryParentPhone || "").trim();
  const groupIds = (input.enrolledGroupIds ?? []).filter((g) => g.trim().length > 0);
  const mustRotatePin = Boolean(input.mustRotatePin);

  let credOk = false;
  if (input.pinHash && input.pinSalt) {
    try {
      const credRes = await fetch(
        `${SUPABASE_URL}/rest/v1/rpc/nexus_upsert_member_credential`,
        {
          method: "POST",
          headers: buildSupabaseServerHeaders(),
          body: JSON.stringify({
            p_academy_id: academyId,
            p_role: "student",
            p_entity_id: entityId,
            p_identifier_primary: cleanCode,
            p_identifier_phone: cleanPhone || null,
            p_parent_phone: cleanParent || null,
            p_display_name_ar: input.fullNameAr.trim(),
            p_grade_id: input.gradeId,
            p_avatar_url: input.avatarUrl || null,
            p_pin_hash: input.pinHash,
            p_pin_salt: input.pinSalt,
            p_must_rotate_pin: mustRotatePin,
            p_is_active: input.isActive !== false,
          }),
        }
      );
      credOk = credRes.ok;
    } catch {
      credOk = false;
    }
  }

  const profilePayload = {
    id: entityId,
    academyId,
    studentCode: cleanCode,
    fullNameAr: input.fullNameAr.trim(),
    normalizedNameAr: normalizeSearchArabic(input.fullNameAr),
    gradeId: input.gradeId,
    studentPhone: cleanPhone,
    parentPhone: cleanParent,
    secondaryParentPhone: cleanSecParent,
    pricingModeName: input.pricingModeName || "perSession",
    customDiscountPiastres: Math.max(0, input.customDiscountPiastres ?? 0),
    discountBearerName: input.discountBearerName || "proportionalBoth",
    enrolledGroupIds: groupIds,
    pinHash: input.pinHash || "",
    pinSalt: input.pinSalt || "",
    mustRotatePin,
    avatarUrl: input.avatarUrl || null,
    hasPrintedCard: false,
    isFemale: Boolean(input.isFemale),
    monthlyPackageRemainingSessions: Math.max(
      0,
      input.monthlyPackageRemainingSessions ?? 0
    ),
    monthlyPackageCapacity: Math.max(1, Math.min(30, input.monthlyPackageCapacity ?? 8)),
    notesAr: input.notesAr || "مسجل عبر موقع الرياضيات المعتمد",
    hlcTimestamp: hlc,
    updatedAtEpochMs: nowMs,
  };

  let syncOk = false;
  try {
    const syncRes = await fetch(
      `${SUPABASE_URL}/rest/v1/nexus_sync_documents?on_conflict=academy_id,collection_name,document_id`,
      {
        method: "POST",
        headers: buildSupabaseServerHeaders("resolution=merge-duplicates,return=minimal"),
        body: JSON.stringify({
          academy_id: academyId,
          collection_name: "students_directory_v3",
          document_id: entityId,
          hlc_timestamp: hlc,
          updated_at_epoch_ms: nowMs,
          payload_json: JSON.stringify(profilePayload),
          owner_student_id: entityId,
          updated_at: new Date(nowMs).toISOString(),
        }),
      }
    );
    syncOk = syncRes.ok;
  } catch {
    syncOk = false;
  }

  if (groupIds.length > 0) {
    await enrollStudentInCloudStudyGroups(academyId, entityId, groupIds, hlc, nowMs);
  }

  return { mirrored: credOk || syncOk, academyId };
}
