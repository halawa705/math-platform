/**
 * @file math-logical-solution-steps-merger.ts
 * @description دامج خطوات الحل المنطقية: يفصل الخطوات بأمان رياضي ويجمع النقاط الفرعية القصيرة
 * والمجزّأة تحت خطوتها الرئيسية المرقمة دون تحويل كل سطر فرعي إلى شارة خطوة مستقلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import { splitRawSolutionStepsMathSafe } from "./math-safe-solution-steps-splitter";

export const MODULE_ID_MATH_LOGICAL_SOLUTION_STEPS_MERGER =
  "math_logical_solution_steps_merger" as const;

export function mergeLogicalSolutionSteps(rawStepsText: string): string[] {
  if (!rawStepsText) return [];
  const isTableBlock = (s: string) => /^\s*\|.*\|/m.test(s);
  const entries = splitRawSolutionStepsMathSafe(rawStepsText)
    .map((raw) => {
      const isTable = isTableBlock(raw);
      const isSubBullet = !isTable && /^\s*[-•*]\s+/.test(raw);
      const isNumbered =
        !isTable &&
        /^\s*(?:\d+[.)-]|(?:\(\d+\))|(?:الخطوة|خطوة)\s*(?:\d+|الأولى|الثانية|الثالثة|الرابعة))/i.test(raw);
      const text = isTable
        ? raw.trim()
        : raw
            .replace(/^\s*(?:[-•*]|\d+[.)-]|\(\d+\)|(?:الخطوة|خطوة)\s*(?:\d+|الأولى|الثانية|الثالثة|الرابعة)\s*[:.-]?)\s*/i, "")
            .replace(/\s*---+\s*$/g, "")
            .trim();
      return { isTable, isSubBullet, isNumbered, text };
    })
    .filter((e) => e.text.length > 0 && !/^[-*_"'«»“”`•.\s]{1,}$/.test(e.text));

  const hasNumberedSteps = entries.some((e) => e.isNumbered);
  const merged: string[] = [];
  let lastMergedShortBullet = false;

  for (const entry of entries) {
    const prev = merged[merged.length - 1];
    if (hasNumberedSteps && entry.isSubBullet && prev && !isTableBlock(prev)) {
      const canInlineBullet =
        entry.text.length <= 42 &&
        !entry.text.includes("\\frac") &&
        (/[:：]\s*$/.test(prev) || lastMergedShortBullet);
      if (canInlineBullet) {
        merged[merged.length - 1] = lastMergedShortBullet
          ? `${prev} ، ${entry.text}`
          : `${prev} ${entry.text}`;
        lastMergedShortBullet = true;
      } else {
        merged[merged.length - 1] = `${prev}\n• ${entry.text}`;
        lastMergedShortBullet = false;
      }
      continue;
    }

    lastMergedShortBullet = false;
    if (
      prev &&
      !isTableBlock(prev) &&
      !entry.isTable &&
      (/[:：]\s*$/.test(prev) || (entry.text.startsWith("$") && entry.text.endsWith("$") && prev.length < 55 && !prev.includes("$")))
    ) {
      merged[merged.length - 1] = `${prev} ${entry.text}`.replace(/\s{2,}/g, " ").trim();
    } else {
      merged.push(entry.text);
    }
  }
  return merged;
}
