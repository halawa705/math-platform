/**
 * @file meter-tape-prose-quick-upgrader.ts
 * @description كاشف وترقية سريعة لأسئلة شريط قياس المتر النصية (الصف الثالث الابتدائي) إلى رسم متجهي تفاعلي بنقرة واحدة:
 * يستخرج القراءة من النص العربي (قبل المتر، عند المتر، أو بعد المتر بالأرقام أو الألفاظ الترتيبية) ويولّد بطاقة `meter_tape_measure`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 120 سطراً).
 */

import type { PrintableMathQuestionItem } from "../../pdf-layout-engine/a4-vector-html-sheet-renderer";
import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";
import { resolveStructuredFigureFromInput } from "../../structured-figures/structured-figure-registry-orchestrator";

export const MODULE_ID_METER_TAPE_PROSE_QUICK_UPGRADER =
  "meter_tape_prose_quick_upgrader" as const;

export interface MeterTapeProseDetection {
  readonly meters: number;
  readonly cm: number;
  readonly previewLabelAr: string;
}

const ORDINAL_ARABIC_TO_NUM: Readonly<Record<string, number>> = {
  "الاولى": 1, "الأولى": 1, "الاول": 1, "الأول": 1,
  "الثانية": 2, "الثانيه": 2, "الثاني": 2,
  "الثالثة": 3, "الثالثه": 3, "الثالث": 3,
  "الرابعة": 4, "الرابعه": 4, "الرابع": 4,
  "الخامسة": 5, "الخامسه": 5, "الخامس": 5,
  "السادسة": 6, "السادسه": 6, "السادس": 6,
  "السابعة": 7, "السابعه": 7, "السابع": 7,
  "الثامنة": 8, "الثامنه": 8, "الثامن": 8,
  "التاسعة": 9, "التاسعه": 9, "التاسع": 9,
  "العاشرة": 10, "العاشرةِ": 10, "العاشر": 10,
};

function makeDetection(meters: number, cm: number): MeterTapeProseDetection {
  const safeMeters = Math.max(0, Math.round(meters));
  const safeCm = Math.max(0, Math.min(99, Math.round(cm)));
  const previewLabelAr =
    safeCm === 0 ? `${safeMeters} م` : `${safeMeters} م و ${safeCm} سم`;
  return { meters: safeMeters, cm: safeCm, previewLabelAr };
}

export function detectMeterTapeReadingFromQuestionText(
  promptAr: string
): MeterTapeProseDetection | null {
  if (!promptAr) return null;
  const plain = toWesternNumeralsSSOT(promptAr)
    .replace(/\\\(|\\\)|\\text\{|\}|\$|\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!/(?:شريط\s+(?:ال)?قياس|مقياس\s+(?:ال)?متر|شريط\s+المتر)/.test(plain)) {
    return null;
  }

  // ١) علامة على يسار/قبل متر محدد: مثل «العلامة رقم 85 على يسار العدد 9 م»
  const leftMarkMatch = plain.match(
    /(?:العلامة|علامة|رقم)\s*(?:رقم\s*)?(\d{1,2})\s*(?:على\s*يسار|يسار|قبل)\s*(?:العدد\s*)?(\d+)\s*م(?=$|[\s،,.؛؟])/
  );
  if (leftMarkMatch) {
    const cm = Number(leftMarkMatch[1]);
    const anchorM = Number(leftMarkMatch[2]);
    if (anchorM >= 1 && cm > 0 && cm < 100) {
      return makeDetection(anchorM - 1, cm);
    }
  }

  // ٢) علامة رقمية أو ترتيبية بعد/يمين متر محدد: مثل «العلامة السابعة بعد 4 م»
  const rightMarkMatch = plain.match(
    /(?:العلامة|علامة)\s*(?:رقم\s*)?([أ-ي]+|\d{1,2})\s*(?:بعد|على\s*يمين|يمين)\s*(?:العدد\s*)?(\d+)\s*م(?=$|[\s،,.؛؟])/
  );
  if (rightMarkMatch) {
    const rawMark = rightMarkMatch[1];
    const cm = /^\d+$/.test(rawMark) ? Number(rawMark) : (ORDINAL_ARABIC_TO_NUM[rawMark] ?? null);
    const m = Number(rightMarkMatch[2]);
    if (cm !== null && cm > 0 && cm < 100 && m >= 0) {
      return makeDetection(m, cm);
    }
  }

  // ٣) قراءة صريحة بعد «قبل N م» بدون سنتيمتر: مثل «قياس قبل 6 م على شريط القياس»
  const beforeMeterMatch = plain.match(/قبل\s*(?:العدد\s*)?(\d+)\s*م(?=$|[\s،,.؛؟])/);
  if (beforeMeterMatch) {
    const anchorM = Number(beforeMeterMatch[1]);
    if (anchorM >= 1) return makeDetection(anchorM - 1, 95);
  }

  // ٤) قراءة صريحة «M م و C سم»
  const explicitMatch = plain.match(/(\d+)\s*م\s*و\s*(\d{1,2})\s*سم(?=$|[\s،,.؛؟])/);
  if (explicitMatch) {
    return makeDetection(Number(explicitMatch[1]), Number(explicitMatch[2]));
  }

  // ٥) أي ذكر لمتر وحيد على الشريط
  const singleMeterMatch = plain.match(/(\d+)\s*م(?=$|[\s،,.؛؟])/);
  if (singleMeterMatch) {
    return makeDetection(Number(singleMeterMatch[1]), 0);
  }

  return makeDetection(4, 25);
}

export function formatMeterTapeDetectionArabic(
  det: MeterTapeProseDetection,
  numeralMode: NumeralDisplayMode
): string {
  return formatNumeralsByModeSSOT(det.previewLabelAr, numeralMode);
}

export function buildUpgradedMeterTapeQuestionPatch(
  question: PrintableMathQuestionItem,
  numeralMode: NumeralDisplayMode
): PrintableMathQuestionItem {
  const det = detectMeterTapeReadingFromQuestionText(question.promptAr) ?? makeDetection(4, 25);
  const tag = `[شكل: {"template":"meter_tape_measure","meters":${det.meters},"cm":${det.cm},"showAnswerLabel":false}]`;
  const res = resolveStructuredFigureFromInput({
    rawText: tag,
    figureId: `meter_tape_${question.id}`,
    notationLanguage: numeralMode === "eastern" ? "arabic" : "english",
    numeralMode,
  });

  return {
    ...question,
    geometryFigure: res.figure,
    rawSvgMarkup: res.rawSvgMarkup || res.figure?.rawSvgMarkup,
    rawDrawingTagArabic: tag,
  };
}
