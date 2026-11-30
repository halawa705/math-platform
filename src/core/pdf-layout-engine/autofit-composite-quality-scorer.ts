/**
 * @file autofit-composite-quality-scorer.ts
 * @description مقيّم جودة التوزيع المركب لبطولة القالب المدرسي الحديث (Multi-Strategy Tournament):
 * يحسب درجة مركبة لكل مرشح وفق أقل امتلاء للصفحات غير الأخيرة (الهدف >= 90%)، ومتوسط الامتلاء،
 * وتوازن الصفحة الأخيرة، وراحة القراءة (حجم الخط)، ويختار أفضل 3 مرشحين متميزين للتبديل الفوري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { FlowPage } from "./flow-item-model";
import type { AutoFitRung } from "./autofit-ladders";
import type { EditorialOrderStrategyId } from "./modern-editorial-boundary-pack-optimizer";

export const MODULE_ID_AUTOFIT_COMPOSITE_QUALITY_SCORER =
  "autofit_composite_quality_scorer" as const;

export interface PageOccupancyMetrics {
  readonly compositeScore: number;
  readonly minNonLastFillRatio: number;
  readonly avgFillRatio: number;
  readonly lastPageFillRatio: number;
  readonly overflowCount: number;
  readonly pagesCount: number;
}

export interface EvaluatedTournamentEntry {
  readonly rungIndex: number;
  readonly rung: AutoFitRung;
  readonly orderStrategy: EditorialOrderStrategyId;
  readonly pages: readonly FlowPage[];
  readonly heights: ReadonlyMap<string, number>;
  readonly metrics: PageOccupancyMetrics;
}

export interface EditorialTournamentCandidate {
  readonly id: string;
  readonly rungIndex: number;
  readonly rung: AutoFitRung;
  readonly orderStrategy: EditorialOrderStrategyId;
  readonly pages: readonly FlowPage[];
  readonly heights: ReadonlyMap<string, number>;
  readonly metrics: PageOccupancyMetrics;
  readonly labelAr: string;
  readonly badgeIcon: string;
}

export function scorePackedPagesOccupancy(
  pages: readonly FlowPage[],
  rung: AutoFitRung
): PageOccupancyMetrics {
  if (pages.length === 0) {
    return {
      compositeScore: -99999,
      minNonLastFillRatio: 0,
      avgFillRatio: 0,
      lastPageFillRatio: 0,
      overflowCount: 0,
      pagesCount: 0,
    };
  }

  const ratios = pages.map((p) => (p.budgetHeightPx > 0 ? p.usedHeightPx / p.budgetHeightPx : 0));
  const nonLastRatios = pages.length > 1 ? ratios.slice(0, -1) : ratios;
  const minNonLastFillRatio = Math.min(...nonLastRatios);
  const avgFillRatio = ratios.reduce((s, r) => s + r, 0) / ratios.length;
  const lastPageFillRatio = ratios[ratios.length - 1];
  const overflowCount = pages.filter((p) => p.overflowsBudget).length;

  // عقوبة قاسية جداً على الفيض أو وجود صفحات غير أخيرة فارغة نسبياً (< 90%)
  const subNinetyDeficitSum = nonLastRatios.reduce((s, r) => s + Math.max(0, 0.9 - r), 0);
  const subEightyFivePenalty = minNonLastFillRatio < 0.85 ? (0.85 - minNonLastFillRatio) * 320 : 0;
  const weakLastPenalty =
    pages.length > 1 && lastPageFillRatio < 0.28 ? (0.28 - lastPageFillRatio) * 110 : 0;
  const fontComfortBonus = (rung.fontPt - 12) * 18;
  const pageCountPenalty = pages.length * 3.5;

  const compositeScore =
    avgFillRatio * 140 +
    minNonLastFillRatio * 180 +
    fontComfortBonus -
    subNinetyDeficitSum * 460 -
    subEightyFivePenalty -
    weakLastPenalty -
    pageCountPenalty -
    overflowCount * 5000;

  return {
    compositeScore,
    minNonLastFillRatio,
    avgFillRatio,
    lastPageFillRatio,
    overflowCount,
    pagesCount: pages.length,
  };
}

function candidateFingerprint(entry: EvaluatedTournamentEntry): string {
  return `${entry.metrics.pagesCount}|${entry.rung.fontPt}|${entry.orderStrategy}|${Math.round(entry.metrics.avgFillRatio * 100)}`;
}

function buildCandidate(
  entry: EvaluatedTournamentEntry,
  labelAr: string,
  badgeIcon: string,
  slotKey: string
): EditorialTournamentCandidate {
  return {
    id: `${slotKey}-${entry.rungIndex}-${entry.orderStrategy}`,
    rungIndex: entry.rungIndex,
    rung: entry.rung,
    orderStrategy: entry.orderStrategy,
    pages: entry.pages,
    heights: entry.heights,
    metrics: entry.metrics,
    labelAr,
    badgeIcon,
  };
}

export function selectTopEditorialTournamentCandidates(
  entries: readonly EvaluatedTournamentEntry[]
): readonly EditorialTournamentCandidate[] {
  if (entries.length === 0) return [];
  const valid = entries.filter((e) => e.metrics.overflowCount === 0);
  const pool = valid.length > 0 ? valid : entries;

  const byScore = [...pool].sort((a, b) => b.metrics.compositeScore - a.metrics.compositeScore);
  const bestOverall = byScore[0];
  const picks: EditorialTournamentCandidate[] = [
    buildCandidate(bestOverall, "الأفضل امتلاءً وتوازناً", "🏆", "best"),
  ];
  const seenFingerprints = new Set<string>([candidateFingerprint(bestOverall)]);
  const seenRungs = new Set<number>([bestOverall.rungIndex]);

  // المرشح الثاني: أقصى توفير للورق (أقل عدد صفحات ثم أعلى متوسط امتلاء)
  const byFewestPages = [...pool].sort((a, b) => {
    if (a.metrics.pagesCount !== b.metrics.pagesCount) return a.metrics.pagesCount - b.metrics.pagesCount;
    return b.metrics.avgFillRatio - a.metrics.avgFillRatio;
  });
  const compactPick =
    byFewestPages.find((e) => !seenRungs.has(e.rungIndex) && !seenFingerprints.has(candidateFingerprint(e))) ??
    byFewestPages.find((e) => !seenFingerprints.has(candidateFingerprint(e)));
  if (compactPick) {
    picks.push(buildCandidate(compactPick, "أقصى توفير للورق", "📦", "compact"));
    seenFingerprints.add(candidateFingerprint(compactPick));
    seenRungs.add(compactPick.rungIndex);
  }

  // المرشح الثالث: خط أكبر وأريح للقراءة (أكبر fontPt مع امتلاء مقبول)
  const byLargerFont = [...pool].sort((a, b) => {
    const aGoodFill = a.metrics.minNonLastFillRatio >= 0.84 ? 1 : 0;
    const bGoodFill = b.metrics.minNonLastFillRatio >= 0.84 ? 1 : 0;
    if (aGoodFill !== bGoodFill) return bGoodFill - aGoodFill;
    if (a.rung.fontPt !== b.rung.fontPt) return b.rung.fontPt - a.rung.fontPt;
    return b.metrics.compositeScore - a.metrics.compositeScore;
  });
  const comfortPick =
    byLargerFont.find((e) => !seenRungs.has(e.rungIndex) && !seenFingerprints.has(candidateFingerprint(e))) ??
    byLargerFont.find((e) => !seenFingerprints.has(candidateFingerprint(e)));
  if (comfortPick) {
    picks.push(buildCandidate(comfortPick, "خط أكبر وأريح", "🔍", "comfort"));
  }

  return picks;
}
