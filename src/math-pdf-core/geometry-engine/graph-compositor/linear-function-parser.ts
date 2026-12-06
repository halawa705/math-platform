/**
 * @file linear-function-parser.ts
 * @description محلل المعادلات والمتباينات الخطية على المستوى الإحداثي (المرحلة 3.1 + 3.2 + 3.3):
 * - ص = aس + b
 * - خطوط أفقية (ص = c) ورأسية (س = a)
 * - متباينات خطية (ص > aس + b، ص ≤ c، س ≥ a) مع تحديد تظليل نصف المستوى ونمط الخط (منقط/متصل).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (< 150 سطراً).
 */

import type {
  GraphFunctionSpec,
  InequalityOperator,
  HalfPlaneShading,
} from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";

export const MODULE_ID_LINEAR_FUNCTION_PARSER = "linear_function_parser" as const;

const ARABIC_INDIC_DIGIT_MAP: Readonly<Record<string, string>> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

const UNICODE_FRACTION_MAP: Readonly<Record<string, string>> = {
  "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3",
};

export function normalizeFractionAndMinusTokens(raw: string): string {
  return (raw || "")
    .replace(/[٠-٩]/g, (d) => ARABIC_INDIC_DIGIT_MAP[d] ?? d)
    .replace(/\u2212/g, "-")
    .replace(/[½¼¾⅓⅔]/g, (f) => UNICODE_FRACTION_MAP[f] ?? f)
    .replace(/\\(?:d|t)?frac\{\s*([+-]?\d+(?:\.\d+)?)\s*\}\{\s*([+-]?\d+(?:\.\d+)?)\s*\}/g, "$1/$2");
}

export function parseSignedNumber(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const trimmed = raw.replace(/\s+/g, "");
  if (!trimmed) return fallback;
  const frac = trimmed.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
  if (frac) {
    const den = Number(frac[2]);
    if (Number.isFinite(den) && den !== 0) {
      return Number(frac[1]) / den;
    }
    return fallback;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : fallback;
}

export function parseSignedCoeff(raw: string | undefined, defaultIfEmpty = 1): number {
  if (!raw || raw.trim() === "" || raw.trim() === "+") return defaultIfEmpty;
  if (raw.trim() === "-") return -defaultIfEmpty;
  return parseSignedNumber(raw, defaultIfEmpty);
}

function normalizeLinearSyntax(raw: string): string {
  return normalizeFractionAndMinusTokens(raw)
    .replace(/\s+/g, "")
    .replace(/د\(س\)|ر\(س\)|ق\(س\)|[fghp]\([xt]\)|y/gi, "ص")
    .replace(/[xtن]/gi, "س")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=");
}

const LIN_NUM = "(?:\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)?|\\.\\d+)";
const LIN_SIGNED_NUM = `[+-]?${LIN_NUM}`;
const LIN_OPT_COEFF = `(?:[+-]?${LIN_NUM}|[+-])?`;

export function parseLinearFunctionOrInequality(rawLine: string): GraphFunctionSpec | null {
  const s = normalizeLinearSyntax(rawLine);
  let m: RegExpMatchArray | null;

  // 1. متباينات خطية بدلالة ص: ص (>=|>|<=|<) aس + b
  if ((m = s.match(new RegExp(`^ص(>=|>|<=|<)(${LIN_OPT_COEFF})س(${LIN_SIGNED_NUM})?$`, "u")))) {
    const op = m[1] as InequalityOperator;
    const a = parseSignedCoeff(m[2], 1);
    const b = m[3] !== undefined ? parseSignedNumber(m[3], 0) : 0;
    const isStrict = op === ">" || op === "<";
    const shade: HalfPlaneShading = op.startsWith(">") ? "above" : "below";
    return {
      kind: "linear",
      a,
      b,
      c: 0,
      label: rawLine.trim(),
      inequalityOp: op,
      dashed: isStrict,
      shadeHalfPlane: shade,
    };
  }

  // 2. متباينات أفقية: ص (>=|>|<=|<) c
  if ((m = s.match(new RegExp(`^ص(>=|>|<=|<)(${LIN_SIGNED_NUM})$`, "u")))) {
    const op = m[1] as InequalityOperator;
    const c = parseSignedNumber(m[2], 0);
    const isStrict = op === ">" || op === "<";
    const shade: HalfPlaneShading = op.startsWith(">") ? "above" : "below";
    return {
      kind: "horizontal_line",
      a: c,
      b: 0,
      c: 0,
      label: rawLine.trim(),
      inequalityOp: op,
      dashed: isStrict,
      shadeHalfPlane: shade,
    };
  }

  // 3. متباينات رأسية: س (>=|>|<=|<) a
  if ((m = s.match(new RegExp(`^س(>=|>|<=|<)(${LIN_SIGNED_NUM})$`, "u")))) {
    const op = m[1] as InequalityOperator;
    const a = parseSignedNumber(m[2], 0);
    const isStrict = op === ">" || op === "<";
    const shade: HalfPlaneShading = op.startsWith(">") ? "right" : "left";
    return {
      kind: "vertical_line",
      a,
      b: 0,
      c: 0,
      label: rawLine.trim(),
      inequalityOp: op,
      dashed: isStrict,
      shadeHalfPlane: shade,
    };
  }

  // 4. معادلة خطية قياسية: ص = aس + b أو ص = b ± aس
  if ((m = s.match(new RegExp(`^ص=(${LIN_OPT_COEFF})س(${LIN_SIGNED_NUM})?$`, "u")))) {
    const a = parseSignedCoeff(m[1], 1);
    const b = m[2] !== undefined ? parseSignedNumber(m[2], 0) : 0;
    return { kind: "linear", a, b, c: 0, label: rawLine.trim() };
  }

  if ((m = s.match(new RegExp(`^ص=(${LIN_SIGNED_NUM})([+-](?:${LIN_NUM})?)س$`, "u")))) {
    const b = parseSignedNumber(m[1], 0);
    const a = parseSignedCoeff(m[2], 1);
    return { kind: "linear", a, b, c: 0, label: rawLine.trim() };
  }

  // 5. خط أفقي: ص = c
  if ((m = s.match(new RegExp(`^ص=(${LIN_SIGNED_NUM})$`, "u")))) {
    return { kind: "horizontal_line", a: parseSignedNumber(m[1], 0), b: 0, c: 0, label: rawLine.trim() };
  }

  // 6. خط رأسي: س = a
  if ((m = s.match(new RegExp(`^س=(${LIN_SIGNED_NUM})$`, "u")))) {
    return { kind: "vertical_line", a: parseSignedNumber(m[1], 0), b: 0, c: 0, label: rawLine.trim() };
  }

  return null;
}
