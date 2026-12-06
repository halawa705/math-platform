/**
 * @file coordinate-quadrant-and-projection-leak-guard.ts
 * @description حارس منع تسريب الإجابات في مسائل الأرباع والمحاور ومساقط النقط المنفردة،
 * مع موحّد تنظيف رموز LaTeX لإحداثيات المستوى وتنسيق علامة المجهول `(?, ?)` دون تداخل اتجاه الحروف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import {
  localizeGeometricVertexLabelSSOT,
  toWesternNumeralsSSOT,
  type MathNotationLanguage,
} from "../../ssot/numeral-and-unit-ssot";
import { convertGeometryLatexToPlainText } from "../description-intake/geometry-latex-to-plain-normalizer";

export interface ParsedCoordinatePoint {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

/** استخراج أزواج الإحداثيات المسماة من النص (مثل A(2, 3) أو أ(1، 4) أو جـ(3، 4) أو نقطة الأصل و(0, 0)) */
export function extractCoordinatePointsFromText(rawText: string): ParsedCoordinatePoint[] {
  const plain = convertGeometryLatexToPlainText(rawText || "")
    .replace(/\\left\s*\(/g, "(")
    .replace(/\\right\s*\)/g, ")")
    .replace(/[−–—]/g, "-");
  const text = toWesternNumeralsSSOT(plain)
    .replace(/(^|[\s،,])و(?=[A-Za-z]\s*\()/g, "$1و ");
  if (!text) return [];
  const points: ParsedCoordinatePoint[] = [];
  const seen = new Set<string>();
  const re = /(?<![أ-يA-Za-z])([A-Za-zأ-ي]ـ?(?:[A-Za-z0-9]?['′])?)\s*\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  for (const m of text.matchAll(re)) {
    const rawName = m[1].trim();
    const idx = m.index ?? 0;
    const prefixBefore = text.slice(Math.max(0, idx - 18), idx);
    if (rawName === "ة") continue;
    if (rawName === "و" && !/(?:الأصل|نقطة)\s*$/.test(prefixBefore)) continue;
    const name = rawName === "ج" ? "جـ" : rawName === "ه" ? "هـ" : rawName;
    const x = Number.parseFloat(m[2]);
    const y = Number.parseFloat(m[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const key = `${name}:${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      points.push({ name, x, y });
    }
  }
  return points;
}

/** استخراج جميع أزواج الإحداثيات المسماة وغير المسماة للرسم على المستوى الإحداثي. */
export function extractCoordinatePointsIncludingUnnamed(rawText: string): ParsedCoordinatePoint[] {
  const plain = convertGeometryLatexToPlainText(rawText || "")
    .replace(/\\left\s*\(/g, "(")
    .replace(/\\right\s*\)/g, ")")
    .replace(/[−–—]/g, "-");
  const text = toWesternNumeralsSSOT(plain);
  if (!text) return [];
  const points: ParsedCoordinatePoint[] = [];
  const seenCoords = new Set<string>();
  for (const pt of extractCoordinatePointsFromText(text)) {
    points.push(pt);
    seenCoords.add(`${pt.x},${pt.y}`);
  }
  const proseNamedRe =
    /(?:النقطة\s+)?(?<![أ-يA-Za-z])([A-Za-zأ-ي]ـ?)\s+(?:هي|تكون|تساوي|إحداثياتها|احداثياتها|إحداثياها)\s*\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  for (const m of text.matchAll(proseNamedRe)) {
    const rawName = m[1].trim();
    if (/^[ةو]$/.test(rawName)) continue;
    const name = rawName === "ج" ? "جـ" : rawName === "ه" ? "هـ" : rawName;
    const x = Number.parseFloat(m[2]);
    const y = Number.parseFloat(m[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const coordKey = `${x},${y}`;
    if (!seenCoords.has(coordKey)) {
      seenCoords.add(coordKey);
      points.push({ name, x, y });
    }
  }
  for (const m of text.matchAll(/\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g)) {
    const x = Number.parseFloat(m[1]);
    const y = Number.parseFloat(m[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const coordKey = `${x},${y}`;
    if (!seenCoords.has(coordKey)) {
      seenCoords.add(coordKey);
      points.push({ name: "", x, y });
    }
  }
  return points;
}

export const MODULE_ID_COORDINATE_QUADRANT_AND_PROJECTION_LEAK_GUARD =
  "coordinate_quadrant_and_projection_leak_guard" as const;

export function stripMathDelimitersForCoordParsing(raw: string): string {
  const western = toWesternNumeralsSSOT(raw || "");
  return western
    .replace(/\\(?:overline|bar|overrightarrow|text|mathbf|mathrm)\{([^}]*)\}/g, "$1")
    .replace(/\\left\s*\(/g, "(")
    .replace(/\\right\s*\)/g, ")")
    .replace(/\\\(|\\\)|\\\[|\\\]/g, " ")
    .replace(/[$*{}]/g, " ")
    .replace(/[−–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

const NUMERIC_PAIR_RE = /\(\s*-?\d+(?:\.\d+)?\s*[,،]\s*-?\d+(?:\.\d+)?\s*\)/;

const NON_QUADRANT_CONSTRUCTION_TASK_RE =
  /(?:مساحة|محيط|منتصف|بعد|مسافة|طول\s*(?:ال)?(?:قاعدة|ضلع|ارتفاع|قطعة|مسقط)|ارسم|مث[ّل]\s*بياني|متوازي\s*أضلاع|مستطيل|مربع|معين|دائرة|قطر)/i;

/**
 * يمنع إرفاق رسم يوقع النقط على الأرباع/المحاور عندما يكون المطلوب في السؤال أصلاً تحديد الربع أو المحور،
 * ما لم يكن وسم رسم صريح أو «من الشكل المقابل اقرأ الإحداثيات».
 */
export function isQuadrantOrAxisIdentificationLeakPrompt(
  rawPrompt: string,
  hasExplicitDrawingTag = false
): boolean {
  if (hasExplicitDrawingTag) return false;
  const clean = stripMathDelimitersForCoordParsing(rawPrompt);
  if (!clean) return false;

  if (/(?:من|في)\s+الشكل\s+المقابل[\s\S]{0,30}(?:اقرأ|استنتج|ما\s*إحداثي|تقع\s*النقطة)/i.test(clean)) {
    return false;
  }

  if (!NUMERIC_PAIR_RE.test(clean)) return false;

  const trimmedNoAutoPrefix = clean
    .replace(/^\s*(?:\[?\s*في\s+الشكل\s+المقابل\s*\]?\s*[:\-–،]*\s*)/i, "")
    .trim();

  if (NON_QUADRANT_CONSTRUCTION_TASK_RE.test(trimmedNoAutoPrefix)) {
    return false;
  }

  return (
    /(?:حدد|اذكر|بي[ّن]|عي[ّن]|في\s*أي|ما\s*هو|اختر)[\s\S]{0,65}?(?:الربع|الأرباع|المحور\s*الذي|تنتمي\s*إلى\s*(?:أي\s*)?محور)/i.test(
      trimmedNoAutoPrefix
    ) ||
    /النقط(?:ة|تان|ه)?\s*[A-Za-zأ-ي]?\s*\(\s*-?\d+(?:\.\d+)?\s*[,،]\s*-?\d+(?:\.\d+)?\s*\)\s*(?:تقع\s*(?:في|على)|تنتمي)/i.test(
      trimmedNoAutoPrefix
    )
  );
}

/**
 * يمنع تسريب مسقط النقاط المنفردة على محور x أو y في أسئلة الطالب عندما لا يتضمن السؤال قطعة مستقيمة،
 * لأن رسم نقطة المسقط على المحور المُرقّم يكشف الإحداثي المطلوب مباشرة.
 */
export function isDiscretePointsProjectionLeakPrompt(
  rawPrompt: string,
  hasExplicitDrawingTag = false
): boolean {
  if (hasExplicitDrawingTag) return false;
  const clean = stripMathDelimitersForCoordParsing(rawPrompt);
  if (!clean || !/مسقط|إسقاط|اسقاط/i.test(clean)) return false;
  if (/(?:قطعة\s*مستقيمة|القطعة|طول\s*مسقط)/i.test(clean)) return false;
  if (/\b[A-Z]{2}\b/.test(clean)) return false;

  return (
    /مسقط\s*(?:كل\s*)?(?:نقطة|من\s*النقط|من\s*النقاط)/i.test(clean) ||
    /مسقط\s*النقطة\s*[A-Za-zأ-ي]?\s*\(\s*-?\d+(?:\.\d+)?\s*[,،]\s*-?\d+(?:\.\d+)?\s*\)/i.test(clean)
  );
}

/**
 * يخرج علامة المجهول الصادقة بدون خلط علامة الاستفهام العربية `؟` مع حروف لاتينية،
 * لمنع عكس اتجاه البي-داي (مثل `M(', ')`) داخل ملفات PDF.
 */
export function formatUnknownCoordinateQuestionLabel(
  pointName: string,
  notation: MathNotationLanguage
): string {
  const cleanName = (pointName || "").trim();
  const isArabic = /^[\u0621-\u064A]/.test(cleanName) || (!cleanName && notation === "arabic");
  if (isArabic) {
    const disp = cleanName ? localizeGeometricVertexLabelSSOT(cleanName, notation) : "م";
    return `${disp}(؟, ؟)`;
  }
  return `${cleanName || "M"}(؟, ؟)`;
}
