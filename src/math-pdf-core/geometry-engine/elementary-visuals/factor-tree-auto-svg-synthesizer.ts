/**
 * @file factor-tree-auto-svg-synthesizer.ts
 * @description مولّد تلقائي ذكي لرسمة «شجرة العوامل الأولية» (Vector SVG) داخل مربع الحل للأمثلة المحلولة
 * ونماذج الإجابة كلما ذكر السؤال أو خطوات الحل «شجرة العوامل» أو التحليل إلى العوامل الأولية لعددين أو أكثر.
 * لا يُسرّب الرسم إلى نص سؤال الطالب أبداً (يُربط حصراً بـ `solutionRawSvgMarkup`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { NumeralDisplayMode } from "../../ssot/numeral-and-unit-ssot";
import { renderMathFactorTreeSVG } from "./math-factor-tree-svg-builder";

export const MODULE_ID_FACTOR_TREE_AUTO_SVG_SYNTHESIZER =
  "factor_tree_auto_svg_synthesizer" as const;

const FACTOR_TREE_MENTION_RE =
  /شجرة\s*العوامل|(?:حلل|التحليل)[\s\S]{0,40}العوامل\s*الأولية|(?:عوامله(?:ما|ا)?\s*الأولية)[\s\S]{0,35}(?:ع\.?\s*م\.?\s*أ|م\.?\s*م\.?\s*أ)/i;

const FRACTION_LATEX_RE = /\\frac\s*\{[^}]*\}\s*\{[^}]*\}/g;

function isCompositeNumber(n: number): boolean {
  if (n < 4) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return true;
  }
  return false;
}

function normalizeDigits(text: string): string {
  const map: Record<string, string> = {
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  };
  return text.replace(/[٠-٩]/g, (d) => map[d] ?? d);
}

export function extractFactorTreeTargetNumbers(promptText: string): number[] {
  const cleaned = normalizeDigits(promptText)
    .replace(FRACTION_LATEX_RE, " ")
    .replace(/\$/g, " ");

  const rawMatches = Array.from(cleaned.matchAll(/\b(\d{1,3})\b/g)).map((m) =>
    parseInt(m[1], 10)
  );

  const uniqueValid: number[] = [];
  for (const n of rawMatches) {
    if (!Number.isFinite(n) || n < 4 || n > 500) continue;
    if (!uniqueValid.includes(n)) uniqueValid.push(n);
  }

  return uniqueValid.slice(0, 3);
}

export function detectAndBuildFactorTreeSolutionSvg(params: {
  readonly promptText: string;
  readonly stepsText?: string;
  readonly numeralMode?: NumeralDisplayMode;
}): string | null {
  const prompt = params.promptText || "";
  const steps = params.stepsText || "";
  const combined = `${prompt} ${steps}`;

  if (!FACTOR_TREE_MENTION_RE.test(combined)) return null;

  // لا نرسم شجرة عوامل لأسئلة الكسور البحثة التي تذكر كسوراً فقط دون أعداد صحيحة مركبة واضحة
  if (/\\frac/.test(prompt) && !/شجرة\s*العوامل/.test(prompt)) return null;

  const numbers = extractFactorTreeTargetNumbers(prompt);
  if (numbers.length === 0) return null;
  if (!numbers.some(isCompositeNumber)) return null;

  const svg = renderMathFactorTreeSVG({
    numbers,
    numeralMode: params.numeralMode ?? "western",
    showSummary: true,
    title: "شجرة العوامل الأولية",
  });

  return svg.replace("<svg ", '<svg data-factor-tree-svg="true" ');
}
