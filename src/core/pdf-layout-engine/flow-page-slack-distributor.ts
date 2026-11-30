/**
 * @file flow-page-slack-distributor.ts
 * @description يوزّع فراغ الصفحة بعد اختيار الكسر: (١) يساوي العمودين داخل كل مقطع أعمدة بتمديد بطاقات العمود الأقصر،
 * (٢) يوسّع المسافة بين الكائنات حتى حدّ الكثافة، (٣) يمدّد بطاقات الأسئلة بالتساوي بين المقاطع لتلامس الصفحة تذييلها.
 * التمديد محدود لكل بطاقة (px ونسبة) فلا تتضخم بطاقة صغيرة؛ وما لا يمكن امتصاصه يبقى أسفل الصفحة بدل أن يشوّه البطاقات.
 */

import { canTrimFlowItemOneLine } from "./flow-elastic-fit-resolver";
import { stackHeightPx } from "./flow-column-balance-solver";
import { pageContentHeightPx } from "./flow-page-segments-builder";
import {
  FLOW_MIN_FILL_RATIO_FOR_STRETCH,
  type FlowDensityProfile,
} from "./flow-page-geometry-constants";
import { isStretchableFlowItem, type FlowItem, type FlowPage, type FlowPageSegment } from "./flow-item-model";

export const MODULE_ID_FLOW_PAGE_SLACK_DISTRIBUTOR = "flow_page_slack_distributor" as const;

interface DistributeParams {
  readonly pageNumber: number;
  readonly segments: readonly FlowPageSegment[];
  readonly budgetPx: number;
  readonly heightOf: (item: FlowItem) => number;
  readonly density: FlowDensityProfile;
  readonly isLastPage: boolean;
  readonly isHeaderCompact?: boolean;
  readonly itemElasticTrimCapPx?: number;
}

export function itemStretchCapPx(item: FlowItem, heightOf: (i: FlowItem) => number, density: FlowDensityProfile): number {
  if (item.kind === "editorial_question_group" && item.slots.every((s) => !s.isSolved)) {
    return Math.min(260, heightOf(item) * 0.9);
  }
  return Math.min(density.maxStretchPerItemPx, heightOf(item) * density.maxStretchRatio);
}

/** يضيف `deltaPx` إلى عمود بتقاسمه بين بطاقاته القابلة للتمديد (ملء بالماء مع سقف لكل بطاقة). يعيد ما أُضيف فعلاً. */
function stretchColumn(
  items: readonly FlowItem[],
  deltaPx: number,
  heightOf: (item: FlowItem) => number,
  density: FlowDensityProfile,
  extra: Map<string, number>
): number {
  const open = items.filter(isStretchableFlowItem).map((item) => ({
    id: item.id,
    room: Math.max(0, itemStretchCapPx(item, heightOf, density) - (extra.get(item.id) ?? 0)),
  }));
  let remaining = deltaPx;
  let added = 0;
  let active = open.filter((o) => o.room > 0.5);
  while (remaining > 0.5 && active.length > 0) {
    const share = remaining / active.length;
    for (const slot of active) {
      const give = Math.min(share, slot.room);
      extra.set(slot.id, (extra.get(slot.id) ?? 0) + give);
      slot.room -= give;
      remaining -= give;
      added += give;
    }
    active = active.filter((o) => o.room > 0.5);
  }
  return added;
}

function columnRoomPx(items: readonly FlowItem[], heightOf: (i: FlowItem) => number, d: FlowDensityProfile, extra: Map<string, number>): number {
  return items.filter(isStretchableFlowItem).reduce(
    (sum, item) => sum + Math.max(0, itemStretchCapPx(item, heightOf, d) - (extra.get(item.id) ?? 0)),
    0
  );
}

export function distributePageSlack(p: DistributeParams): FlowPage {
  const { segments, budgetPx, heightOf: rawHeightOf, density, itemElasticTrimCapPx = 0 } = p;
  const trimmedLinesById: Record<string, number> = {};
  const gapMin = density.gapMinPx;
  const floorGapPx = Math.min(gapMin, 2);
  const effectiveItemHeight = (item: FlowItem) =>
    Math.max(0, rawHeightOf(item) - (trimmedLinesById[item.id] ?? 0) * itemElasticTrimCapPx);
  const rawContentAt = (gap: number) =>
    pageContentHeightPx(
      segments.map((s) =>
        s.kind === "full"
          ? { ...s, heightPx: Math.max(0, s.heightPx - (trimmedLinesById[s.item.id] ?? 0) * itemElasticTrimCapPx) }
          : s
      ),
      effectiveItemHeight,
      gap
    );

  if (itemElasticTrimCapPx > 0 && rawContentAt(floorGapPx) > budgetPx) {
    for (let idx = segments.length - 1; idx >= 0 && rawContentAt(floorGapPx) > budgetPx; idx--) {
      const seg = segments[idx];
      if (seg.kind === "full" && canTrimFlowItemOneLine(seg.item)) {
        trimmedLinesById[seg.item.id] = 1;
      }
    }
  }

  const trimmedSegments: readonly FlowPageSegment[] =
    Object.keys(trimmedLinesById).length > 0
      ? segments.map((s) =>
          s.kind === "full" && trimmedLinesById[s.item.id]
            ? { ...s, heightPx: Math.max(0, s.heightPx - trimmedLinesById[s.item.id] * itemElasticTrimCapPx) }
            : s
        )
      : segments;

  const extra = new Map<string, number>();

  // (١) مساواة العمودين في كل مقطع أعمدة.
  for (const segment of trimmedSegments) {
    if (segment.kind !== "columns") continue;
    const right = stackHeightPx(segment.rightItems.map(effectiveItemHeight), gapMin);
    const left = stackHeightPx(segment.leftItems.map(effectiveItemHeight), gapMin);
    const shorter = right < left ? segment.rightItems : segment.leftItems;
    stretchColumn(shorter, Math.abs(right - left), effectiveItemHeight, density, extra);
  }

  const heightWithExtra = (item: FlowItem) => effectiveItemHeight(item) + (extra.get(item.id) ?? 0);
  const contentAt = (gap: number) =>
    pageContentHeightPx(
      trimmedSegments.map((s) => (s.kind === "full" ? { ...s, heightPx: s.heightPx + (extra.get(s.item.id) ?? 0) } : s)),
      heightWithExtra,
      gap
    );
  const fitsAt = (gap: number) => contentAt(gap) <= budgetPx;

  // (٢) أكبر مسافة ≤ حدّ الكثافة تتسع في الميزانية (مع السماح بالهبوط حتى 2px إذا استوعب ذلك فيضاً يسيراً).
  let gapPx = floorGapPx;
  for (let g = density.gapMaxPx; g >= floorGapPx; g--) {
    if (fitsAt(g)) { gapPx = g; break; }
  }

  // (٣) تمديد البطاقات بالتساوي بين المقاطع لملء ما تبقى (إن كانت الصفحة ممتلئة بما يكفي).
  const usedAfterGap = contentAt(gapPx);
  const fillRatio = usedAfterGap / budgetPx;
  const minFill = p.isLastPage ? FLOW_MIN_FILL_RATIO_FOR_STRETCH + 0.13 : FLOW_MIN_FILL_RATIO_FOR_STRETCH;
  if (fillRatio >= minFill && usedAfterGap < budgetPx) {
    let slack = budgetPx - usedAfterGap;
    const stretchable = trimmedSegments.filter((s) =>
      s.kind === "full" ? isStretchableFlowItem(s.item) && !trimmedLinesById[s.item.id] : true
    );
    for (let round = 0; round < 4 && slack > 0.5 && stretchable.length > 0; round++) {
      const share = slack / stretchable.length;
      let used = 0;
      for (const segment of stretchable) {
        if (segment.kind === "full") {
          used += stretchColumn([segment.item], share, () => segment.heightPx, density, extra);
        } else {
          const room = Math.min(
            columnRoomPx(segment.rightItems, effectiveItemHeight, density, extra),
            columnRoomPx(segment.leftItems, effectiveItemHeight, density, extra)
          );
          const delta = Math.min(share, room);
          stretchColumn(segment.rightItems, delta, effectiveItemHeight, density, extra);
          stretchColumn(segment.leftItems, delta, effectiveItemHeight, density, extra);
          used += delta;
        }
      }
      slack -= used;
      if (used < 0.5) break;
    }

    // (٤) في الصفحات غير الأخيرة، إن بقي الامتلاء أقل من 91% بعد سقف البطاقات، نوسع المسافة البينية تدريجياً حتى 92% دون تجاوز الميزانية.
    if (!p.isLastPage && contentAt(gapPx) < budgetPx * 0.91 && trimmedSegments.length >= 2) {
      const maxSecondaryGap = trimmedSegments.length <= 3 ? 36 : Math.min(24, density.gapMaxPx + 12);
      for (let g = gapPx + 1; g <= maxSecondaryGap; g++) {
        if (fitsAt(g)) {
          gapPx = g;
          if (contentAt(gapPx) >= budgetPx * 0.92) break;
        } else {
          break;
        }
      }
    }
  }

  const targetHeightPxById: Record<string, number> = {};
  const baseHeight = (item: FlowItem, segment: FlowPageSegment) =>
    segment.kind === "full" ? segment.heightPx : effectiveItemHeight(item);
  for (const segment of trimmedSegments) {
    const members = segment.kind === "full" ? [segment.item] : [...segment.rightItems, ...segment.leftItems];
    for (const item of members) {
      const add = extra.get(item.id) ?? 0;
      if (add > 0.5) targetHeightPxById[item.id] = Math.floor(baseHeight(item, segment) + add);
    }
  }

  const finalHeight = pageContentHeightPx(
    trimmedSegments.map((s) => (s.kind === "full" ? { ...s, heightPx: s.heightPx + (extra.get(s.item.id) ?? 0) } : s)),
    heightWithExtra,
    gapPx
  );
  const hasTrims = Object.keys(trimmedLinesById).length > 0;
  return {
    pageNumber: p.pageNumber,
    isFirstPage: p.pageNumber === 1,
    isHeaderCompact: p.isHeaderCompact,
    segments,
    usedHeightPx: Math.round(finalHeight),
    budgetHeightPx: budgetPx,
    gapPx,
    targetHeightPxById,
    trimmedLinesById: hasTrims ? trimmedLinesById : undefined,
    overflowsBudget: finalHeight > budgetPx + 1,
  };
}
