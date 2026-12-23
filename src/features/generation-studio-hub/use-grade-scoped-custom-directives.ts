"use client";

/**
 * @file use-grade-scoped-custom-directives.ts
 * @description خطاف ذري يعزل توجيهات المعلم الخاصة حسب الصف الدراسي:
 * عند تغيير الصف، يُوقف التوجيه المحفوظ من صف سابق تلقائياً حتى لا يتسرب إلى البرومبت الجديد،
 * مع توفير تفعيل يدوي للصف الحالي أو مسح فوري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 85 سطراً).
 */

import { useEffect, useState } from "react";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";

export const MODULE_ID_USE_GRADE_SCOPED_CUSTOM_DIRECTIVES =
  "use_grade_scoped_custom_directives" as const;

export interface UseGradeScopedCustomDirectivesParams {
  readonly gradeId: string;
  readonly initialDirectives?: string;
  readonly initialDirectivesGradeId?: string;
  readonly onPersist: (patch: {
    readonly customDirectives: string;
    readonly customDirectivesGradeId?: string;
  }) => void;
}

export interface UseGradeScopedCustomDirectivesResult {
  readonly rawDirectives: string;
  readonly effectiveDirectives: string;
  readonly isPausedForDifferentGrade: boolean;
  readonly pausedFromGradeNameAr?: string;
  readonly handleChangeDirectives: (nextText: string) => void;
  readonly handleActivateForCurrentGrade: () => void;
  readonly handleClearDirectives: () => void;
}

export function useGradeScopedCustomDirectives(
  params: UseGradeScopedCustomDirectivesParams
): UseGradeScopedCustomDirectivesResult {
  const { gradeId, initialDirectives = "", initialDirectivesGradeId, onPersist } = params;
  const [rawDirectives, setRawDirectives] = useState<string>(initialDirectives);
  const [savedGradeId, setSavedGradeId] = useState<string | undefined>(
    initialDirectivesGradeId
  );

  useEffect(() => {
    if (rawDirectives.trim() && !savedGradeId) {
      setSavedGradeId(gradeId);
      onPersist({ customDirectives: rawDirectives, customDirectivesGradeId: gradeId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPausedForDifferentGrade =
    Boolean(rawDirectives.trim()) &&
    Boolean(savedGradeId) &&
    savedGradeId !== gradeId;

  const effectiveDirectives = isPausedForDifferentGrade ? "" : rawDirectives;

  const pausedFromGradeNameAr = isPausedForDifferentGrade
    ? EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === savedGradeId)?.nameArabic
    : undefined;

  const handleChangeDirectives = (nextText: string) => {
    const nextGradeId = nextText.trim() ? gradeId : undefined;
    setRawDirectives(nextText);
    setSavedGradeId(nextGradeId);
    onPersist({ customDirectives: nextText, customDirectivesGradeId: nextGradeId });
  };

  const handleActivateForCurrentGrade = () => {
    const nextGradeId = rawDirectives.trim() ? gradeId : undefined;
    setSavedGradeId(nextGradeId);
    onPersist({ customDirectives: rawDirectives, customDirectivesGradeId: nextGradeId });
  };

  const handleClearDirectives = () => {
    setRawDirectives("");
    setSavedGradeId(undefined);
    onPersist({ customDirectives: "", customDirectivesGradeId: undefined });
  };

  return {
    rawDirectives,
    effectiveDirectives,
    isPausedForDifferentGrade,
    pausedFromGradeNameAr,
    handleChangeDirectives,
    handleActivateForCurrentGrade,
    handleClearDirectives,
  };
}
