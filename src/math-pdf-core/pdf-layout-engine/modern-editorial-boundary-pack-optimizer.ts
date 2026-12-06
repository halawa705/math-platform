/**
 * @file modern-editorial-boundary-pack-optimizer.ts
 * @description محسّن ترتيب المسائل داخل نطاق الفكرة الواحدة للقالب المدرسي الحديث (Within-Idea Packing Optimizer):
 * يجرّب 4 استراتيجيات ترتيب داخل مجموعات الأسئلة غير المحلولة لنفس الفكرة (الأصلي، تصاعدي حسب الطول، تنازلي، متناوب)
 * مع مزامنة فورية لأرقام الأسئلة في المذكرة وفي ملخص الإجابات النهائي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import { fallbackFlowItemHeightPx, type FlowItem, type FlowPage } from "./flow-item-model";
import { packFlowItemsIntoPages, type FlowPackOptions } from "./flow-page-packer";
import { scorePackedPagesOccupancy } from "./autofit-composite-quality-scorer";
import type { AutoFitRung } from "./autofit-ladders";

export const MODULE_ID_MODERN_EDITORIAL_BOUNDARY_PACK_OPTIMIZER =
  "modern_editorial_boundary_pack_optimizer" as const;

export type EditorialOrderStrategyId = "original" | "asc" | "desc" | "alternating" | "best_fit";

type UnsolvedEditorialGroupItem = Extract<FlowItem, { readonly kind: "editorial_question_group" }>;

function isReorderableEditorialGroup(item: FlowItem): item is UnsolvedEditorialGroupItem {
  return (
    item.kind === "editorial_question_group" &&
    !item.isContinuationTail &&
    item.slots.length > 0 &&
    item.slots.every(
      (s) =>
        !s.isSolved &&
        !s.question.id.includes("-drill-") &&
        !s.question.id.startsWith("rev-")
    )
  );
}

function orderRunItems(
  run: readonly UnsolvedEditorialGroupItem[],
  strategy: EditorialOrderStrategyId,
  heights: ReadonlyMap<string, number>
): readonly UnsolvedEditorialGroupItem[] {
  if (strategy === "original" || run.length <= 1) return run;
  const h = (item: UnsolvedEditorialGroupItem) => heights.get(item.id) ?? fallbackFlowItemHeightPx(item);
  const sortedAsc = [...run].sort((a, b) => h(a) - h(b));
  if (strategy === "asc") return sortedAsc;
  if (strategy === "desc") return [...sortedAsc].reverse();

  const result: UnsolvedEditorialGroupItem[] = [];
  let left = 0;
  let right = sortedAsc.length - 1;
  if (strategy === "best_fit") {
    let pickStep = 0;
    while (left <= right) {
      result.push(pickStep % 3 === 0 ? sortedAsc[right--] : sortedAsc[left++]);
      pickStep++;
    }
    return result;
  }
  let pickTall = true;
  while (left <= right) {
    result.push(pickTall ? sortedAsc[right--] : sortedAsc[left++]);
    pickTall = !pickTall;
  }
  return result;
}

export function buildReorderedEditorialItems(
  items: readonly FlowItem[],
  heights: ReadonlyMap<string, number>,
  strategy: EditorialOrderStrategyId
): { readonly items: readonly FlowItem[]; readonly hasAnyReorder: boolean } {
  if (strategy === "original" || items.length < 2) {
    return { items, hasAnyReorder: false };
  }

  const out: FlowItem[] = [];
  const remappedNumByQid = new Map<string, number>();
  let anyChanged = false;
  let idx = 0;

  while (idx < items.length) {
    if (!isReorderableEditorialGroup(items[idx])) {
      out.push(items[idx]);
      idx++;
      continue;
    }

    const start = idx;
    while (idx < items.length && isReorderableEditorialGroup(items[idx])) idx++;
    const run = items.slice(start, idx) as readonly UnsolvedEditorialGroupItem[];

    if (run.length <= 1) {
      out.push(...run);
      continue;
    }

    const reordered = orderRunItems(run, strategy, heights);
    const orderedChanged = reordered.some((g, i) => g.id !== run[i].id);
    if (!orderedChanged) {
      out.push(...run);
      continue;
    }

    anyChanged = true;
    const sequentialNumbers = run
      .flatMap((g) => g.slots.map((s) => s.displayNumber))
      .sort((a, b) => a - b);
    let cursor = 0;

    for (const grp of reordered) {
      const nextSlots = grp.slots.map((slot) => {
        const displayNumber = sequentialNumbers[cursor++] ?? slot.displayNumber;
        if (slot.question.id) remappedNumByQid.set(slot.question.id, displayNumber);
        return { ...slot, displayNumber };
      });
      out.push({ ...grp, slots: nextSlots });
    }
  }

  if (!anyChanged || remappedNumByQid.size === 0) {
    return { items: out, hasAnyReorder: anyChanged };
  }

  // مزامنة أرقام المسائل في قسم الإجابات النموذجية التابع مع الترتيب الجديد، وترتيبها تصاعدياً
  const synced = out.map((item) => {
    if (item.kind !== "editorial_question_group") return item;
    if (!item.slots.some((s) => s.isSolved && remappedNumByQid.has(s.question.id))) return item;
    const remappedSlots = item.slots
      .map((slot) => ({
        ...slot,
        displayNumber: remappedNumByQid.get(slot.question.id) ?? slot.displayNumber,
      }))
      .sort((a, b) => a.displayNumber - b.displayNumber);
    return {
      ...item,
      slots: remappedSlots,
    };
  });

  const sortedOutput: FlowItem[] = [];
  let sIdx = 0;
  while (sIdx < synced.length) {
    const cur = synced[sIdx];
    const isSolvedGroup =
      cur.kind === "editorial_question_group" &&
      !cur.isContinuationTail &&
      cur.slots.length > 0 &&
      cur.slots.every((s) => s.isSolved);
    if (!isSolvedGroup) {
      sortedOutput.push(cur);
      sIdx++;
      continue;
    }
    const runStart = sIdx;
    while (
      sIdx < synced.length &&
      synced[sIdx].kind === "editorial_question_group" &&
      !(synced[sIdx] as UnsolvedEditorialGroupItem).isContinuationTail &&
      (synced[sIdx] as UnsolvedEditorialGroupItem).slots.length > 0 &&
      (synced[sIdx] as UnsolvedEditorialGroupItem).slots.every((s) => s.isSolved)
    ) {
      sIdx++;
    }
    const solvedRun = synced.slice(runStart, sIdx) as UnsolvedEditorialGroupItem[];
    solvedRun.sort(
      (a, b) =>
        Math.min(...a.slots.map((s) => s.displayNumber)) -
        Math.min(...b.slots.map((s) => s.displayNumber))
    );
    sortedOutput.push(...solvedRun);
  }

  return { items: sortedOutput, hasAnyReorder: true };
}

const STRATEGIES_TO_TRY: readonly EditorialOrderStrategyId[] = [
  "original",
  "desc",
  "asc",
  "alternating",
  "best_fit",
];

const FALLBACK_SCORE_RUNG: AutoFitRung = {
  fontPt: 13,
  figureScale: 1,
  answerLines: 2,
  compactHeader: false,
  hideAccreditation: false,
};

export function packModernEditorialWithBestOrder(
  items: readonly FlowItem[],
  heights: ReadonlyMap<string, number>,
  options: FlowPackOptions,
  rung: AutoFitRung = FALLBACK_SCORE_RUNG
): {
  readonly pages: readonly FlowPage[];
  readonly orderStrategy: EditorialOrderStrategyId;
} {
  const originalPages = packFlowItemsIntoPages(items, heights, options);
  const originalMetrics = scorePackedPagesOccupancy(originalPages, rung, heights);

  // إذا كان الترتيب الأصلي بالفعل محققاً للهدف الكامل (>= 91% لكل الصفحات غير الأخيرة بدون فيض)، نحتفظ به دون إعادة ترتيب
  if (originalMetrics.overflowCount === 0 && originalMetrics.minNonLastFillRatio >= 0.91) {
    return { pages: originalPages, orderStrategy: "original" };
  }

  let bestPages = originalPages;
  let bestScore = originalMetrics.compositeScore;
  let bestStrategy: EditorialOrderStrategyId = "original";

  for (const strategy of STRATEGIES_TO_TRY) {
    if (strategy === "original") continue;
    const { items: reordered, hasAnyReorder } = buildReorderedEditorialItems(items, heights, strategy);
    if (!hasAnyReorder) continue;

    const candidatePages = packFlowItemsIntoPages(reordered, heights, options);
    const candidateMetrics = scorePackedPagesOccupancy(candidatePages, rung, heights);
    if (candidateMetrics.compositeScore > bestScore + 1.5) {
      bestScore = candidateMetrics.compositeScore;
      bestPages = candidatePages;
      bestStrategy = strategy;
    }
  }

  return { pages: bestPages, orderStrategy: bestStrategy };
}
