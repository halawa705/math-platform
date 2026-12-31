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
    const res = await fetch("/api/teacher/ssot-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "owner_ssot", payload: identity }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullTeacherIdentityFromSupabaseCloud(): Promise<Partial<OwnerTeacherIdentity> | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/platform/public-state?key=owner_ssot", {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: Partial<OwnerTeacherIdentity> | null };
    const candidate = json.data;
    return candidate && candidate.platformBrandName ? candidate : null;
  } catch {
    return null;
  }
}

export async function syncCurriculumUnitsToSupabaseCloud(units: readonly CurriculumUnitNode[]): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const res = await fetch("/api/teacher/ssot-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "curriculum_units_ssot", payload: { units } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullCurriculumUnitsFromSupabaseCloud(): Promise<readonly CurriculumUnitNode[] | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/platform/public-state?key=curriculum_units_ssot", {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: { units?: CurriculumUnitNode[] } | null };
    const candidate = json.data?.units;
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
    if (!apiRes.ok) {
      return null;
    }
    return null;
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
