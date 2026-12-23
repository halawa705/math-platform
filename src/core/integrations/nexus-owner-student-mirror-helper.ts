/**
 * @file nexus-owner-student-mirror-helper.ts
 * @description مرآة مزامنة الطالب المعتمد في موقع الرياضيات إلى سنتر المعلم المالك فقط في `academy_nexus`
 * (`nexus_member_credentials` + `nexus_sync_documents`) ليعمل فوراً في تطبيقي الإدارة والطالب بنفس الكود والرمز السري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 140 سطراً).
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
            p_must_rotate_pin: false,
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
    secondaryParentPhone: "",
    pricingModeName: "perSession",
    customDiscountPiastres: 0,
    discountBearerName: "proportionalBoth",
    enrolledGroupIds: [],
    pinHash: input.pinHash || "",
    pinSalt: input.pinSalt || "",
    mustRotatePin: false,
    avatarUrl: input.avatarUrl || null,
    hasPrintedCard: false,
    isFemale: false,
    monthlyPackageRemainingSessions: 0,
    monthlyPackageCapacity: 8,
    notesAr: "مسجل عبر موقع الرياضيات المعتمد",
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

  return { mirrored: credOk || syncOk, academyId };
}
