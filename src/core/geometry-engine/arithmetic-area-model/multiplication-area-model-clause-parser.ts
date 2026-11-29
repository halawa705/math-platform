/**
 * @file multiplication-area-model-clause-parser.ts
 * @description محلل حتمي لمسائل ووسوم نموذج مساحة المستطيل للضرب (أعداد صحيحة وعشرية، شبكات حتى 3×3)،
 * مع استخراج الأبعاد الرأسية والأفقية ومواقع الخلايا الصريحة والمجاهيل دون اختلاق أرقام افتراضية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import { resolveMultiplicationAreaModelCells } from "./area-model-sequential-cells-resolver";

export const MODULE_ID_MULTIPLICATION_AREA_MODEL_CLAUSE_PARSER =
  "multiplication_area_model_clause_parser" as const;

export interface AreaModelMultiplicationSpec {
  readonly kind: "multiplication";
  readonly topColumns: readonly string[];
  readonly sideRows: readonly string[];
  readonly cellValues: readonly (readonly string[])[];
}

const EASTERN_TO_WESTERN_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

export function normalizeDigitsToWestern(val: string): string {
  return val.replace(/[٠-٩]/g, (d) => EASTERN_TO_WESTERN_DIGITS[d] ?? d);
}

export function sanitizeMathToken(raw: string): string {
  return raw
    .replace(/[`$\\]/g, "")
    .replace(/(?<=\d),(?=\d{3}\b)/g, "")
    .replace(/[،\s]/g, "")
    .replace(/[.;:]+$/g, "")
    .trim();
}

export function isSymbolicAreaModelUnknown(val: string): boolean {
  const clean = val.replace(/[`$\s]/g, "").trim();
  if (!clean) return false;
  if (/^[0-9٠-٩]+(?:[.,][0-9٠-٩]+)?$/.test(clean)) return false;
  return /^(?:[?؟]|[A-Za-z]|س|ص|ع|ك|م|ن|أ|ب|جـ?)$/.test(clean);
}

function decomposeInteger(intStr: string): string[] {
  const parts: string[] = [];
  const len = intStr.length;
  for (let i = 0; i < len; i++) {
    const digit = intStr[i];
    if (digit !== "0") {
      parts.push(digit + "0".repeat(len - 1 - i));
    }
  }
  return parts.length > 0 ? parts : [intStr];
}

export function decomposeNumberToExpandedForm(valRaw: string): string[] {
  const clean = normalizeDigitsToWestern(sanitizeMathToken(valRaw));
  if (!clean) return [];

  if (clean.includes(".")) {
    const [intPart, decPart] = clean.split(".");
    const parts: string[] = [];
    if (intPart && intPart !== "0") {
      parts.push(...decomposeInteger(intPart));
    }
    if (decPart) {
      for (let i = 0; i < decPart.length; i++) {
        const digit = decPart[i];
        if (digit !== "0") {
          parts.push("0." + "0".repeat(i) + digit);
        }
      }
    }
    return parts.length > 0 ? parts : [clean];
  }

  return decomposeInteger(clean);
}

function extractDimensionTokens(segment: string): string[] {
  const tokens = segment.match(/[0-9]+(?:\.[0-9]+)?|[A-Za-z]|س|ص|ع|؟|\?/g);
  return tokens ? tokens.map(sanitizeMathToken).filter(Boolean) : [];
}

function formatComputedProduct(rowVal: string, colVal: string): string {
  if (isSymbolicAreaModelUnknown(rowVal) || isSymbolicAreaModelUnknown(colVal)) {
    return "؟";
  }
  const nR = Number(rowVal);
  const nC = Number(colVal);
  if (!Number.isFinite(nR) || !Number.isFinite(nC)) return "؟";
  const prod = nR * nC;
  if (Number.isInteger(prod)) return String(prod);
  return parseFloat(prod.toFixed(6)).toString();
}

export function parseMultiplicationAreaModelClauses(
  rawText: string
): AreaModelMultiplicationSpec | null {
  if (!rawText) return null;
  const normalized = normalizeDigitsToWestern(
    rawText
      .replace(/[`]/g, " ")
      .replace(/\\times/gi, "×")
      .replace(/\\\(|\\\)/g, " ")
      .replace(/\$/g, " ")
  );

  // إزالة واصف أبعاد الشبكة مثل "مقسم 2x2" حتى لا يُقرأ كعملية ضرب 2 × 2
  const textWithoutGridDims = normalized.replace(
    /(?:مقسم(?:\s*إلى)?|شبكة|أجزاء|خانات)\s*[0-9]+\s*[×x*]\s*[0-9]+/gi,
    " "
  );

  let sideRows: string[] = [];
  let topColumns: string[] = [];

  const verticalMatch = normalized.match(
    /(?:الأبعاد\s*الرأسية|أبعاده\s*الرأسية|البعدان\s*الرأسيان|البعدين\s*الرأسيين|الرأسيان|الرأسية|العرض\s*الرأسي|يسار\s*المستطيل)\s*(?:هما|هي|[:=])?\s*([^\n;؛\]]+?)(?=\s*(?:(?:[;؛]|\.(?!\d))|،?\s*و?\s*(?:الأبعاد\s*الأفقية|أبعاده\s*الأفقية|البعدان\s*الأفقيان|البعدين\s*الأفقيين|الأفقيان|الأفقية|الطول\s*الأفقي|أعلى\s*المستطيل|المساحات|مساحات|الخلايا|نواتج|المطلوب)|\]|$))/i
  );
  if (verticalMatch?.[1]) {
    sideRows = extractDimensionTokens(verticalMatch[1]);
  }

  const horizontalMatch = normalized.match(
    /(?:الأبعاد\s*الأفقية|أبعاده\s*الأفقية|البعدان\s*الأفقيان|البعدين\s*الأفقيين|الأفقيان|الأفقية|الطول\s*الأفقي|أعلى\s*المستطيل|الأفقي)\s*(?:هما|هي|[:=])?\s*([^\n;؛\]]+?)(?=\s*(?:(?:[;؛]|\.(?!\d))|،?\s*و?\s*(?:الأبعاد\s*الرأسية|أبعاده\s*الرأسية|البعدان\s*الرأسيان|البعدين\s*الرأسيين|الرأسيان|الرأسية|الرأسي|العرض\s*الرأسي|يسار\s*المستطيل|المساحات|مساحات|الخلايا|نواتج|المطلوب)|\]|$))/i
  );
  if (horizontalMatch?.[1]) {
    topColumns = extractDimensionTokens(horizontalMatch[1]);
  }

  if (sideRows.length === 0) {
    const rowsMatch = normalized.match(
      /صفين\s*(?:للعدد[^\(]*)?\s*(?:\(([^\)]+)\)|([0-9.\s]+و\s*[0-9.\s]+))/i
    );
    const rawRows = rowsMatch?.[1] ?? rowsMatch?.[2];
    if (rawRows) sideRows = extractDimensionTokens(rawRows);
  }

  if (topColumns.length === 0) {
    const colsMatch = normalized.match(
      /(?:عمودين|ثلاثة\s*أعمدة|أربعة\s*أعمدة)\s*(?:للعدد[^\(]*)?\s*(?:\(([^\)]+)\)|([0-9.\s]+و\s*[0-9.\s]+))/i
    );
    const rawCols = colsMatch?.[1] ?? colsMatch?.[2];
    if (rawCols) topColumns = extractDimensionTokens(rawCols);
  }

  // دعم نموذج مساحة المستطيل الجبري للتحليل بخاصية التوزيع: عرض مشترك ومساحات أجزاء جزئية
  const sharedWidthMatch = normalized.match(
    /(?:العرض(?:\s*(?:الخارجي|الرأسي|المشترك))*\s*(?:يساوي|=|:)?\s*)([0-9]+(?:\.[0-9]+)?|[a-zA-Zسصع])/i
  );
  const partialAreaMatches = Array.from(
    normalized.matchAll(
      /مساحة\s*الجزء\s*(?:الأول|الثاني|الثالث|\d+)\s*(?:تساوي|يساوي|=|:)?\s*([0-9]+(?:\.[0-9]+)?\s*[a-zA-Zسصع](?:\^\d+)?|[a-zA-Zسصع](?:\^\d+)?|[0-9]+(?:\.[0-9]+)?)/gi
    )
  );
  if (sharedWidthMatch?.[1] && partialAreaMatches.length >= 2) {
    const widthToken = sanitizeMathToken(sharedWidthMatch[1]);
    const partialAreas = partialAreaMatches
      .map((m) => sanitizeMathToken(m[1]))
      .filter(Boolean);
    if (widthToken && partialAreas.length >= 2) {
      const resolvedTop =
        topColumns.length === partialAreas.length
          ? topColumns
          : partialAreas.map(() => "؟");
      return {
        kind: "multiplication",
        topColumns: resolvedTop,
        sideRows: sideRows.length > 0 ? sideRows : [widthToken],
        cellValues: [partialAreas],
      };
    }
  }

  if (topColumns.length === 0 || sideRows.length === 0) {
    const mulMatch = textWithoutGridDims.match(
      /([0-9]+(?:\.[0-9]+)?)\s*(?:[×*]|\sx\s)\s*([0-9]+(?:\.[0-9]+)?)/i
    );
    if (!mulMatch) return null;
    const d1 = decomposeNumberToExpandedForm(mulMatch[1]);
    const d2 = decomposeNumberToExpandedForm(mulMatch[2]);
    if (d1.length === 0 || d2.length === 0) return null;
    if (d1.length >= d2.length) {
      topColumns = d1;
      sideRows = d2;
    } else {
      topColumns = d2;
      sideRows = d1;
    }
  }

  if (topColumns.length === 0 || sideRows.length === 0) return null;

  const cellGrid: string[][] = sideRows.map((r) =>
    topColumns.map((c) => formatComputedProduct(r, c))
  );

  const cellValues = resolveMultiplicationAreaModelCells({
    normalizedText: normalized,
    topColumns,
    sideRows,
    computedGrid: cellGrid,
  });

  return {
    kind: "multiplication",
    topColumns,
    sideRows,
    cellValues,
  };
}
