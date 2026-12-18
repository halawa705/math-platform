/**
 * @file supabase-cloud-sync-ssot.ts
 * @description محرك المزامنة السحابية التلقائية عبر الصفوف المستقلة (Row-Level Cloud Persistence)
 * بين المتصفح (`localStorage`) وقاعدة بيانات Supabase (`ribcyosvoiwtrpynyzjp`) مع سياسات RLS.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطر).
 */

import type { OwnerTeacherIdentity, RegisteredStudentRecordSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  registerCurriculumCloudSyncAdapterSSOT,
  type CurriculumUnitNode,
} from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./supabase-config-ssot";

const SUPABASE_KEY = SUPABASE_PUBLIC_KEY;

function buildSupabaseHeaders(): HeadersInit {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  };
}

export async function syncTeacherIdentityToSupabaseCloud(identity: OwnerTeacherIdentity): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: buildSupabaseHeaders(),
      body: JSON.stringify({ id: "owner_ssot", identity_json: identity, updated_at: new Date().toISOString() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullTeacherIdentityFromSupabaseCloud(): Promise<Partial<OwnerTeacherIdentity> | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.owner_ssot&select=identity_json`, {
      method: "GET",
      headers: buildSupabaseHeaders(),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ identity_json?: Partial<OwnerTeacherIdentity> }>;
    const candidate = rows[0]?.identity_json;
    return candidate && candidate.platformBrandName ? candidate : null;
  } catch {
    return null;
  }
}

export async function syncCurriculumUnitsToSupabaseCloud(units: readonly CurriculumUnitNode[]): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_ssot_state?on_conflict=id`, {
      method: "POST",
      headers: buildSupabaseHeaders(),
      body: JSON.stringify({
        id: "curriculum_units_ssot",
        identity_json: { units },
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullCurriculumUnitsFromSupabaseCloud(): Promise<readonly CurriculumUnitNode[] | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.curriculum_units_ssot&select=identity_json`,
      {
        method: "GET",
        headers: buildSupabaseHeaders(),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ identity_json?: { units?: CurriculumUnitNode[] } }>;
    const candidate = rows[0]?.identity_json?.units;
    if (Array.isArray(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export async function deleteCurriculumUnitsFromSupabaseCloud(
  gradeId: string,
  termNumber?: 1 | 2
): Promise<boolean> {
  if (typeof window === "undefined" || !gradeId) return false;
  try {
    const cloudUnits = await pullCurriculumUnitsFromSupabaseCloud();
    if (!cloudUnits) return false;
    const updated = cloudUnits.filter((u) => {
      if (u.gradeId !== gradeId) return true;
      if (termNumber === 1 || termNumber === 2) {
        return (u.termNumber === 2 ? 2 : 1) !== termNumber;
      }
      return false;
    });
    return await syncCurriculumUnitsToSupabaseCloud(updated);
  } catch {
    return false;
  }
}

export async function wipeCurriculumUnitsFromSupabaseCloud(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  return await syncCurriculumUnitsToSupabaseCloud([]);
}

export async function pullStudentsRegistryFromSupabaseCloud(
  gradeId?: string
): Promise<readonly RegisteredStudentRecordSSOT[] | null> {
  if (typeof window === "undefined") return null;
  try {
    const apiQs = gradeId ? `?gradeId=${encodeURIComponent(gradeId)}` : "";
    const apiRes = await fetch(`/api/teacher/students${apiQs}`, {
      method: "GET",
      cache: "no-store",
    });
    if (apiRes.ok) {
      const json = (await apiRes.json()) as {
        success?: boolean;
        students?: RegisteredStudentRecordSSOT[];
      };
      if (json.success && Array.isArray(json.students)) {
        return json.students;
      }
    }
    if (apiRes.status === 401 || apiRes.status === 403) {
      return null;
    }

    const gradeFilter = gradeId ? `grade_id=eq.${encodeURIComponent(gradeId)}&` : "";
    const [studentsRes, siblingRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/students?${gradeFilter}select=id,student_code,alt_numeric_code,full_name,grade_id,grade_name_ar,created_at&order=created_at.asc`,
        { method: "GET", headers: buildSupabaseHeaders() }
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.student_sibling_tags_v1&select=identity_json`,
        { method: "GET", headers: buildSupabaseHeaders() }
      ),
    ]);
    if (!studentsRes.ok) return null;
    const rows = (await studentsRes.json()) as Array<{
      id: string;
      student_code: string;
      alt_numeric_code?: string | null;
      full_name: string;
      grade_id: string;
      grade_name_ar?: string | null;
      created_at: string;
    }>;
    if (!Array.isArray(rows)) return null;

    let siblingCodes: Record<string, boolean> = {};
    if (siblingRes.ok) {
      const sibRows = (await siblingRes.json()) as Array<{
        identity_json?: { siblingCodes?: Record<string, boolean> };
      }>;
      siblingCodes = sibRows[0]?.identity_json?.siblingCodes ?? {};
    }

    return rows
      .filter((r) => r.full_name && !r.full_name.includes("تجريبي"))
      .map((r) => ({
        id: r.id || `student-${r.student_code}`,
        studentCode: r.student_code,
        altNumericCode: r.alt_numeric_code || r.student_code.replace(/^MATH-/i, ""),
        fullNameAr: r.full_name,
        studentPhone: "",
        passwordPin: "",
        gradeId: r.grade_id,
        gradeNameAr: r.grade_name_ar || "",
        isSibling: Boolean(siblingCodes[r.student_code.toUpperCase()]),
        createdAtIso: r.created_at || new Date().toISOString(),
      }));
  } catch {
    return null;
  }
}

export {
  pullPublishedExamsFromSupabaseCloud,
  pullExamSubmissionsFromSupabaseCloud,
} from "./supabase-exams-cloud-puller";

registerCurriculumCloudSyncAdapterSSOT({
  syncUnits: syncCurriculumUnitsToSupabaseCloud,
  deleteGradeUnits: deleteCurriculumUnitsFromSupabaseCloud,
  wipeAllUnits: wipeCurriculumUnitsFromSupabaseCloud,
});
