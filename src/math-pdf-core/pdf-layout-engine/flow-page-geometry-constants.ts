/**
 * @file flow-page-geometry-constants.ts
 * @description ثوابت هندسة صفحة A4 (794×1123px) لمحرك التدفق: عرض المحتوى الداخلي، العمودان، وملفات الكثافة.
 * ميزانية ارتفاع الصفحة لم تعد رقماً ثابتاً؛ تُشتق حياً من قياس الترويسة والتذييل (flow-page-budget-resolver.ts).
 */

import type {
  PageDensityBudgetMode,
  PageOrientationMode,
} from "../ssot/pdf-print-settings-ssot";

export const MODULE_ID_FLOW_PAGE_GEOMETRY_CONSTANTS =
  "flow_page_geometry_constants" as const;

const FLOW_PAGE_WIDTH_PX = 794;
const FLOW_PAGE_HEIGHT_PX = 1123;
const FLOW_PAGE_PADDING_X_PX = 18;
const FLOW_PAGE_PADDING_Y_PX = 14;

export interface FlowPageDimensionsPx {
  readonly orientation: PageOrientationMode;
  readonly pageWidthPx: number;
  readonly pageHeightPx: number;
  readonly innerWidthPx: number;
  readonly innerHeightPx: number;
  readonly columnGapPx: number;
  readonly columnWidthPx: number;
}

/** يرجع أبعاد صفحة A4 الفعلية بالبكسل (794×1123 طولي، أو 1123×794 عرضي) مع عرض العمودين. */
export function resolveFlowPageDimensions(
  orientation: PageOrientationMode = "portrait"
): FlowPageDimensionsPx {
  const isLandscape = orientation === "landscape";
  const pageWidthPx = isLandscape ? FLOW_PAGE_HEIGHT_PX : FLOW_PAGE_WIDTH_PX;
  const pageHeightPx = isLandscape ? FLOW_PAGE_WIDTH_PX : FLOW_PAGE_HEIGHT_PX;
  const innerWidthPx = pageWidthPx - FLOW_PAGE_PADDING_X_PX * 2;
  const innerHeightPx = pageHeightPx - FLOW_PAGE_PADDING_Y_PX * 2;
  const columnGapPx = 8;
  const columnWidthPx = (innerWidthPx - columnGapPx) / 2;
  return {
    orientation,
    pageWidthPx,
    pageHeightPx,
    innerWidthPx,
    innerHeightPx,
    columnGapPx,
    columnWidthPx,
  };
}

/** عرض المحتوى الداخلي = عرض الورقة − الهامشين الأفقيين (يطابق px-[18px] في الصفحة وفي الطباعة). */
export const FLOW_PAGE_INNER_WIDTH_PX = FLOW_PAGE_WIDTH_PX - FLOW_PAGE_PADDING_X_PX * 2;
export const FLOW_COLUMN_GAP_PX = 8;
export const FLOW_COLUMN_WIDTH_PX = (FLOW_PAGE_INNER_WIDTH_PX - FLOW_COLUMN_GAP_PX) / 2;

/** الارتفاع الداخلي المتاح بين هامشي الصفحة الرأسيين قبل خصم الترويسة والتذييل. */
export const FLOW_PAGE_INNER_HEIGHT_PX = FLOW_PAGE_HEIGHT_PX - FLOW_PAGE_PADDING_Y_PX * 2;

/** هامش أمان لتقريب البكسلات الجزئية وفروق الطباعة لمنع قص التذييل السفلي (لا يُترك أقل منه تحت المحتوى). */
export const FLOW_PAGE_SAFETY_PX = 14;

/** ميزانيات احتياطية تُستعمل فقط قبل اكتمال أول قياس حي للترويسة والتذييل. */
export const FLOW_FALLBACK_FIRST_PAGE_BUDGET_PX = 930;
export const FLOW_FALLBACK_NEXT_PAGE_BUDGET_PX = 1035;

/** صفحة لا تُمدَّد بطاقاتها إن قلّ امتلاؤها عن هذه النسبة (تجنباً لبطاقات متضخمة). */
export const FLOW_MIN_FILL_RATIO_FOR_STRETCH = 0.52;

export interface FlowDensityProfile {
  /** أقل مسافة بين كائنين: تحدد أقصى ضغط ممكن (أقل عدد أوراق). */
  readonly gapMinPx: number;
  /** أقصى مسافة تُوزَّع قبل اللجوء لتمديد البطاقات. */
  readonly gapMaxPx: number;
  /** أقصى زيادة تُضاف لارتفاع بطاقة واحدة عند ملء الفراغ. */
  readonly maxStretchPerItemPx: number;
  /** سقف الزيادة كنسبة من ارتفاع البطاقة الأصلي. */
  readonly maxStretchRatio: number;
}

export const FLOW_DENSITY_PROFILES: Record<PageDensityBudgetMode, FlowDensityProfile> = {
  ultra_compact: { gapMinPx: 2, gapMaxPx: 10, maxStretchPerItemPx: 165, maxStretchRatio: 0.62 },
  standard_balanced: { gapMinPx: 3, gapMaxPx: 12, maxStretchPerItemPx: 175, maxStretchRatio: 0.64 },
  booklet_relaxed: { gapMinPx: 5, gapMaxPx: 15, maxStretchPerItemPx: 195, maxStretchRatio: 0.68 },
};
