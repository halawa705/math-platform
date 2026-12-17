/**
 * @file studio-saved-draft-engine-rehealer.ts
 * @description مصلح ومحدّث المسودات المحفوظة تلقائياً عند فتح المنصة أو تحديث الصفحة:
 * يعيد تشغيل محرك الرسوم الجديد على المسودات القديمة التي ما زالت تحتوي أخطاء `[شكل:]` أو مثلثات مفلطحة
 * أو رسوم أسئلة نظرية أو تكرار اسم الوحدة في الترويسة، مع الاحترام الكامل لأقفال المعلم (`isFigureLocked`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import {
  CURRENT_ENGINE_HEAL_VERSION,
  type StudioEditedSheetDraft,
} from "./studio-edited-sheet-draft-storage";
import { buildSavedRepliesFallbackMaps } from "./studio-saved-replies-fallback-loader";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { extractExamQuestionDiagrams } from "@math-pdf-core/ingestion/exam-question-diagram-extractor";
import { isDiagramJustifiedForQuestion } from "@math-pdf-core/ingestion/unsolicited-diagram-guard";
import { canonicalizeMathText } from "@math-pdf-core/math-text/math-text-canonicalizer";
import {
  isBareLessonHeaderLine,
  stripNotebookLMSelfTalkMonologue,
  stripNotebookLMStageEnvelope,
} from "@math-pdf-core/ingestion/notebooklm-stage-envelope-cleaner";
import {
  detectStrippedRootsOrIntervalsIssues,
  healStrippedRootsAndIntervalsInQuestion,
} from "@math-pdf-core/ingestion/notebooklm-stripped-roots-and-intervals-healer";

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

function expandSquashedTriangleVertices(fig: CanonicalGeometryFigureIR): CanonicalGeometryFigureIR {
  const xs = fig.vertices.map((v) => v.position.x);
  const ys = fig.vertices.map((v) => v.position.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const apexIdx = fig.vertices.reduce((best, v, idx) => (v.position.y >= fig.vertices[best].position.y ? idx : best), 0);
  const targetY = minY + Math.max(spanX * 0.62, maxY - minY);
  return {
    ...fig,
    vertices: fig.vertices.map((v, i) => (i === apexIdx ? { ...v, position: { ...v.position, y: targetY } } : v)),
  };
}

const NEEDS_TEXT_HEAL_RE = /📝|💡|إذا\s+أردت\s+الانتقال|المرحلة\s+(?:الثانية|الثالثة|التالية)|\/\/|\\parallel|\\perp/;

function cleanCachedMathText(raw: string): string {
  return canonicalizeMathText(stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(raw)));
}

function cleanCachedSolutionStep(raw: string): string {
  const cleaned = cleanCachedMathText(raw);
  const afterFinal = cleaned
    .replace(/^(?:الناتج\s*النهائي|الإجابة\s*النهائية)\s*:\s*/i, "")
    .trim();
  if (!afterFinal || isBareLessonHeaderLine(afterFinal) || isBareLessonHeaderLine(cleaned)) {
    return "";
  }
  return cleaned;
}

function rehealQuestionItem(
  q: PrintableMathQuestionItem,
  rawTagMap: Map<number, string>,
  fallbackItemMap: Map<number, PrintableMathQuestionItem>,
  fallbackById: Map<string, PrintableMathQuestionItem>,
  ctx: {
    readonly branchId: MathBranchId;
    readonly gradeId?: string;
    readonly notationLanguage: MathNotationLanguage;
    readonly numeralMode: NumeralDisplayMode;
    readonly needsVersionUpgrade: boolean;
  }
): { readonly item: PrintableMathQuestionItem; readonly changed: boolean } {
  if (q.isFigureLocked) return { item: q, changed: false };

  const shouldCleanText = ctx.needsVersionUpgrade || NEEDS_TEXT_HEAL_RE.test(q.promptAr);
  const nextPrompt = shouldCleanText ? cleanCachedMathText(q.promptAr) : q.promptAr;
  const nextSteps =
    ctx.needsVersionUpgrade && q.solutionStepsAr
      ? q.solutionStepsAr.map(cleanCachedSolutionStep).filter((s) => s.length > 0)
      : q.solutionStepsAr;
  const nextFinalRaw = q.modelAnswerAr && ctx.needsVersionUpgrade ? cleanCachedSolutionStep(q.modelAnswerAr) : q.modelAnswerAr;
  const nextFinal =
    nextFinalRaw && nextSteps && nextSteps.length > 0 && isBareLessonHeaderLine(nextFinalRaw)
      ? nextSteps[nextSteps.length - 1]
      : nextFinalRaw;

  const textChanged =
    nextPrompt !== q.promptAr ||
    nextFinal !== q.modelAnswerAr ||
    Boolean(
      nextSteps &&
        q.solutionStepsAr &&
        (nextSteps.length !== q.solutionStepsAr.length ||
          nextSteps.some((s, i) => s !== q.solutionStepsAr![i]))
    );
  const preHealedQ: PrintableMathQuestionItem = textChanged
    ? {
        ...q,
        promptAr: nextPrompt || q.promptAr,
        solutionStepsAr: nextSteps && nextSteps.length > 0 ? nextSteps : undefined,
        modelAnswerAr: nextFinal ?? q.modelAnswerAr,
      }
    : q;
  const baseQ =
    ctx.needsVersionUpgrade || detectStrippedRootsOrIntervalsIssues(preHealedQ).length > 0
      ? healStrippedRootsAndIntervalsInQuestion(preHealedQ)
      : preHealedQ;
  const mathHealedChanged =
    baseQ.promptAr !== q.promptAr ||
    baseQ.modelAnswerAr !== q.modelAnswerAr ||
    baseQ.finalCanonicalAnswerAr !== q.finalCanonicalAnswerAr ||
    Boolean(baseQ.mcqChoicesAr?.some((c, i) => c !== q.mcqChoicesAr?.[i])) ||
    Boolean(baseQ.solutionStepsAr?.some((s, i) => s !== q.solutionStepsAr?.[i]));
  const effectiveChanged = textChanged || mathHealedChanged;

  // 0. عند ترقية الإصدار مع وجود الردود الأصلية (مراجعة أو مذكرة)، نعيد بناء الرسم بالكامل بالمحرك الأحدث
  const freshCandidate = fallbackById.get(baseQ.id) ?? fallbackItemMap.get(baseQ.questionNumber);
  if (
    ctx.needsVersionUpgrade &&
    freshCandidate &&
    (freshCandidate.kind === "mcq") === (baseQ.kind === "mcq")
  ) {
    const restoredPromptAr =
      !baseQ.promptAr.includes("|") && freshCandidate.promptAr.includes("|")
        ? freshCandidate.promptAr
        : baseQ.promptAr;
    const restoredStepsAr =
      freshCandidate.solutionStepsAr && freshCandidate.solutionStepsAr.length > 0
        ? freshCandidate.solutionStepsAr
        : baseQ.solutionStepsAr;
    return {
      changed: true,
      item: {
        ...baseQ,
        promptAr: restoredPromptAr,
        solutionStepsAr: restoredStepsAr,
        geometryFigure: freshCandidate.geometryFigure,
        graphSpec: freshCandidate.graphSpec,
        rawSvgMarkup: freshCandidate.rawSvgMarkup,
        solutionGraphSpec: freshCandidate.solutionGraphSpec ?? baseQ.solutionGraphSpec,
        solutionRawSvgMarkup: freshCandidate.solutionRawSvgMarkup ?? baseQ.solutionRawSvgMarkup,
        blankStudentAxisSvgMarkup: freshCandidate.blankStudentAxisSvgMarkup ?? baseQ.blankStudentAxisSvgMarkup,
        rawDrawingTagArabic: freshCandidate.rawDrawingTagArabic ?? baseQ.rawDrawingTagArabic,
        figureDiagnosticsAr: freshCandidate.figureDiagnosticsAr,
        partialStatsFigureSpec: freshCandidate.partialStatsFigureSpec,
      },
    };
  }

  const hasAnyFigure = Boolean(baseQ.geometryFigure || baseQ.rawSvgMarkup || baseQ.graphSpec);
  const hasStaleDiag = Boolean(baseQ.figureDiagnosticsAr?.some((d) => STALE_DIAG_RE.test(d)));
  const rawTag = (baseQ.rawDrawingTagArabic && baseQ.rawDrawingTagArabic.includes("[شكل:"))
    ? baseQ.rawDrawingTagArabic
    : rawTagMap.get(baseQ.questionNumber);

  // 1. إعادة بناء بطاقات [شكل:] المتعطلة أو المحذوفة الإحداثيات باستخدام المحرك المحدّث
  if (rawTag && (ctx.needsVersionUpgrade || !hasAnyFigure || hasStaleDiag)) {
    const resolved = resolveStructuredFigureFromInput({
      rawText: rawTag,
      figureId: `reheal_${baseQ.id}`,
      notationLanguage: ctx.notationLanguage,
      numeralMode: ctx.numeralMode,
      contextPromptArabic: nextPrompt,
    });
    if (resolved.figure || resolved.graphSpec || resolved.rawSvgMarkup) {
      return {
        changed: true,
        item: {
          ...baseQ,
          geometryFigure: resolved.figure,
          graphSpec: resolved.graphSpec,
          rawSvgMarkup: resolved.rawSvgMarkup,
          rawDrawingTagArabic: rawTag,
          figureDiagnosticsAr: undefined,
          partialStatsFigureSpec: undefined,
        },
      };
    }
  }

  // 2. إزالة الرسوم أو التشخيصات القديمة في الأسئلة النظرية المحمية (بلا وسم [شكل:])
  if (!rawTag) {
    const justified = isDiagramJustifiedForQuestion({
      promptArabic: nextPrompt,
      rawDiagramTagText: baseQ.rawDrawingTagArabic || nextPrompt,
      hasExplicitTag: false,
      branchId: ctx.branchId,
      gradeId: ctx.gradeId,
    });
    if (!justified && (hasAnyFigure || hasStaleDiag)) {
      return {
        changed: true,
        item: { ...baseQ, geometryFigure: undefined, rawSvgMarkup: undefined, graphSpec: undefined, figureDiagnosticsAr: undefined },
      };
    }
  }

  // 3. إصلاح المثلثات المفلطحة ورسوم المستوى الإحداثي (لتسمية B, C, D) المحفوظة في المسودة
  if (isFlatSquashedTriangle(baseQ) || (ctx.needsVersionUpgrade && !rawTag && baseQ.geometryFigure?.coordinateGrid?.enabled)) {
    const rebuilt = extractExamQuestionDiagrams({
      block: nextPrompt,
      basePrompt: nextPrompt,
      rawDrawing: baseQ.rawDrawingTagArabic || "",
      branchId: ctx.branchId,
      lessonId: "reheal_upgrade",
      lessonTitleArabic: "الهندسة",
      orderNumber: baseQ.questionNumber,
      gradeId: ctx.gradeId,
      notationLanguage: ctx.notationLanguage,
      numeralMode: ctx.numeralMode,
    });
    if (rebuilt.attachedGeometryFigure) {
      return {
        changed: true,
        item: { ...baseQ, geometryFigure: rebuilt.attachedGeometryFigure, figureDiagnosticsAr: rebuilt.figureDiagnosticsAr },
      };
    }
    if (isFlatSquashedTriangle(baseQ) && baseQ.geometryFigure) {
      return {
        changed: true,
        item: { ...baseQ, geometryFigure: expandSquashedTriangleVertices(baseQ.geometryFigure) },
      };
    }
  }

  // 4. تعويض أي سؤال مراجعة ما زال به تشخيص قديم عبر الردود المخزنة في المراجعة
  if (hasStaleDiag) {
    const fresh = fallbackItemMap.get(baseQ.questionNumber);
    if (fresh && (!fresh.figureDiagnosticsAr || fresh.figureDiagnosticsAr.length === 0)) {
      return {
        changed: true,
        item: {
          ...baseQ,
          geometryFigure: fresh.geometryFigure,
          graphSpec: fresh.graphSpec,
          rawSvgMarkup: fresh.rawSvgMarkup,
          rawDrawingTagArabic: fresh.rawDrawingTagArabic ?? baseQ.rawDrawingTagArabic,
          figureDiagnosticsAr: undefined,
          partialStatsFigureSpec: undefined,
        },
      };
    }
  }

  return { item: baseQ, changed: effectiveChanged };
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
  const needsVersionUpgrade = (draft.engineHealVersion ?? 0) < CURRENT_ENGINE_HEAL_VERSION;
  const ctx = {
    branchId: context.branchId,
    gradeId: context.gradeId,
    notationLanguage: context.notationLanguage ?? "english",
    numeralMode: context.numeralMode ?? "western",
    needsVersionUpgrade,
  };

  let healedCount = 0;
  const cleanTitle = deduplicateTitleUnitPart(draft.sheetTitle);
  if (cleanTitle !== draft.sheetTitle) healedCount += 1;

  const allItems = [...(draft.questions ?? []), ...(draft.forms?.flatMap((f) => f.questions) ?? [])];
  const needsSavedRepliesRebuild =
    (draft.tabId === "review" || draft.tabId === "booklet") &&
    (needsVersionUpgrade || allItems.some((q) => !q.isFigureLocked && q.figureDiagnosticsAr?.some((d) => STALE_DIAG_RE.test(d))));

  const { fallbackItemMap, fallbackById, rawTagMap } = needsSavedRepliesRebuild
    ? buildSavedRepliesFallbackMaps({ tabId: draft.tabId, branchId: ctx.branchId, gradeId: ctx.gradeId, cleanTitle })
    : { fallbackItemMap: new Map<number, PrintableMathQuestionItem>(), fallbackById: new Map<string, PrintableMathQuestionItem>(), rawTagMap: new Map<number, string>() };

  const nextQuestions = draft.questions?.map((q) => {
    const res = rehealQuestionItem(q, rawTagMap, fallbackItemMap, fallbackById, ctx);
    if (res.changed) healedCount += 1;
    return res.item;
  });
  const nextForms = draft.forms?.map((f) => ({
    ...f,
    questions: f.questions.map((q) => {
      const res = rehealQuestionItem(q, rawTagMap, fallbackItemMap, fallbackById, ctx);
      if (res.changed) healedCount += 1;
      return res.item;
    }),
  }));

  if (healedCount === 0 && !needsVersionUpgrade) return { draft, healedCount: 0 };
  return {
    healedCount: Math.max(1, healedCount),
    draft: {
      ...draft,
      sheetTitle: cleanTitle,
      questions: nextQuestions,
      forms: nextForms,
      engineHealVersion: CURRENT_ENGINE_HEAL_VERSION,
    },
  };
}
