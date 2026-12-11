/**
 * @file autofit-composite-quality-scorer.ts
 * @description مقيّم جودة التوزيع المركب لبطولة القالب المدرسي الحديث (Multi-Strategy Tournament):
 * يحسب درجة مركبة لكل مرشح وفق أقل امتلاء للصفحات غير الأخيرة (الهدف >= 90%)، ومتوسط الامتلاء،
 * وتوازن الصفحة الأخيرة، وراحة القراءة (حجم الخط)، ويختار أفضل 3 مرشحين متميزين للتبديل الفوري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { FlowPage } from "./flow-item-model";
import type { AutoFitRung } from "./autofit-ladders";
import { auditFlowPages } from "./flow-layout-quality-audit";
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
  rung: AutoFitRung,
  heights?: ReadonlyMap<string, number>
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

  const useRawAudit = Boolean(heights && heights.size > 0);
  const ratios = useRawAudit
    ? auditFlowPages(pages, heights!).map((r) => r.rawFillRatio)
    : pages.map((p) => (p.budgetHeightPx > 0 ? p.usedHeightPx / p.budgetHeightPx : 0));
  const nonLastRatios = pages.length > 1 ? ratios.slice(0, -1) : ratios;
  const minNonLastFillRatio = Math.min(...nonLastRatios);
  const avgFillRatio = ratios.reduce((s, r) => s + r, 0) / ratios.length;
  const lastPageFillRatio = ratios[ratios.length - 1];
  const overflowCount = pages.filter((p) => p.overflowsBudget).length;

  // عقوبة قاسية على الفيض وعلى كل صفحة غير أخيرة دون 90% من المحتوى الحقيقي
  const subNinetyCount = nonLastRatios.filter((r) => Math.round(r * 100) < 90).length;
  const subNinetyDeficitSum = nonLastRatios.reduce((s, r) => s + Math.max(0, 0.9 - r), 0);
  const subEightyFivePenalty = minNonLastFillRatio < 0.85 ? (0.85 - minNonLastFillRatio) * 340 : 0;
  const orphanLastPenalty =
    pages.length > 1 && lastPageFillRatio < 0.25
      ? 140 + (0.25 - lastPageFillRatio) * 420
      : pages.length > 1 && lastPageFillRatio < 0.35
        ? (0.35 - lastPageFillRatio) * 120
        : 0;
  const fontComfortBonus = (rung.fontPt - 12) * 14;
  const pageCountPenalty = pages.length * 14;

  const compositeScore =
    avgFillRatio * 140 +
    minNonLastFillRatio * 180 +
    fontComfortBonus -
    subNinetyCount * 45 -
    subNinetyDeficitSum * 500 -
    subEightyFivePenalty -
    orphanLastPenalty -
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

function layoutKey(entry: EvaluatedTournamentEntry): string {
  return `${entry.metrics.pagesCount}|${entry.rung.fontPt}|${entry.rung.answerLines}|${entry.orderStrategy}`;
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
  const minOverflow = Math.min(...entries.map((e) => e.metrics.overflowCount));
  const cleanPool = entries.filter((e) => e.metrics.overflowCount === minOverflow);
  const extendedPool = entries.filter((e) => e.metrics.overflowCount <= minOverflow + 1);

  const byScore = [...cleanPool].sort((a, b) => b.metrics.compositeScore - a.metrics.compositeScore);
  const bestOverall = byScore[0];
  const picks: EditorialTournamentCandidate[] = [
    buildCandidate(bestOverall, "الأفضل امتلاءً وتوازناً", "🏆", "best"),
  ];
  const seenKeys = new Set<string>([layoutKey(bestOverall)]);
  const seenRungs = new Set<number>([bestOverall.rungIndex]);

  const markUsed = (entry: EvaluatedTournamentEntry) => {
    seenKeys.add(layoutKey(entry));
    seenRungs.add(entry.rungIndex);
  };

  // المرشح الثاني: أقصى توفير للورق (أقل عدد صفحات ثم أعلى متوسط امتلاء، وبخط أصغر عند التساوي)
  const sortFewest = (list: readonly EvaluatedTournamentEntry[]) =>
    [...list].sort((a, b) => {
      if (a.metrics.pagesCount !== b.metrics.pagesCount) return a.metrics.pagesCount - b.metrics.pagesCount;
      if (Math.abs(b.metrics.avgFillRatio - a.metrics.avgFillRatio) > 0.005) {
        return b.metrics.avgFillRatio - a.metrics.avgFillRatio;
      }
      return a.rung.fontPt - b.rung.fontPt;
    });
  const fewestClean = sortFewest(cleanPool);
  const fewestExt = sortFewest(extendedPool);
  const compactPick =
    fewestClean.find((e) => !seenKeys.has(layoutKey(e))) ??
    fewestClean.find((e) => !seenRungs.has(e.rungIndex)) ??
    fewestExt.find((e) => !seenRungs.has(e.rungIndex));
  if (compactPick) {
    picks.push(buildCandidate(compactPick, "أقصى توفير للورق", "📦", "compact"));
    markUsed(compactPick);
  }

  // المرشح الثالث: خط أكبر وأريح للقراءة أولاً، وإلا تنسيق متوازن بديل حتى يظهر دائماً خيار ثالث
  const sortComfort = (list: readonly EvaluatedTournamentEntry[]) =>
    [...list].sort((a, b) => {
      const aGoodFill = a.metrics.minNonLastFillRatio >= 0.84 ? 1 : 0;
      const bGoodFill = b.metrics.minNonLastFillRatio >= 0.84 ? 1 : 0;
      if (aGoodFill !== bGoodFill) return bGoodFill - aGoodFill;
      if (a.rung.fontPt !== b.rung.fontPt) return b.rung.fontPt - a.rung.fontPt;
      return b.metrics.compositeScore - a.metrics.compositeScore;
    });

  const comfortLarger =
    sortComfort(cleanPool.filter((e) => !seenRungs.has(e.rungIndex) && e.rung.fontPt > bestOverall.rung.fontPt))[0] ??
    sortComfort(extendedPool.filter((e) => !seenRungs.has(e.rungIndex) && e.rung.fontPt > bestOverall.rung.fontPt))[0];

  if (comfortLarger) {
    picks.push(buildCandidate(comfortLarger, "خط أكبر وأريح", "🔍", "comfort"));
    return picks;
  }

  const sortAlt = (list: readonly EvaluatedTournamentEntry[]) =>
    [...list].sort((a, b) => {
      if (a.rung.fontPt !== b.rung.fontPt) return b.rung.fontPt - a.rung.fontPt;
      return b.metrics.compositeScore - a.metrics.compositeScore;
    });

  const altPick =
    sortAlt(cleanPool).find((e) => !seenKeys.has(layoutKey(e))) ??
    sortAlt(cleanPool).find((e) => !seenRungs.has(e.rungIndex)) ??
    sortAlt(extendedPool).find((e) => !seenRungs.has(e.rungIndex)) ??
    sortAlt(entries).find((e) => !seenRungs.has(e.rungIndex));

  if (altPick) {
    const isComfortFont = altPick.rung.fontPt >= 13;
    picks.push(
      buildCandidate(
        altPick,
        isComfortFont ? "قراءة مريحة متوازنة" : "تنسيق متوازن بديل",
        isComfortFont ? "📖" : "⚖️",
        "alt"
      )
    );
  }

  return picks;
}
