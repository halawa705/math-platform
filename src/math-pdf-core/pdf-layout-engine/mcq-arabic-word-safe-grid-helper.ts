/**
 * @file mcq-arabic-word-safe-grid-helper.ts
 * @description مساعد ذري موحّد لحساب شبكة عرض اختيارات أسئلة «اختر» بما يمنع تقطيع الكلمات العربية
 * داخل الأعمدة الضيقة (المذكرات، المراجعات، أوراق العمل، والامتحانات الإلكترونية على الموبايل).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { estimateVisualChoiceLength } from "./compact-mcq-inline-prompt-renderer";
import { isCompoundMultiPartMcqChoice } from "./mcq-compound-choice-display-formatter";

export const MODULE_ID_MCQ_ARABIC_WORD_SAFE_GRID_HELPER =
  "mcq_arabic_word_safe_grid_helper" as const;

export function hasCompoundMathChoice(choices: readonly string[]): boolean {
  return choices.some((c) =>
    /[×÷+=<>∪∩∈∉⊂⊆∅]|\\times|\\div|\\mathbb|\\setminus|\\cup|\\cap|\\in|\\notin|\\subset|\\subseteq|\\emptyset|\\varnothing|\\\{|\s-\s/.test(
      c
    )
  );
}

export function hasSpacesOrArabicWordChoice(choices: readonly string[]): boolean {
  return choices.some((c) => /\s/.test(c.trim()) || /[\u0600-\u06FF]{4,}/.test(c));
}

export function resolveWordSafeMcqGridColumns(params: {
  readonly choices: readonly string[];
  readonly isNarrowContext: boolean;
  readonly hasFigure?: boolean;
}): 1 | 2 | 4 {
  const { choices, isNarrowContext, hasFigure = false } = params;
  if (choices.length === 0) return 4;

  const maxLen = Math.max(
    ...choices.map(
      (c) => estimateVisualChoiceLength(c) + (isCompoundMultiPartMcqChoice(c) ? 5 : 0)
    )
  );
  const hasCompoundMath = hasCompoundMathChoice(choices);
  const hasSpacesOrArabicWord = hasSpacesOrArabicWordChoice(choices);

  const fourColLimit = isNarrowContext
    ? hasSpacesOrArabicWord
      ? 4
      : hasCompoundMath
        ? 4
        : 5
    : hasFigure
      ? hasCompoundMath
        ? 10
        : 14
      : hasCompoundMath
        ? 14
        : 18;

  const twoColLimit = isNarrowContext
    ? hasCompoundMath
      ? 22
      : 28
    : hasFigure
      ? hasCompoundMath
        ? 28
        : 34
      : hasCompoundMath
        ? 34
        : 46;

  if (maxLen <= fourColLimit) return 4;
  if (maxLen <= twoColLimit) return 2;
  return 1;
}

export function resolveMobileExamMcqGridClass(choices: readonly string[]): string {
  if (!choices || choices.length === 0) return "grid-cols-1 sm:grid-cols-2 gap-2.5";
  const maxLen = Math.max(
    ...choices.map(
      (c) => estimateVisualChoiceLength(c) + (isCompoundMultiPartMcqChoice(c) ? 5 : 0)
    )
  );
  const hasCompoundMath = hasCompoundMathChoice(choices);
  const hasSpacesOrArabicWord = hasSpacesOrArabicWordChoice(choices);

  if (maxLen <= 8 && !hasSpacesOrArabicWord && !hasCompoundMath) {
    return "grid-cols-2 gap-2.5";
  }
  if (maxLen <= 28) {
    return "grid-cols-1 sm:grid-cols-2 gap-2.5";
  }
  return "grid-cols-1 gap-2.5";
}
