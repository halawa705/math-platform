/**
 * @file statistics-blank-student-canvas-builder.ts
 * @description مصيّر القوالب الإحصائية الفارغة للطالب (خط الأعداد، المحاور، الساق والأوراق الفارغة، والدائرة الفارغة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import {
  parseBoxPlotSpecFromText,
  parseDotPlotSpecFromText,
} from "./statistics-natural-arabic-fact-parser";

export const MODULE_ID_STATISTICS_BLANK_STUDENT_CANVAS_BUILDER =
  "statistics_blank_student_canvas_builder" as const;

function cleanNumText(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/٫/g, ".")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    .replace(/\$/g, " ");
}

function extractRawNumberRun(text: string, minCount: number): number[] | null {
  const cleaned = cleanNumText(text);
  const runRe = /(-?\d+(?:\.\d+)?(?:\s*[،,;\s]\s*-?\d+(?:\.\d+)?)+)/g;
  let best: number[] | null = null;
  for (const m of cleaned.matchAll(runRe)) {
    const nums = (m[1].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite);
    if (nums.length >= minCount && (!best || nums.length > best.length)) best = nums;
  }
  return best;
}

function buildBlankFirstQuadStatsAxesSvg(numMode: NumeralDisplayMode, caption: string): string {
  const w = 280;
  const h = 160;
  const padL = 30;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const lines: string[] = [];
  for (let i = 1; i <= 5; i += 1) {
    const y = h - padB - (i / 5) * (h - padT - padB);
    lines.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="0.7" />`);
  }
  for (let i = 1; i <= 6; i += 1) {
    const x = padL + (i / 6) * (w - padL - padR);
    lines.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${h - padB}" stroke="#E2E8F0" stroke-width="0.7" />`);
  }
  const zeroLbl = formatNumeralsByModeSSOT(0, numMode);
  return `<svg xmlns="http://www.w3.org/2000/svg" data-blank-student-axis="true" viewBox="0 0 ${w} ${h}" width="100%" height="100%" style="background-color:#ffffff;">${lines.join("")}<line x1="${padL}" y1="${padT - 4}" x2="${padL}" y2="${h - padB}" stroke="#0F172A" stroke-width="1.4" /><line x1="${padL}" y1="${h - padB}" x2="${w - padR + 4}" y2="${h - padB}" stroke="#0F172A" stroke-width="1.4" /><text data-furniture="1" x="${padL - 5}" y="${h - padB + 4}" text-anchor="end" font-size="7.5" font-weight="700" fill="#64748B">${zeroLbl}</text><text x="${(w / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="8" font-weight="700" fill="#64748B">${caption}</text></svg>`;
}

function buildBlankStemLeafAndPieTemplates(promptText: string): string | null {
  if (/ساق\s*وأوراق|الساق\s*والأوراق/i.test(promptText)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" data-blank-student-axis="true" viewBox="0 0 240 124" width="100%" height="100%" style="background-color:#ffffff;"><rect x="20" y="10" width="200" height="92" rx="4" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.1" /><line x1="20" y1="34" x2="220" y2="34" stroke="#0F172A" stroke-width="1.3" /><line x1="150" y1="10" x2="150" y2="102" stroke="#0F172A" stroke-width="1.4" /><text x="185" y="25" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A">الساق</text><text x="85" y="25" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A">الأوراق</text><line x1="20" y1="56" x2="220" y2="56" stroke="#E2E8F0" stroke-width="0.9" /><line x1="20" y1="78" x2="220" y2="78" stroke="#E2E8F0" stroke-width="0.9" /><text x="120" y="116" text-anchor="middle" font-size="8" font-weight="700" fill="#64748B">نظّم البيانات في الجدول ثم اكتب المفتاح</text></svg>`;
  }
  if (/قطاع(?:ات)?\s*(?:ال)?دائري/i.test(promptText)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" data-blank-student-axis="true" viewBox="0 0 220 140" width="100%" height="100%" style="background-color:#ffffff;"><circle cx="110" cy="64" r="48" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" /><circle cx="110" cy="64" r="2.2" fill="#0F172A" /><line x1="110" y1="64" x2="110" y2="16" stroke="#94A3B8" stroke-width="1" stroke-dasharray="3,2" /><text x="110" y="130" text-anchor="middle" font-size="8" font-weight="700" fill="#64748B">ارسم القطاعات الدائرية داخل الدائرة</text></svg>`;
  }
  return null;
}

export function buildBlankStatsCanvasSvg(params: {
  readonly promptText: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly numeralMode?: NumeralDisplayMode;
}): string | null {
  const isAxisConstructionTarget =
    /(?:ارسم|مثّ?ل|و?مثّ?له\s*بياني)[\s\S]{0,60}?(?:مدرج|أعمدة|مضلع|منحنى|متجمع|صاعد|هابط|نازل)|(?:(?:ال)?جدول\s*(?:ال)?(?:تكراري|متجمع)[\s\S]{0,45}?(?:و\s*)?مثّ?له\s*بياني)/i.test(
      params.promptText
    );
  if (!isAxisConstructionTarget) {
    const specializedBlank = buildBlankStemLeafAndPieTemplates(params.promptText);
    if (specializedBlank) return specializedBlank;
  }
  const numMode = params.numeralMode ?? "western";
  if (
    isAxisConstructionTarget ||
    /مدرج|أعمدة|بالأعمدة|مضلع\s*تكراري|منحنى\s*(?:تكراري|متجمع)|صاعد|نازل|هابط/i.test(
      params.promptText
    )
  ) {
    return buildBlankFirstQuadStatsAxesSvg(numMode, "ارسم التمثيل البياني الإحصائي على المحاور");
  }
  if (!/صندوق|نقاط/i.test(params.promptText)) return null;
  const cleanPrompt = cleanNumText(params.promptText);
  const combined = cleanNumText([params.promptText, ...(params.solutionSteps ?? []), params.modelAnswerText ?? ""].join("\n"));

  let minA = 0;
  let maxA = 10;
  let step = 1;
  let resolved = false;

  if (/صندوق/i.test(cleanPrompt)) {
    const box = parseBoxPlotSpecFromText(cleanPrompt) ?? parseBoxPlotSpecFromText(combined);
    if (box) {
      minA = box.axisMin;
      maxA = box.axisMax;
      step = box.axisStep;
      resolved = true;
    } else {
      const nums = extractRawNumberRun(cleanPrompt, 5);
      if (nums) {
        minA = Math.min(...nums);
        maxA = Math.max(...nums);
        const span = Math.max(maxA - minA, 1);
        step = span > 25 ? 5 : span > 14 ? 2 : 1;
        minA = Math.floor(minA / step) * step;
        maxA = Math.ceil(maxA / step) * step;
        resolved = true;
      }
    }
  } else {
    const dot = parseDotPlotSpecFromText(cleanPrompt) ?? parseDotPlotSpecFromText(combined);
    if (dot) {
      minA = dot.minVal;
      maxA = dot.maxVal;
      step = dot.step;
      resolved = true;
    } else {
      const nums = extractRawNumberRun(cleanPrompt, 3);
      if (nums) {
        const unique = [...new Set(nums)].sort((a, b) => a - b);
        minA = unique[0];
        maxA = unique[unique.length - 1];
        const diffs: number[] = [];
        for (let i = 1; i < unique.length; i++) diffs.push(unique[i] - unique[i - 1]);
        const minDiff = diffs.length > 0 ? Math.min(...diffs) : 1;
        step = minDiff >= 10 ? 10 : minDiff >= 5 ? 5 : minDiff >= 2 && maxA - minA >= 14 ? 2 : 1;
        if ((maxA - minA) / step > 14) step = Math.ceil((maxA - minA) / 10);
        resolved = true;
      }
    }
  }

  if (!resolved || maxA <= minA || step <= 0) return null;

  const width = 340;
  const height = 102;
  const padLeft = 32;
  const padRight = 32;
  const axisY = 64;
  const plotWidth = width - padLeft - padRight;
  const span = Math.max(maxA - minA, 1);
  const toX = (val: number) => padLeft + ((val - minA) / span) * plotWidth;
  const lineStartX = padLeft - 14;
  const lineEndX = width - padRight + 14;

  const ticks: string[] = [];
  for (let v = minA; v <= maxA + 0.001; v += step) {
    const x = toX(v);
    ticks.push(`<line x1="${x.toFixed(1)}" y1="${axisY - 4.5}" x2="${x.toFixed(1)}" y2="${axisY + 4.5}" stroke="#0F172A" stroke-width="1.3" />`);
    ticks.push(`<text data-furniture="1" x="${x.toFixed(1)}" y="${axisY + 17}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif" fill="#0F172A">${formatNumeralsByModeSSOT(Math.round(v * 10) / 10, numMode)}</text>`);
  }

  return `
<svg xmlns="http://www.w3.org/2000/svg" data-blank-student-axis="true" viewBox="0 0 ${width} ${height}" width="100%" height="100%" style="background-color: #ffffff;">
  <line x1="${lineStartX}" y1="${axisY}" x2="${lineEndX}" y2="${axisY}" stroke="#0F172A" stroke-width="1.6" />
  <polygon points="${lineStartX},${axisY} ${lineStartX + 8},${axisY - 3.5} ${lineStartX + 8},${axisY + 3.5}" fill="#0F172A" />
  <polygon points="${lineEndX},${axisY} ${lineEndX - 8},${axisY - 3.5} ${lineEndX - 8},${axisY + 3.5}" fill="#0F172A" />
  ${ticks.join("\n  ")}
  <text x="${(width / 2).toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif" fill="#64748B">ارسم التمثيل المطلوب فوق خط الأعداد</text>
</svg>`.trim();
}
