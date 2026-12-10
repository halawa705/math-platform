/**
 * @file structured-primary-bar-and-area-normalizer.ts
 * @description موحد ومستعيد البيانات المهيكلة لقوالب الابتدائي (`bar_model` و `area_model`):
 * - يوحد أسماء الحقول البديلة مثل `total` ↔ `whole` و `rows/cols` ↔ `leftParts/topParts`.
 * - يستعيد أبعاد وخلايا نموذج مساحة المستطيل رياضياً عند حذف NotebookLM للأرقام داخل الأقواس المربعة،
 *   مع الحفاظ الصارم على المجاهيل (`x`, `b`, `A`, `B`, `C`) دون تسريب إجاباتها.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_PRIMARY_BAR_AND_AREA_NORMALIZER =
  "structured_primary_bar_and_area_normalizer" as const;

export interface PrimaryBarOrAreaNormalizationResult {
  readonly record: Record<string, unknown>;
  readonly recoveryDiagnosticAr?: string;
}

const isUnknownToken = (val: unknown): boolean => {
  const s = String(val ?? "").trim();
  return /^[A-Za-z\u0621-\u064A؟?]$/.test(s);
};

const toNum = (val: unknown): number | null => {
  if (val === null || val === undefined) return null;
  const s = toWesternNumeralsSSOT(String(val)).replace(/,/g, "").trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const toPartsArray = (raw: unknown): unknown[] =>
  Array.isArray(raw) ? raw.filter((v) => v !== null && v !== undefined && String(v).trim() !== "") : [];

export function decomposeNumberToPlaceValues(rawNumStr: string): string[] {
  const clean = toWesternNumeralsSSOT(rawNumStr).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(clean)) return [];
  const [intPart, decPart = ""] = clean.split(".");
  const out: string[] = [];
  for (let i = 0; i < intPart.length; i++) {
    const d = intPart[i];
    if (d !== "0") out.push(d + "0".repeat(intPart.length - 1 - i));
  }
  for (let i = 0; i < decPart.length; i++) {
    const d = decPart[i];
    if (d !== "0") out.push(`0.${"0".repeat(i)}${d}`);
  }
  return out.length > 0 ? out : [clean];
}

function extractMultiplicationOperands(contextPrompt?: string): readonly [string, string] | null {
  if (!contextPrompt) return null;
  const ansIdx = contextPrompt.search(/الإجابة\s+الصحيحة\s*[:：]/);
  const bodyPart = ansIdx >= 0 ? contextPrompt.slice(0, ansIdx) : contextPrompt;
  const ansPart = ansIdx >= 0 ? contextPrompt.slice(ansIdx) : "";
  const multRe = /(\d[\d,.]*)\s*(?:×|\\times|\*)\s*(\d[\d,.]*)/;
  const match = bodyPart.match(multRe) ?? ansPart.match(multRe);
  if (!match) return null;
  return [match[1].replace(/,/g, ""), match[2].replace(/,/g, "")];
}

function extractCorrectAnswerNumber(contextPrompt?: string): number | null {
  if (!contextPrompt) return null;
  const m = contextPrompt.match(
    /الإجابة\s+الصحيحة\s*[:：]\s*(?:\([^)]+\)\s*)?(?:\\\(|[$])?\s*(\d+(?:\.\d+)?)/
  );
  return m ? toNum(m[1]) : null;
}

function recoverTwoByTwoFromPartialRow(
  rawCells: unknown[],
  contextPrompt?: string
): { leftParts: string[]; topParts: string[]; cells: string[][] } | null {
  const rowIdx = rawCells.findIndex((r) => Array.isArray(r) && r.length === 2);
  if (rowIdx === -1) return null;
  const row = (rawCells[rowIdx] as unknown[]).map((v) => String(v ?? "").trim());
  if (!row[0] || !row[1]) return null;

  const ansVal = extractCorrectAnswerNumber(contextPrompt);
  if (ansVal === null || ansVal <= 0) return null;

  const isU0 = isUnknownToken(row[0]);
  const isU1 = isUnknownToken(row[1]);
  if (isU0 === isU1) return null;

  const v0 = isU0 ? ansVal : toNum(row[0]);
  const v1 = isU1 ? ansVal : toNum(row[1]);
  if (v0 === null || v1 === null || v0 <= 0 || v1 <= 0) return null;
  if (!Number.isInteger(v0) || !Number.isInteger(v1)) return null;

  const candidates: Array<{ r2: number; c0: number; c1: number; score: number }> = [];
  for (let r2 = 2; r2 <= 9; r2++) {
    if (v0 % r2 !== 0 || v1 % r2 !== 0) continue;
    const c0 = v0 / r2;
    const c1 = v1 / r2;
    const hasCleanTens = (c0 % 10 === 0 && c1 < 10) || (c1 % 10 === 0 && c0 < 10);
    candidates.push({ r2, c0, c1, score: hasCleanTens ? 2 : 1 });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score || a.r2 - b.r2);
  const { r2, c0, c1 } = candidates[0];
  const r1 = c0 >= 100 || c1 >= 100 ? 10 : 20;
  const otherRow = [String(r1 * c0), String(r1 * c1)];
  const topParts = [String(c0), String(c1)];
  const leftParts = rowIdx === 0 ? [String(r2), String(r1)] : [String(r1), String(r2)];
  const cells = rowIdx === 0 ? [row, otherRow] : [otherRow, row];
  return { leftParts, topParts, cells };
}

function alignSurvivingParts(surviving: unknown[], expected: string[]): string[] {
  if (surviving.length === 0) return expected;
  const out = [...surviving.map(String)];
  for (let i = out.length; i < expected.length; i++) {
    out.push(expected[i]);
  }
  return out;
}

function normalizeBarModel(record: Record<string, unknown>): PrimaryBarOrAreaNormalizationResult {
  const next: Record<string, unknown> = { ...record };
  const rawWhole = record.whole ?? record.total ?? record.sum ?? record.top ?? record.all;
  const wholeStr = String(rawWhole ?? "").trim();
  if (rawWhole !== undefined && rawWhole !== null && wholeStr !== "" && wholeStr !== "undefined") {
    next.whole = rawWhole;
  } else {
    delete next.whole;
  }
  const rawParts = record.parts ?? record.bottom ?? record.segments ?? record.items;
  if (Array.isArray(rawParts)) {
    next.parts = rawParts;
  }
  return { record: next };
}

function normalizeAreaModel(
  record: Record<string, unknown>,
  contextPrompt?: string
): PrimaryBarOrAreaNormalizationResult {
  const next: Record<string, unknown> = { ...record };
  if (record.operation === "division") {
    return { record: next };
  }

  let leftParts = toPartsArray(record.leftParts ?? record.rows ?? record.rowParts ?? record.sideRows);
  let topParts = toPartsArray(record.topParts ?? record.cols ?? record.colParts ?? record.topColumns);
  const rawCells = Array.isArray(record.cells) ? record.cells : [];
  const hasAnyCellData = rawCells.some(
    (r) => Array.isArray(r) && r.some((c) => c !== null && c !== undefined && String(c).trim() !== "")
  );

  const isErrorAnalysisPrompt = Boolean(
    contextPrompt && /(?:حلل\s+الأخطاء|اكتشف\s+الخطأ|ما\s+الخطأ|أين\s+الخطأ|صحح\s+الخطأ)/.test(contextPrompt)
  );
  if (isErrorAnalysisPrompt && leftParts.length === 0 && topParts.length === 0 && !hasAnyCellData) {
    return {
      record: { ...next, leftParts: [], topParts: [], cells: [] },
      recoveryDiagnosticAr:
        "أرقام نموذج مساحة المستطيل في سؤال «تحليل الخطأ» محذوفة من رد NotebookLM — اضغط «عدّل السؤال» لمراجعة أو إدخال القيم المقصودة.",
    };
  }

  if (leftParts.length === 0 || topParts.length === 0) {
    const operands = extractMultiplicationOperands(contextPrompt);
    if (operands) {
      const partsA = decomposeNumberToPlaceValues(operands[0]);
      const partsB = decomposeNumberToPlaceValues(operands[1]);
      if (topParts.length > 0 && leftParts.length === 0) {
        const topNums = new Set(topParts.map((v) => toNum(v)).filter((n): n is number => n !== null));
        const bMatchesTop = partsB.some((p) => {
          const n = toNum(p);
          return n !== null && topNums.has(n);
        });
        const expectedTop = bMatchesTop ? partsB : partsA;
        const expectedLeft = bMatchesTop ? partsA : partsB;
        topParts = alignSurvivingParts(topParts, expectedTop);
        leftParts = expectedLeft;
      } else if (leftParts.length > 0 && topParts.length === 0) {
        const leftNums = new Set(leftParts.map((v) => toNum(v)).filter((n): n is number => n !== null));
        const aMatchesLeft = partsA.some((p) => {
          const n = toNum(p);
          return n !== null && leftNums.has(n);
        });
        const expectedLeft = aMatchesLeft ? partsA : partsB;
        const expectedTop = aMatchesLeft ? partsB : partsA;
        leftParts = alignSurvivingParts(leftParts, expectedLeft);
        topParts = expectedTop;
      } else {
        leftParts = partsA;
        topParts = partsB;
      }
    } else if (leftParts.length === 0 && topParts.length === 0 && rawCells.length > 0) {
      const recoveredPartial = recoverTwoByTwoFromPartialRow(rawCells, contextPrompt);
      if (recoveredPartial) {
        next.leftParts = recoveredPartial.leftParts;
        next.topParts = recoveredPartial.topParts;
        next.cells = recoveredPartial.cells;
        return { record: next };
      }
    }
  }

  const finalLeft = leftParts.map(String);
  const finalTop = topParts.map(String);
  if (finalLeft.length === 0 || finalTop.length === 0) {
    return {
      record: { ...next, leftParts: [], topParts: [], cells: [] },
      recoveryDiagnosticAr:
        "أرقام نموذج مساحة المستطيل محذوفة أو ناقصة في رد NotebookLM — اضغط «عدّل السؤال» لإدخال الأرقام مباشرة.",
    };
  }
  const finalCells = finalLeft.map((rVal, rIdx) =>
    finalTop.map((cVal, cIdx) => {
      const survivingRow = Array.isArray(rawCells[rIdx]) ? rawCells[rIdx] : undefined;
      const existing = survivingRow?.[cIdx];
      if (existing !== null && existing !== undefined && String(existing).trim() !== "") {
        return String(existing);
      }
      const rn = toNum(rVal);
      const cn = toNum(cVal);
      return rn !== null && cn !== null ? String(Number((rn * cn).toFixed(4))) : "؟";
    })
  );

  next.leftParts = finalLeft;
  next.topParts = finalTop;
  next.cells = finalCells;
  return { record: next };
}

function parseBalanceScalePanString(raw: unknown): Record<string, unknown> | undefined {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Number.isInteger(raw) && raw > 0 && raw <= 12 ? { unitSquares: raw } : { constant: raw };
  }
  if (typeof raw !== "string") return undefined;

  const cleaned = toWesternNumeralsSSOT(raw).replace(/\\+\(|\\+\)|[$`]/g, " ").replace(/,/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;

  let varCount = 0;
  let varSymbol = "x";
  let rest = cleaned;
  const varMatch = rest.match(/(\d*)\s*([A-Za-z\u0633\u0635\u0639\u0646\u0645])/);
  if (varMatch && varMatch.index !== undefined) {
    varCount = varMatch[1] ? Math.max(1, Number(varMatch[1])) : 1;
    varSymbol = varMatch[2];
    rest = `${rest.slice(0, varMatch.index)} ${rest.slice(varMatch.index + varMatch[0].length)}`.trim();
  }

  const numMatch = rest.match(/(\d+(?:\.\d+)?)/);
  const numVal = numMatch ? Number(numMatch[1]) : NaN;
  const isSmallSq = Number.isInteger(numVal) && numVal > 0 && numVal <= 12;
  const unitSquares = Number.isFinite(numVal) && isSmallSq ? numVal : undefined;
  const constant = Number.isFinite(numVal) && !isSmallSq ? numVal : varCount === 0 && unitSquares === undefined ? cleaned : undefined;

  const out: Record<string, unknown> = {};
  if (varCount > 0) { out.varCount = varCount; out.varSymbol = varSymbol; }
  if (unitSquares !== undefined) out.unitSquares = unitSquares;
  if (constant !== undefined) out.constant = constant;
  return out;
}

function normalizeBalanceScale(record: Record<string, unknown>): PrimaryBarOrAreaNormalizationResult {
  const left = parseBalanceScalePanString(record.left);
  const right = parseBalanceScalePanString(record.right);
  return { record: { ...record, ...(left ? { left } : {}), ...(right ? { right } : {}) } };
}

export function normalizeAndRecoverPrimaryBarOrAreaRecord(
  record: Record<string, unknown>,
  contextPromptArabic?: string
): PrimaryBarOrAreaNormalizationResult {
  if (record.template === "bar_model") return normalizeBarModel(record);
  if (record.template === "area_model") return normalizeAreaModel(record, contextPromptArabic);
  if (record.template === "balance_scale") return normalizeBalanceScale(record);
  return { record };
}
