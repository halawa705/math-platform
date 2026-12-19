/**
 * @file standard-deviation-solution-table-synthesizer.ts
 * @description مُولّد جداول الانحراف المعياري الحسابية الحتمية داخل الحلول النموذجية والأمثلة المحلولة فقط:
 * يدعم البيانات المفردة، مخطط الساق والأوراق، الجداول التكرارية البسيطة (x, f)، والجداول التكرارية ذات المجموعات / المدرج التكراري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { parseHistogramSpecFromText } from "./statistics-natural-arabic-fact-parser";
import { parseStemAndLeafSpecFromText } from "./stem-and-leaf-plot-svg-builder";
import { extractFrequencyPairsFromStructuredTag } from "./frequency-table-numeric-pairs-extractor";

export const MODULE_ID_STANDARD_DEVIATION_SOLUTION_TABLE_SYNTHESIZER =
  "standard_deviation_solution_table_synthesizer" as const;

export interface EnrichStandardDeviationSolutionParams {
  readonly promptText: string;
  readonly rawDrawingTagArabic?: string;
  readonly solutionSteps?: readonly string[];
  readonly modelAnswerText?: string;
  readonly notationLanguage?: MathNotationLanguage;
}

export interface EnrichedStandardDeviationSolutionResult {
  readonly enrichedSteps: readonly string[];
  readonly enrichedModelAnswer: string;
}

interface SynthesizedStdDevPayload {
  readonly tableMd: string;
  readonly formulaLine: string;
}

function normalizeMathDigits(text: string): string {
  return toWesternNumeralsSSOT(text || "")
    .replace(/٫/g, ".")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    .replace(/^\s*\|(?:\s*:?-{2,}:?\s*\|)+\s*$/gm, "");
}

function hasExistingMarkdownTable(solutionSteps?: readonly string[], modelAnswerText?: string): boolean {
  const combined = [...(solutionSteps ?? []), modelAnswerText ?? ""].join("\n");
  return /(?:^|\n)\s*\|[^\n]+\|\s*\n\s*\|\s*:?-{2,}:?/m.test(combined);
}

function fmtNum(val: number): string {
  const rounded = Math.round(val * 1000) / 1000;
  if (Math.abs(rounded) < 1e-9) return "0";
  return Number.isInteger(rounded) ? String(rounded) : String(Number(rounded.toFixed(2)));
}

function isInverseOrConceptualStdDevQuestion(prompt: string): boolean {
  const clean = normalizeMathDigits(prompt);
  if (!/(?:انحراف\s*معياري|الانحراف\s*المعياري|\\sigma)/i.test(clean)) return true;
  if (/(?:مجموع\s*مربعات\s*انحرافات)/i.test(clean)) return true;
  if (
    /(?:إذا\s*كان|وكان|حيث\s*كان|علماً\s*بأن)[^\n.؟]{0,40}(?:ال)?انحراف\s*(?:ال)?معياري/i.test(clean) ||
    /(?:ال)?انحراف\s*(?:ال)?معياري[^\n.؟]{0,30}(?:يساوي|=)/i.test(clean)
  ) {
    return true;
  }
  const isConceptualImpact = /(?:أثر|تأثير|تغير|يتغير|تتغير|أيهما\s*يتغير|قارن|لماذا)[^\n.؟]{0,60}(?:ال)?انحراف\s*(?:ال)?معياري/i.test(clean);
  const explicitlyAsksCalculation = /(?:احسب|أوجد|أوجد\s*قيمة)\s*(?:الوسط\s*الحسابي\s*و)?(?:ال)?انحراف\s*(?:ال)?معياري/i.test(clean);
  if (isConceptualImpact && !explicitlyAsksCalculation) {
    return true;
  }
  return false;
}

function buildFormulaLine(sumSq: number, countN: number, isArabic: boolean): string {
  const sigmaVal = Math.sqrt(sumSq / countN);
  const rounded = fmtNum(sigmaVal);
  const isExact = Math.abs(sigmaVal - Math.round(sigmaVal * 1000) / 1000) < 1e-6;
  const rel = isExact ? "=" : "\\approx";
  if (isArabic) {
    const arRel = isExact ? "=" : "≈";
    return `الانحراف المعياري: ع = √(${fmtNum(sumSq)} ÷ ${fmtNum(countN)}) ${arRel} ${rounded}`;
  }
  return `الانحراف المعياري: $\\sigma = \\sqrt{\\frac{${fmtNum(sumSq)}}{${fmtNum(countN)}}} ${rel} ${rounded}$`;
}

function tryBuildGroupedTableMarkdown(
  combinedSource: string,
  isArabic: boolean
): SynthesizedStdDevPayload | null {
  const hist = parseHistogramSpecFromText(combinedSource);
  if (!hist || hist.intervals.length < 2) return null;

  const validBins = hist.intervals.filter(
    (iv) => iv.lowerBound !== undefined && iv.upperBound !== undefined && iv.frequency >= 0
  );
  if (validBins.length < 2) return null;

  const totalFreq = validBins.reduce((acc, b) => acc + b.frequency, 0);
  if (totalFreq <= 0) return null;

  const midpoints = validBins.map((b) => ((b.lowerBound ?? 0) + (b.upperBound ?? 0)) / 2);
  const sumXF = validBins.reduce((acc, b, idx) => acc + midpoints[idx] * b.frequency, 0);
  const mean = sumXF / totalFreq;

  let sumSqDevF = 0;
  const rows = validBins.map((b, idx) => {
    const x = midpoints[idx];
    const xf = x * b.frequency;
    const dev = x - mean;
    const devSq = dev * dev;
    const devSqF = devSq * b.frequency;
    sumSqDevF += devSqF;
    const label = b.intervalLabel.replace(/\s+/g, "");
    return `| $${label}$ | $${fmtNum(x)}$ | $${fmtNum(b.frequency)}$ | $${fmtNum(xf)}$ | $${fmtNum(dev)}$ | $${fmtNum(devSq)}$ | $${fmtNum(devSqF)}$ |`;
  });

  const header = isArabic
    ? "| المجموعات | مركز المجموعة (س) | ك | س × ك | س − س̄ | (س − س̄)² | (س − س̄)² × ك |"
    : "| المجموعات | مركز المجموعة ($x$) | $f$ | $x \\cdot f$ | $x - \\bar{x}$ | $(x - \\bar{x})^2$ | $(x - \\bar{x})^2 \\cdot f$ |";
  return {
    tableMd: [
      header,
      "| :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
      ...rows,
      `| **المجموع** | — | $${fmtNum(totalFreq)}$ | $${fmtNum(sumXF)}$ | — | — | $${fmtNum(sumSqDevF)}$ |`,
    ].join("\n"),
    formulaLine: buildFormulaLine(sumSqDevF, totalFreq, isArabic),
  };
}

function tryBuildFrequencyTableMarkdown(
  promptText: string,
  rawDrawingTagArabic: string | undefined,
  isArabic: boolean
): SynthesizedStdDevPayload | null {
  const t = normalizeMathDigits(promptText);
  const m = t.match(
    /(?:القيم|المفردات|الدرجات|العمر|الأعمار|الأجور)\s*(?:\([^)]*\))?\s*[:：=]\s*([^\n]+?)\s*(?:[؛;\n/|]+\s*|\s{2,})(?:التكرار(?:ات)?)\s*(?:\([^)]*\))?\s*[:：=]\s*([^\n]+)/i
  );
  let xs: number[] = [];
  let fs: number[] = [];
  if (m && !/\d+\s*[-–]\s*(?:[,،؛;\s]|$)/.test(m[1])) {
    xs = (m[1].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    fs = (m[2].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  }
  if (xs.length < 2 || xs.length !== fs.length) {
    const fromTag = extractFrequencyPairsFromStructuredTag([rawDrawingTagArabic ?? "", promptText].filter(Boolean).join("\n"));
    if (!fromTag) return null;
    xs = fromTag.xs;
    fs = fromTag.fs;
  }

  const totalF = fs.reduce((a, b) => a + b, 0);
  if (totalF <= 0) return null;

  const sumXF = xs.reduce((acc, x, i) => acc + x * fs[i], 0);
  const mean = sumXF / totalF;
  let sumSqDevF = 0;

  const rows = xs.map((x, i) => {
    const f = fs[i];
    const xf = x * f;
    const dev = x - mean;
    const devSq = dev * dev;
    const devSqF = devSq * f;
    sumSqDevF += devSqF;
    return `| $${fmtNum(x)}$ | $${fmtNum(f)}$ | $${fmtNum(xf)}$ | $${fmtNum(dev)}$ | $${fmtNum(devSq)}$ | $${fmtNum(devSqF)}$ |`;
  });

  const header = isArabic
    ? "| س | ك | س × ك | س − س̄ | (س − س̄)² | (س − س̄)² × ك |"
    : "| $x$ | $f$ | $x \\cdot f$ | $x - \\bar{x}$ | $(x - \\bar{x})^2$ | $(x - \\bar{x})^2 \\cdot f$ |";
  return {
    tableMd: [
      header,
      "| :---: | :---: | :---: | :---: | :---: | :---: |",
      ...rows,
      `| **المجموع** | $${fmtNum(totalF)}$ | $${fmtNum(sumXF)}$ | — | — | $${fmtNum(sumSqDevF)}$ |`,
    ].join("\n"),
    formulaLine: buildFormulaLine(sumSqDevF, totalF, isArabic),
  };
}

function extractValuesFromStemAndLeaf(combinedSource: string): number[] | null {
  const spec = parseStemAndLeafSpecFromText(combinedSource);
  if (!spec) return null;

  let leafScale = 1;
  let stemScale = 10;
  const keyM = spec.keyArabic?.match(/(\d+(?:\.\d+)?)\s*\|\s*(\d+(?:\.\d+)?)\s*تعني\s*(\d+(?:\.\d+)?)/i);
  if (keyM) {
    const a = Number(keyM[1]);
    const b = Number(keyM[2]);
    const target = Number(keyM[3]);
    if (keyM[3].includes(".")) {
      stemScale = 1;
      leafScale = 0.1;
    } else if (Math.abs(a * 10 + b - target) < 1e-6 || Math.abs(b * 10 + a - target) < 1e-6) {
      stemScale = 10;
      leafScale = 1;
    }
  }

  const values: number[] = [];
  for (const row of spec.rows) {
    const stemNum = Number(row.stem);
    if (!Number.isFinite(stemNum)) continue;
    for (const lv of row.leaves) {
      const leafNum = Number(lv);
      if (Number.isFinite(leafNum)) {
        values.push(Math.round((stemNum * stemScale + leafNum * leafScale) * 1000) / 1000);
      }
    }
  }
  return values.length >= 3 ? values : null;
}

function extractUngroupedNumericValues(promptText: string, rawDrawingTagArabic?: string): number[] | null {
  const combined = rawDrawingTagArabic ? `${rawDrawingTagArabic}\n${promptText}` : promptText;
  const fromStem = extractValuesFromStemAndLeaf(combined);
  if (fromStem) return fromStem;

  const cleanedPrompt = normalizeMathDigits(promptText)
    .replace(/مقرباً[\s\S]*$/i, "")
    .replace(/لأقرب[\s\S]*$/i, "");

  // تجاهل المسائل الرمزية مثل (a+3), (a+8) أو (س+2) أو القيم المجهولة المفردة مثل 4, 7, 10, a, b
  if (
    /\([a-zA-Zسصع]\s*[+\-]|\b[a-zA-Zسصع]\s*[+\-]\s*\d+/i.test(cleanedPrompt) ||
    /(?:-?\d+(?:\.\d+)?\s*[،,]\s*){2,}[a-zA-Zسصعك]\b|\b[a-zA-Zسصعك]\s*[،,]\s*-?\d+/i.test(cleanedPrompt)
  ) {
    return null;
  }

  const listRegex = /(-?\d+(?:\.\d+)?(?:\s*[،,]\s*-?\d+(?:\.\d+)?){2,})/g;
  let bestList: number[] | null = null;
  for (const m of cleanedPrompt.matchAll(listRegex)) {
    const nums = (m[1].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (nums.length >= 3 && (!bestList || nums.length > bestList.length)) {
      bestList = nums;
    }
  }
  return bestList;
}

function tryBuildUngroupedTableMarkdown(
  promptText: string,
  rawDrawingTagArabic: string | undefined,
  isArabic: boolean
): SynthesizedStdDevPayload | null {
  const values = extractUngroupedNumericValues(promptText, rawDrawingTagArabic);
  if (!values || values.length < 3) return null;

  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  let sumSqDev = 0;

  const rows = values.map((x) => {
    const dev = x - mean;
    const devSq = dev * dev;
    sumSqDev += devSq;
    return `| $${fmtNum(x)}$ | $${fmtNum(dev)}$ | $${fmtNum(devSq)}$ |`;
  });

  const header = isArabic
    ? "| س | س − س̄ | (س − س̄)² |"
    : "| $x$ | $x - \\bar{x}$ | $(x - \\bar{x})^2$ |";
  return {
    tableMd: [
      header,
      "| :---: | :---: | :---: |",
      ...rows,
      `| **المجموع** | — | $${fmtNum(sumSqDev)}$ |`,
    ].join("\n"),
    formulaLine: buildFormulaLine(sumSqDev, values.length, isArabic),
  };
}

export function enrichStandardDeviationSolutionWithTable(
  params: EnrichStandardDeviationSolutionParams
): EnrichedStandardDeviationSolutionResult | null {
  const steps = (params.solutionSteps ?? []).map((s) => s.trim()).filter(Boolean);
  const modelAns = (params.modelAnswerText ?? "").trim();
  if (steps.length === 0 && !modelAns) return null;

  if (hasExistingMarkdownTable(steps, modelAns)) return null;
  if (isInverseOrConceptualStdDevQuestion(params.promptText)) return null;

  const combinedMeta = `${params.promptText}\n${steps.join("\n")}\n${modelAns}`;
  const isArabic =
    params.notationLanguage === "arabic" ||
    (!params.notationLanguage && /(?:س̄|\(\s*س\s*\)|\(\s*ك\s*\))/.test(combinedMeta));

  const combinedSource = [params.rawDrawingTagArabic ?? "", params.promptText].filter(Boolean).join("\n");
  const payload =
    tryBuildGroupedTableMarkdown(combinedSource, isArabic) ??
    tryBuildFrequencyTableMarkdown(params.promptText, params.rawDrawingTagArabic, isArabic) ??
    tryBuildUngroupedTableMarkdown(params.promptText, params.rawDrawingTagArabic, isArabic);

  if (!payload) return null;

  const combinedText = [...steps, modelAns].join(" ");
  const hasSqrtCalc =
    /(?:\\sqrt|√)\s*[\{(]?(?:\\frac|\\dfrac|\d|\.)/.test(combinedText) ||
    /(?:\\sigma|ع)\s*(?:=|\\approx|≈)/.test(combinedText);
  const tailFormula = hasSqrtCalc ? [] : [payload.formulaLine];

  if (steps.length > 0) {
    const finalIdx = steps.findIndex((s) => /^(?:الناتج|الإجابة)[_\s]النهائي/i.test(s));
    const meanIdx = steps.findIndex(
      (s) =>
        !/^(?:الناتج|الإجابة)[_\s]النهائي/i.test(s) &&
        /(?:الوسط\s*الحسابي|\\(?:bar|overline)\{[xX]\}|س̄)/i.test(s)
    );
    let insertAt = meanIdx >= 0 ? meanIdx + 1 : 0;
    if (finalIdx >= 0 && insertAt > finalIdx) {
      insertAt = finalIdx;
    }
    const enrichedSteps = [
      ...steps.slice(0, insertAt),
      payload.tableMd,
      ...steps.slice(insertAt),
      ...tailFormula,
    ];
    return { enrichedSteps, enrichedModelAnswer: modelAns };
  }

  const enrichedSteps = [payload.tableMd, modelAns, ...tailFormula];
  return { enrichedSteps, enrichedModelAnswer: enrichedSteps.join("\n") };
}
