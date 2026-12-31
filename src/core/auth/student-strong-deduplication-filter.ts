/**
 * @file student-strong-deduplication-filter.ts
 * @description فلتر قوي لمنع تكرار تسجيل نفس الطالب (يعيد تصدير دوال التطبيع الصوتي من `student-cross-script-name-normalizer.ts`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import {
  computeCrossScriptNameSimilarity,
  isValidEgyptianMobileNumber,
  normalizeDeepArabicName,
  normalizeEgyptianPhoneStrict,
  toCrossScriptPhoneticSkeleton,
  type CrossScriptSimilarity,
} from "./student-cross-script-name-normalizer";

export {
  computeCrossScriptNameSimilarity,
  isValidEgyptianMobileNumber,
  normalizeDeepArabicName,
  normalizeEgyptianPhoneStrict,
  toCrossScriptPhoneticSkeleton,
  type CrossScriptSimilarity,
};

export const MODULE_ID_STUDENT_STRONG_DEDUPLICATION_FILTER =
  "student_strong_deduplication_filter" as const;

export const MAX_SIBLINGS_PER_PARENT_PHONE = 3 as const;

export interface ExistingStudentForDedup {
  readonly student_code: string;
  readonly alt_numeric_code?: string | null;
  readonly full_name: string;
  readonly grade_id: string;
  readonly phone?: string | null;
  readonly parent_phone?: string | null;
  readonly secondary_parent_phone?: string | null;
  readonly approval_status?: string | null;
}

export interface CandidateStudentForDedup {
  readonly fullNameAr: string;
  readonly gradeId: string;
  readonly parentPhone: string;
  readonly secondaryParentPhone?: string;
  readonly studentPhone?: string;
  readonly isSiblingAccount?: boolean;
}

export type StudentDuplicateEvaluation =
  | {
      readonly kind: "duplicate_person";
      readonly matchedStudent: ExistingStudentForDedup;
      readonly reasonAr: string;
    }
  | {
      readonly kind: "needs_sibling_flag";
      readonly existingCount: number;
      readonly matchedStudents: readonly ExistingStudentForDedup[];
    }
  | { readonly kind: "max_siblings_exceeded"; readonly existingCount: number }
  | { readonly kind: "allowed_sibling"; readonly existingSiblingCodes: readonly string[] }
  | { readonly kind: "unique" };

export function evaluateStudentDuplicateMatch(
  candidate: CandidateStudentForDedup,
  existingRows: readonly ExistingStudentForDedup[]
): StudentDuplicateEvaluation {
  const cParent = normalizeEgyptianPhoneStrict(candidate.parentPhone);
  const cSec = normalizeEgyptianPhoneStrict(candidate.secondaryParentPhone);
  const cStu = normalizeEgyptianPhoneStrict(candidate.studentPhone);
  const cParentSet = new Set([cParent, cSec].filter((p) => p.length >= 10));
  const cHasDistinctStudentPhone =
    cStu.length >= 10 && cStu !== cParent && cStu !== cSec;

  const phoneMatches: ExistingStudentForDedup[] = [];

  for (const row of existingRows) {
    if (row.approval_status === "rejected") continue;
    const ePhone = normalizeEgyptianPhoneStrict(row.phone);
    const eParent = normalizeEgyptianPhoneStrict(row.parent_phone);
    const eSec = normalizeEgyptianPhoneStrict(row.secondary_parent_phone);
    const eAllPhones = new Set([ePhone, eParent, eSec].filter((p) => p.length >= 10));

    const sim = computeCrossScriptNameSimilarity(candidate.fullNameAr, row.full_name);
    const sameGrade = row.grade_id === candidate.gradeId;

    const studentPhoneCollides =
      cHasDistinctStudentPhone &&
      ePhone.length >= 10 &&
      ePhone !== eParent &&
      ePhone === cStu;
    const sharesAnyPhone =
      [...cParentSet].some((p) => eAllPhones.has(p)) ||
      (cStu.length >= 10 && eAllPhones.has(cStu));
    const sharesParentPhone = [...cParentSet].some((p) => eAllPhones.has(p));

    if (studentPhoneCollides) {
      return {
        kind: "duplicate_person",
        matchedStudent: row,
        reasonAr: "رقم هاتف الطالب مسجل بالفعل لحساب طالب آخر.",
      };
    }

    if (sharesAnyPhone) {
      if (
        (sim.fullSim >= 0.72 && sim.firstTokenSim >= 0.7) ||
        sim.isTokenSubset ||
        (sameGrade && sim.firstTokenSim >= 0.85)
      ) {
        return {
          kind: "duplicate_person",
          matchedStudent: row,
          reasonAr: sim.isCrossScriptMatch
            ? "أنت مسجل لدينا بالفعل بنفس البيانات (تم اكتشاف تطابق الاسم بالعربية والإنجليزية)."
            : "أنت مسجل لدينا بالفعل بنفس الاسم وبيانات الهاتف.",
        };
      }
      if (sharesParentPhone) phoneMatches.push(row);
    } else if (sameGrade && sim.fullSim >= 0.86 && sim.firstTokenSim >= 0.78) {
      return {
        kind: "duplicate_person",
        matchedStudent: row,
        reasonAr: sim.isCrossScriptMatch
          ? "يوجد حساب مسجل بنفس الاسم والصف الدراسي (عربي/إنجليزي)."
          : "يوجد حساب مسجل بنفس الاسم والصف الدراسي بالفعل.",
      };
    }
  }

  if (phoneMatches.length > 0) {
    if (!candidate.isSiblingAccount) {
      return {
        kind: "needs_sibling_flag",
        existingCount: phoneMatches.length,
        matchedStudents: phoneMatches,
      };
    }
    if (phoneMatches.length >= MAX_SIBLINGS_PER_PARENT_PHONE) {
      return {
        kind: "max_siblings_exceeded",
        existingCount: phoneMatches.length,
      };
    }
    return {
      kind: "allowed_sibling",
      existingSiblingCodes: phoneMatches.map((m) => m.student_code),
    };
  }

  return { kind: "unique" };
}
