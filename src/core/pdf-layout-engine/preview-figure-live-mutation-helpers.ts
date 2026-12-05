/**
 * @file preview-figure-live-mutation-helpers.ts
 * @description مساعدات ذرية للتحديث اللحظي للأشكال الهندسية والبيانية داخل المعاينة الحية
 * (ربط بطاقات التدفق بأحدث نسخة، تعديل المقاس بالـ Zoom، وتطبيق تعديلات نافذة التحرير السريع).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "./printable-exam-forms-model";

export const MODULE_ID_PREVIEW_FIGURE_LIVE_MUTATION_HELPERS =
  "preview_figure_live_mutation_helpers" as const;

export type PreviewFigureScaleMode = "zoom_in" | "zoom_out" | "reset";

export function resolveLiveQuestionById(
  stale: PrintableMathQuestionItem,
  liveList: readonly PrintableMathQuestionItem[]
): PrintableMathQuestionItem {
  if (!liveList || liveList.length === 0) return stale;
  return liveList.find((q) => q.id === stale.id) ?? stale;
}

export function clampFigureScaleOverride(scale: number): number | undefined {
  if (!Number.isFinite(scale)) return undefined;
  const clamped = Math.min(1.85, Math.max(0.55, Math.round(scale * 100) / 100));
  return Math.abs(clamped - 1) <= 0.03 ? undefined : clamped;
}

export function computeNextFigureScaleOverride(
  currentScale: number | undefined,
  mode: PreviewFigureScaleMode
): number | undefined {
  if (mode === "reset") return undefined;
  const base = currentScale ?? 1;
  const delta = mode === "zoom_in" ? 0.12 : -0.12;
  return clampFigureScaleOverride(base + delta);
}

function matchesQuestionOrFigureTarget(
  q: PrintableMathQuestionItem,
  targetId: string
): boolean {
  return q.id === targetId || q.geometryFigure?.figureId === targetId;
}

export function applyFigureScaleDeltaToQuestions(
  questions: readonly PrintableMathQuestionItem[],
  targetId: string,
  mode: PreviewFigureScaleMode
): readonly PrintableMathQuestionItem[] {
  return questions.map((q) => {
    if (!matchesQuestionOrFigureTarget(q, targetId)) return q;
    return {
      ...q,
      figureScaleOverride: computeNextFigureScaleOverride(q.figureScaleOverride, mode),
    };
  });
}

export function applyFigureScaleDeltaToForms(
  forms: readonly PrintableExamFormGroup[],
  targetId: string,
  mode: PreviewFigureScaleMode
): readonly PrintableExamFormGroup[] {
  return forms.map((f) => ({
    ...f,
    questions: applyFigureScaleDeltaToQuestions(f.questions, targetId, mode),
  }));
}

export function applyQuestionFigurePatchToQuestions(
  questions: readonly PrintableMathQuestionItem[],
  questionId: string,
  patch: Partial<PrintableMathQuestionItem>
): readonly PrintableMathQuestionItem[] {
  return questions.map((q) => {
    if (q.id !== questionId) return q;
    const nextGeo = "geometryFigure" in patch ? patch.geometryFigure : q.geometryFigure;
    const nextGraph = "graphSpec" in patch ? patch.graphSpec : q.graphSpec;
    const nextRaw = "rawSvgMarkup" in patch ? patch.rawSvgMarkup : q.rawSvgMarkup;
    const hasAnyFigure = Boolean(nextGeo || nextGraph || nextRaw);
    return {
      ...q,
      ...patch,
      isFigureLocked: patch.isFigureLocked ?? true,
      figureDiagnosticsAr: hasAnyFigure ? undefined : patch.figureDiagnosticsAr ?? q.figureDiagnosticsAr,
    };
  });
}

export function applyQuestionFigurePatchToForms(
  forms: readonly PrintableExamFormGroup[],
  questionId: string,
  patch: Partial<PrintableMathQuestionItem>
): readonly PrintableExamFormGroup[] {
  return forms.map((f) => ({
    ...f,
    questions: applyQuestionFigurePatchToQuestions(f.questions, questionId, patch),
  }));
}

export function findEditableFigureTargetInPreview(
  questionId: string | null,
  questions?: readonly PrintableMathQuestionItem[],
  forms?: readonly PrintableExamFormGroup[]
): { readonly question: PrintableMathQuestionItem; readonly formIdx?: number } | null {
  if (!questionId) return null;
  const direct = (questions ?? []).find((q) => q.id === questionId);
  if (direct) return { question: direct, formIdx: undefined };
  for (let i = 0; i < (forms ?? []).length; i++) {
    const found = forms![i].questions.find((q) => q.id === questionId);
    if (found) return { question: found, formIdx: i };
  }
  return null;
}

export function applyPreviewFigureMutationToSheet(params: {
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly setQuestions: (qs: readonly PrintableMathQuestionItem[]) => void;
  readonly setForms: (fs: readonly PrintableExamFormGroup[]) => void;
  readonly persist: (qs?: readonly PrintableMathQuestionItem[], fs?: readonly PrintableExamFormGroup[]) => void;
  readonly mutateQuestions: (qs: readonly PrintableMathQuestionItem[]) => readonly PrintableMathQuestionItem[];
  readonly mutateForms: (fs: readonly PrintableExamFormGroup[]) => readonly PrintableExamFormGroup[];
}): void {
  const nq = params.questions ? params.mutateQuestions(params.questions) : undefined;
  const nf = params.forms ? params.mutateForms(params.forms) : undefined;
  if (nq) params.setQuestions(nq);
  if (nf) params.setForms(nf);
  params.persist(nq, nf);
}
