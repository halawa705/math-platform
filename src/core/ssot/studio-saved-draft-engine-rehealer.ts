/**
 * @file studio-saved-draft-engine-rehealer.ts
 * @description مصلح ومحدّث المسودات المحفوظة تلقائياً عند فتح المنصة أو تحديث الصفحة:
 * يعيد تشغيل محرك الرسوم الجديد على المسودات القديمة التي ما زالت تحتوي أخطاء `[شكل:]` أو مثلثات مفلطحة
 * أو رسوم أسئلة نظرية أو تكرار اسم الوحدة في الترويسة، مع الاحترام الكامل لأقفال المعلم (`isFigureLocked`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import type { MathBranchId } from "./math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "./numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { StudioEditedSheetDraft } from "./studio-edited-sheet-draft-storage";
import { loadStudioReviewSettingsSSOT } from "./studio-state-persistence-ssot";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { matchGeometryWithDiagnostics } from "../geometry-engine/natural-arabic-geometry-matcher";
import { extractExamQuestionDiagrams } from "../ingestion/exam-question-diagram-extractor";
import { isDiagramJustifiedForQuestion } from "../ingestion/unsolicited-diagram-guard";
import { mergeFinalReviewThreeStagesToPrintableItems } from "../ingestion/notebooklm-final-review-parser";

export const MODULE_ID_STUDIO_SAVED_DRAFT_ENGINE_REHEALER =
  "studio_saved_draft_engine_rehealer" as const;

const STALE_DIAG_RE =
  /تعذر\s+قراءة\s+بيانات\s+الشكل|زاوية\s+القاطع\s+مع\s+المستقيمين|عدد\s+أضلاع\s+المضلع\s+المنتظم|لم\s+يُفهم\s+السطر|لكنها\s+مرسومة|الشكل\s+ينقصه\s+معطيات|إحداثيات\s+بعض\s+نقاط\s+الشكل/;

function deduplicateTitleUnitPart(title: string): string {
  const m = title.match(/^(.*?-\s*)(الوحدة\s+[^\n-]+?)\s*-\s*([^\n]+)$/);
  if (!m) return title;
  const norm = (s: string) => s.replace(/[:：\-–—]+/g, " ").replace(/\s+/g, " ").trim();
  if (norm(m[3]).includes(norm(m[2]))) {
    return `${m[1]}${m[3].trim()}`;
  }
  return title;
}

function isFlatSquashedTriangle(q: PrintableMathQuestionItem): boolean {
  const fig = q.geometryFigure;
  if (!fig || fig.familyId !== "triangle_family" || fig.vertices.length !== 3 || fig.rawSvgMarkup) return false;
  const xs = fig.vertices.map((v) => v.position.x);
  const ys = fig.vertices.map((v) => v.position.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  return spanX > 1 && spanY / spanX < 0.16;
}

function rehealQuestionItem(
  q: PrintableMathQuestionItem,
  rawTagMap: Map<number, string>,
  fallbackItemMap: Map<number, PrintableMathQuestionItem>,
  ctx: {
    readonly branchId: MathBranchId;
    readonly gradeId?: string;
    readonly notationLanguage: MathNotationLanguage;
    readonly numeralMode: NumeralDisplayMode;
  }
): { readonly item: PrintableMathQuestionItem; readonly changed: boolean } {
  if (q.isFigureLocked) return { item: q, changed: false };

  const hasAnyFigure = Boolean(q.geometryFigure || q.rawSvgMarkup || q.graphSpec);
  const hasStaleDiag = Boolean(q.figureDiagnosticsAr?.some((d) => STALE_DIAG_RE.test(d)));
  const rawTag = (q.rawDrawingTagArabic && q.rawDrawingTagArabic.includes("[شكل:"))
    ? q.rawDrawingTagArabic
    : rawTagMap.get(q.questionNumber);

  // 1. إعادة بناء بطاقات [شكل:] المتعطلة أو المحذوفة الإحداثيات باستخدام المحرك المحدّث
  if (rawTag && (!hasAnyFigure || hasStaleDiag)) {
    const resolved = resolveStructuredFigureFromInput({
      rawText: rawTag,
      figureId: `reheal_${q.id}`,
      notationLanguage: ctx.notationLanguage,
      numeralMode: ctx.numeralMode,
    });
    if (resolved.figure || resolved.graphSpec || resolved.rawSvgMarkup) {
      return {
        changed: true,
        item: {
          ...q,
          geometryFigure: resolved.figure,
          graphSpec: resolved.graphSpec,
          rawSvgMarkup: resolved.rawSvgMarkup,
          rawDrawingTagArabic: rawTag,
          figureDiagnosticsAr: undefined,
          partialStatsFigureSpec: undefined,
        },
      };
    }
    const fb = matchGeometryWithDiagnostics({ problemPrompt: q.promptAr }, `reheal_fb_${q.id}`, ctx.notationLanguage);
    if (fb.figure) {
      return {
        changed: true,
        item: { ...q, geometryFigure: fb.figure, rawDrawingTagArabic: rawTag, figureDiagnosticsAr: undefined },
      };
    }
  }

  // 2. إزالة الرسوم أو التشخيصات القديمة في الأسئلة النظرية المحمية (بلا وسم [شكل:])
  if (!rawTag) {
    const justified = isDiagramJustifiedForQuestion({
      promptArabic: q.promptAr,
      rawDiagramTagText: q.rawDrawingTagArabic || q.promptAr,
      hasExplicitTag: false,
      branchId: ctx.branchId,
      gradeId: ctx.gradeId,
    });
    if (!justified && (hasAnyFigure || hasStaleDiag)) {
      return {
        changed: true,
        item: { ...q, geometryFigure: undefined, rawSvgMarkup: undefined, graphSpec: undefined, figureDiagnosticsAr: undefined },
      };
    }
  }

  // 3. إصلاح المثلثات المفلطحة المحفوظة في المسودة (مثل س20)
  if (isFlatSquashedTriangle(q)) {
    const rebuilt = extractExamQuestionDiagrams({
      block: q.promptAr,
      basePrompt: q.promptAr,
      rawDrawing: q.rawDrawingTagArabic || "",
      branchId: ctx.branchId,
      lessonId: "reheal_flat",
      lessonTitleArabic: "المثلث",
      orderNumber: q.questionNumber,
      gradeId: ctx.gradeId,
      notationLanguage: ctx.notationLanguage,
      numeralMode: ctx.numeralMode,
    });
    if (rebuilt.attachedGeometryFigure) {
      return {
        changed: true,
        item: { ...q, geometryFigure: rebuilt.attachedGeometryFigure, figureDiagnosticsAr: rebuilt.figureDiagnosticsAr },
      };
    }
  }

  // 4. تعويض أي سؤال مراجعة ما زال به تشخيص قديم عبر الردود المخزنة في المراجعة
  if (hasStaleDiag) {
    const fresh = fallbackItemMap.get(q.questionNumber);
    if (fresh && (!fresh.figureDiagnosticsAr || fresh.figureDiagnosticsAr.length === 0)) {
      return {
        changed: true,
        item: {
          ...q,
          geometryFigure: fresh.geometryFigure,
          graphSpec: fresh.graphSpec,
          rawSvgMarkup: fresh.rawSvgMarkup,
          rawDrawingTagArabic: fresh.rawDrawingTagArabic ?? q.rawDrawingTagArabic,
          figureDiagnosticsAr: undefined,
          partialStatsFigureSpec: undefined,
        },
      };
    }
  }

  return { item: q, changed: false };
}

export function rehealSavedDraftWithLatestEngine(
  draft: StudioEditedSheetDraft,
  context: {
    readonly branchId: MathBranchId;
    readonly gradeId?: string;
    readonly notationLanguage?: MathNotationLanguage;
    readonly numeralMode?: NumeralDisplayMode;
  }
): { readonly draft: StudioEditedSheetDraft; readonly healedCount: number } {
  const ctx = {
    branchId: context.branchId,
    gradeId: context.gradeId,
    notationLanguage: context.notationLanguage ?? "english",
    numeralMode: context.numeralMode ?? "western",
  };

  let healedCount = 0;
  const cleanTitle = deduplicateTitleUnitPart(draft.sheetTitle);
  if (cleanTitle !== draft.sheetTitle) healedCount += 1;

  const fallbackItemMap = new Map<number, PrintableMathQuestionItem>();
  const rawTagMap = new Map<number, string>();
  const allItems = [...(draft.questions ?? []), ...(draft.forms?.flatMap((f) => f.questions) ?? [])];
  const needsReviewFallback = draft.tabId === "review" && allItems.some((q) => !q.isFigureLocked && q.figureDiagnosticsAr?.some((d) => STALE_DIAG_RE.test(d)));
  if (needsReviewFallback) {
    const reviewSaved = loadStudioReviewSettingsSSOT().savedReplies;
    if (reviewSaved?.[1] || reviewSaved?.[2]) {
      const merged = mergeFinalReviewThreeStagesToPrintableItems({
        stage1Raw: reviewSaved[1] || "",
        stage2Raw: reviewSaved[2] || "",
        stage3Raw: reviewSaved[3] || "",
        branchId: ctx.branchId,
        branchNameAr: "الهندسة والقياس",
        titleArabic: cleanTitle,
        gradeId: ctx.gradeId,
      });
      merged.forEach((it) => {
        fallbackItemMap.set(it.questionNumber, it);
        if (it.rawDrawingTagArabic) rawTagMap.set(it.questionNumber, it.rawDrawingTagArabic);
      });
    }
  }

  const nextQuestions = draft.questions?.map((q) => {
    const res = rehealQuestionItem(q, rawTagMap, fallbackItemMap, ctx);
    if (res.changed) healedCount += 1;
    return res.item;
  });
  const nextForms = draft.forms?.map((f) => ({
    ...f,
    questions: f.questions.map((q) => {
      const res = rehealQuestionItem(q, rawTagMap, fallbackItemMap, ctx);
      if (res.changed) healedCount += 1;
      return res.item;
    }),
  }));

  if (healedCount === 0) return { draft, healedCount: 0 };
  return {
    healedCount,
    draft: { ...draft, sheetTitle: cleanTitle, questions: nextQuestions, forms: nextForms },
  };
}
