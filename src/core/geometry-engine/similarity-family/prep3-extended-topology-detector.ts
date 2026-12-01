/**
 * @file prep3-extended-topology-detector.ts
 * @description كاشف ذري للهيئات الهندسية الإضافية للصف الثالث الإعدادي (التمدد الهندسي،
 * تشابه المضلعات الرباعية والمستطيلات، وتقاطع قاطعي الدائرة) لتفكيك مصنف الهيئات دون تعقيد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 100 سطر).
 */

export const MODULE_ID_PREP3_EXTENDED_TOPOLOGY_DETECTOR =
  "prep3_extended_topology_detector" as const;

export type ExtendedPrep3Topology =
  | "triangle_dilation_homothety"
  | "similar_quadrilaterals_pair"
  | "circle_secants_similarity";

const DILATION_TRI_RE = /بتمدد\s*مركزه|[A-Z]'[A-Z]'[A-Z]'/i;

const SIMILAR_QUADS_PAIR_RE =
  /(?:المضلع|ال?مستطيل|ال?شكل\s*ال?رباعي|مضلع|مستطيل)\s*[A-Z]{4}\s*(?:~|∼|يشابه)\s*(?:(?:المضلع|ال?مستطيل|ال?شكل\s*ال?رباعي|مضلع|مستطيل)\s*)?[A-Z]{4}/i;

const TWO_RECTANGLES_DIMS_RE =
  /مستطيل\s*[A-Z]{4}\s*بعدا(?:ه|ها)?[^؛;\n]*مستطيل(?:\s*آخر)?\s*[A-Z]{4}\s*بعدا(?:ه|ها)?/i;

/**
 * يكشف الهيئات الثلاث الخاصة بـ 3ع (التمدد، تشابه رباعيين/مستطيلين، قاطعا دائرة من نقطة خارجية).
 */
export function detectExtendedPrep3SimilarityTopology(
  cleanText: string
): ExtendedPrep3Topology | null {
  if (!cleanText || !cleanText.trim()) return null;

  if (DILATION_TRI_RE.test(cleanText) && /(?:مثلث|صورة|تمدد)/i.test(cleanText)) {
    return "triangle_dilation_homothety";
  }

  if (SIMILAR_QUADS_PAIR_RE.test(cleanText) || TWO_RECTANGLES_DIMS_RE.test(cleanText)) {
    return "similar_quadrilaterals_pair";
  }

  const hasCircle = /دائرة/i.test(cleanText);
  const hasSecants =
    /وتران\s*متقاطعان/i.test(cleanText) ||
    (/على\s*استقامة\s*واحدة/i.test(cleanText) &&
      /(?:وتر|قاطع)/i.test(cleanText) &&
      /(?:في|عند)\s*(?:النقطة\s+)?[A-Z]/i.test(cleanText));
  if (hasCircle && hasSecants) {
    return "circle_secants_similarity";
  }

  return null;
}
