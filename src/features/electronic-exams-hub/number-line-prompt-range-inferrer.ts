/**
 * @file number-line-prompt-range-inferrer.ts
 * @description كاشف ذكي لأسئلة خط الأعداد ومستنتج المدى والخطوة ونمط التمثيل (نقاط / فترات)
 * لفتح لوحة خط الأعداد التفاعلي تلقائياً أمام الطالب في الامتحان الإلكتروني والواجب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { isStudentNumberLineDrawingPrompt } from "@math-pdf-core/pdf-layout-engine/long-division-and-algorithm-space-detector";
import { toWesternNumeralsSSOT } from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_NUMBER_LINE_PROMPT_RANGE_INFERRER =
  "number_line_prompt_range_inferrer" as const;

export interface InferredNumberLineConfig {
  readonly min: number;
  readonly max: number;
  readonly step: 1 | 0.5;
  readonly defaultMode: "points" | "interval";
}

const USE_OR_PLOT_NUMBER_LINE_RE =
  /(?:على\s+خط\s+الأعداد|باستخدام\s+خط\s+الأعداد|مستخدم[\u064B]*ا?[\u064B]*\s+خط\s+الأعداد)/i;
const READING_ONLY_EXISTING_FIGURE_RE =
  /^\s*(?:#\d+\s*)?(?:من\s+خط\s+الأعداد\s+المقابل|في\s+خط\s+الأعداد\s+المقابل|انظر\s+إلى\s+خط\s+الأعداد)/i;
const INTERVAL_OR_INEQUALITY_RE =
  /(?:فترة|متباينة|مجموعة\s+الحل|حيث\s*[a-zA-Zسص]\s*[<>≤≥]|[<>≤≥]|\\le|\\ge|\\lt|\\gt|∞|\\infty)/i;
const NEGATIVE_OR_INTEGER_CUE_RE = /(?:سالب|صحيح|معكوس)/;

export function shouldOpenInteractiveNumberLinePad(promptAr: string): boolean {
  const prompt = (promptAr || "").trim();
  if (!prompt) return false;
  if (isStudentNumberLineDrawingPrompt(prompt, false)) return true;
  if (READING_ONLY_EXISTING_FIGURE_RE.test(prompt)) return false;
  return USE_OR_PLOT_NUMBER_LINE_RE.test(prompt);
}

export function inferNumberLineConfigFromPrompt(promptAr: string): InferredNumberLineConfig {
  const raw = promptAr || "";
  const defaultMode: "points" | "interval" = INTERVAL_OR_INEQUALITY_RE.test(raw)
    ? "interval"
    : "points";

  const normalized = toWesternNumeralsSSOT(raw)
    .replace(/,/g, "")
    .replace(/\u2212/g, "-");

  const nums: number[] = [];
  const numRe = /(?:^|[^\d.])(-?\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = numRe.exec(normalized)) !== null) {
    const parsed = Number(m[1]);
    if (Number.isFinite(parsed) && Math.abs(parsed) <= 50) {
      nums.push(parsed);
    }
  }

  if (nums.length === 0) {
    return { min: -6, max: 6, step: 1, defaultMode };
  }

  const hasFraction = nums.some((n) => Math.abs(n - Math.round(n)) > 1e-6);
  const step: 1 | 0.5 = hasFraction ? 0.5 : 1;

  const minVal = Math.min(...nums);
  const maxVal = Math.max(...nums);
  const maxAbs = Math.max(...nums.map((n) => Math.abs(n)));

  if (minVal >= 0 && maxVal <= 12 && !NEGATIVE_OR_INTEGER_CUE_RE.test(raw)) {
    return {
      min: 0,
      max: Math.max(8, Math.min(12, Math.ceil(maxVal) + 2)),
      step,
      defaultMode,
    };
  }

  const bound = Math.max(6, Math.min(12, Math.ceil(maxAbs) + 1));
  return {
    min: -bound,
    max: bound,
    step,
    defaultMode,
  };
}
