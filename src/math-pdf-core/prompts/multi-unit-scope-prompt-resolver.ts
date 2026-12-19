/**
 * @file multi-unit-scope-prompt-resolver.ts
 * @description محلّل ذري لنطاق المنهج متعدد الوحدات والفروع وحساب حصص الأسئلة المتناسبة لكل وحدة
 * لمنع انحياز NotebookLM لوحدة أو فرع واحد عند اختيار أكثر من وحدة أو كامل المنهج.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { CurriculumUnitNode } from "../ssot/curriculum-hierarchy-ssot";

export const MODULE_ID_MULTI_UNIT_SCOPE_PROMPT_RESOLVER =
  "multi_unit_scope_prompt_resolver" as const;

export interface MultiUnitPromptContextParams {
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly fallbackBranchId: MathBranchId;
  readonly targetedScopeArabic?: string;
  readonly totalQuestionsCount: number;
}

export interface MultiUnitPromptContextResult {
  readonly isMultiUnit: boolean;
  readonly isMultiBranch: boolean;
  readonly effectiveBranchHeaderAr: string;
  readonly explicitScopeArabic: string;
  readonly mandatoryQuotaLineAr: string;
  readonly coveredBranchIds: readonly MathBranchId[];
}

function resolveActiveUnits(
  units: readonly CurriculumUnitNode[],
  selectedUnitIds: readonly string[],
  selectedLessonIds: readonly string[],
  targetedScopeArabic?: string
): readonly CurriculumUnitNode[] {
  if (units.length === 0) return [];
  const hasExplicitSelection = selectedUnitIds.length > 0 || selectedLessonIds.length > 0;
  if (hasExplicitSelection) {
    const matched = units.filter(
      (u) =>
        selectedUnitIds.includes(u.id) ||
        u.lessons.some((l) => selectedLessonIds.includes(l.id))
    );
    if (matched.length > 0) return matched;
  }
  const scopeRaw = (targetedScopeArabic || "").trim();
  if (/(?:كامل\s+(?:وحدات|المنهج)|جميع\s+وحدات|وحدات\s+ودروس)/.test(scopeRaw)) {
    return units;
  }
  return [];
}

function formatArabicCountUnit(n: number): string {
  if (n === 1) return "سؤال واحد";
  if (n === 2) return "سؤالان";
  if (n >= 3 && n <= 10) return `${n} أسئلة`;
  return `${n} سؤالاً`;
}

export function computeProportionalUnitQuotas(
  activeUnits: readonly CurriculumUnitNode[],
  selectedLessonIds: readonly string[],
  totalQuestionsCount: number
): ReadonlyArray<{ readonly unit: CurriculumUnitNode; readonly count: number }> {
  if (activeUnits.length === 0 || totalQuestionsCount <= 0) return [];
  if (activeUnits.length === 1) {
    return [{ unit: activeUnits[0], count: totalQuestionsCount }];
  }

  const weights = activeUnits.map((u) => {
    const chosenLessons = selectedLessonIds.length > 0
      ? u.lessons.filter((l) => selectedLessonIds.includes(l.id)).length
      : u.lessons.length;
    return Math.max(1, chosenLessons || u.lessons.length || 1);
  });
  const totalWeight = weights.reduce((s, w) => s + w, 0);

  const exact = weights.map((w) => (w / totalWeight) * totalQuestionsCount);
  const quotas = exact.map((e) => Math.floor(e));
  let remainder = totalQuestionsCount - quotas.reduce((s, q) => s + q, 0);

  // Distribute remaining seats by largest fractional remainder (Hamilton method)
  const order = exact
    .map((e, idx) => ({ idx, frac: e - Math.floor(e) }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);
  for (let i = 0; i < order.length && remainder > 0; i++) {
    quotas[order[i].idx] += 1;
    remainder -= 1;
  }

  // Ensure every selected unit gets at least 1 question when totalQuestionsCount >= activeUnits.length
  if (totalQuestionsCount >= activeUnits.length) {
    for (let i = 0; i < quotas.length; i++) {
      if (quotas[i] > 0) continue;
      let donorIdx = -1;
      for (let j = 0; j < quotas.length; j++) {
        if (quotas[j] >= 2 && (donorIdx === -1 || quotas[j] > quotas[donorIdx])) {
          donorIdx = j;
        }
      }
      if (donorIdx !== -1) {
        quotas[donorIdx] -= 1;
        quotas[i] += 1;
      }
    }
  }

  return activeUnits.map((unit, idx) => ({ unit, count: quotas[idx] }));
}

function formatExplicitUnitsScope(
  activeUnits: readonly CurriculumUnitNode[],
  selectedLessonIds: readonly string[]
): string {
  return activeUnits
    .map((unit) => {
      const hasLessonFilter = selectedLessonIds.length > 0;
      const chosenLessons = hasLessonFilter
        ? unit.lessons.filter((l) => selectedLessonIds.includes(l.id))
        : unit.lessons;
      const excludedLessons = hasLessonFilter
        ? unit.lessons.filter((l) => !selectedLessonIds.includes(l.id))
        : [];
      const base = `الوحدة ${unit.orderIndex} (${unit.titleArabic})`;
      if (unit.lessons.length === 0 || chosenLessons.length === 0 || excludedLessons.length === 0) {
        return base;
      }
      if (excludedLessons.length <= chosenLessons.length) {
        return `${base} [باستثناء: ${excludedLessons.map((l) => l.titleArabic).join("، ")}]`;
      }
      return `${base} [دروس: ${chosenLessons.map((l) => l.titleArabic).join("، ")}]`;
    })
    .join(" + ");
}

export function resolveMultiUnitPromptContext(
  params: MultiUnitPromptContextParams
): MultiUnitPromptContextResult {
  const units = params.units ?? [];
  const selectedUnitIds = params.selectedUnitIds ?? [];
  const selectedLessonIds = params.selectedLessonIds ?? [];
  const activeUnits = resolveActiveUnits(
    units,
    selectedUnitIds,
    selectedLessonIds,
    params.targetedScopeArabic
  );

  const distinctBranchIds: MathBranchId[] = [];
  for (const unit of activeUnits) {
    if (!distinctBranchIds.includes(unit.branchId)) {
      distinctBranchIds.push(unit.branchId);
    }
  }

  const isMultiUnit = activeUnits.length >= 2;
  const isMultiBranch = distinctBranchIds.length >= 2;
  const coveredBranchIds: readonly MathBranchId[] =
    distinctBranchIds.length > 0 ? distinctBranchIds : [params.fallbackBranchId];

  const effectiveBranchHeaderAr = isMultiBranch
    ? `الرياضيات الشاملة (${distinctBranchIds.map((id) => MATH_BRANCHES_SSOT[id].nameArabic).join(" + ")})`
    : activeUnits.length === 1
      ? MATH_BRANCHES_SSOT[activeUnits[0].branchId].nameArabic
      : MATH_BRANCHES_SSOT[params.fallbackBranchId].nameArabic;

  const explicitScopeArabic = isMultiUnit
    ? formatExplicitUnitsScope(activeUnits, selectedLessonIds)
    : params.targetedScopeArabic?.trim() || "";

  let mandatoryQuotaLineAr = "";
  if (isMultiUnit && params.totalQuestionsCount > 0) {
    const quotas = computeProportionalUnitQuotas(
      activeUnits,
      selectedLessonIds,
      params.totalQuestionsCount
    );
    const items = quotas
      .map((q) => `الوحدة ${q.unit.orderIndex} (${q.unit.titleArabic}): ${formatArabicCountUnit(q.count)}`)
      .join(" | ");
    mandatoryQuotaLineAr =
      `⚖️ توزيع الأسئلة الإلزامي على الوحدات (ممنوع حصر الأسئلة في وحدة واحدة أو تجاهل أي وحدة):\n- ${items}`;
  }

  return {
    isMultiUnit,
    isMultiBranch,
    effectiveBranchHeaderAr,
    explicitScopeArabic,
    mandatoryQuotaLineAr,
    coveredBranchIds,
  };
}
