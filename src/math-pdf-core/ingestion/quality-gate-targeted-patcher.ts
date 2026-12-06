/**
 * @file quality-gate-targeted-patcher.ts
 * @description المصلح الذكي الموجَّه لردود NotebookLM الخاصة ببوابة الجودة:
 * يقرأ رد الإصلاح فقط، يطابق كل كتلة برمز السؤال المعيب (`REPAIR_TARGET` أو رقمه)،
 * ويحدّث السؤال المعيب فقط في مكانه (النص، الاختيارات، الإجابة، خطوات الحل، أو الشكل المهيكل)
 * دون المساس بأي سؤال سليم أو إعادة توليد المذكرة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";
import {
  auditPrintableSheetQualityGate,
  type QualityGateFlaggedItem,
  type SheetQualityGateReport,
} from "../validation/printable-sheet-quality-gate-auditor";
import {
  buildRepairTargetToken,
  locateQuestionForFlaggedItem,
} from "../prompts/quality-gate-repair-prompt-builder";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";
import { healPrintableMathQuestionItem } from "./printable-question-self-healer-ssot";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import {
  findStructuredFigureTagSpan,
  stripStructuredFigureTagsFromText,
} from "../structured-figures/structured-figure-json-extractor";
import { stripNotebookLMStageEnvelope, stripNotebookLMSelfTalkMonologue } from "./notebooklm-stage-envelope-cleaner";
import { sanitizeNotebookLMCitationsAndLatex } from "./notebooklm-citation-latex-sanitizer";

export const MODULE_ID_QUALITY_GATE_TARGETED_PATCHER =
  "quality_gate_targeted_patcher" as const;

interface ParsedRepairBlock {
  readonly tokenRaw: string;
  readonly bodyText: string;
}

function splitRepairReplyIntoBlocks(rawReply: string): ParsedRepairBlock[] {
  const { cleanedText } = sanitizeNotebookLMCitationsAndLatex(rawReply);
  const text = cleanedText.replace(/^[\s"“«]+|[\s"”»]+$/g, "").trim();
  if (!text) return [];

  const targetHeaderRe =
    /(?:^|\n)\s*(?:===\s*\[(?:REPAIR_TARGET|إصلاح_سؤال|QUESTION|سؤال)\s*:\s*([^\]]+)\]\s*===|(?:\*\*|)?(?:REPAIR_TARGET|إصلاح_سؤال|سؤال)\s*[:：#]?\s*([F\d_Qأابجد]+)(?:\*\*|)?\s*[:：\-]?)/gi;

  const matches = [...text.matchAll(targetHeaderRe)];
  if (matches.length > 0) {
    const out: ParsedRepairBlock[] = [];
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
      const tokenRaw = String(m[1] ?? m[2] ?? "").trim();
      const bodyText = text.slice(start, end).replace(/^\s*---+\s*|\s*---+\s*$/g, "").trim();
      if (tokenRaw && bodyText) out.push({ tokenRaw, bodyText });
    }
    if (out.length > 0) return out;
  }

  return [{ tokenRaw: "__SINGLE_FALLBACK__", bodyText: text }];
}

function matchBlockToFlaggedItem(
  block: ParsedRepairBlock,
  flaggedItems: readonly QualityGateFlaggedItem[]
): QualityGateFlaggedItem | undefined {
  if (block.tokenRaw === "__SINGLE_FALLBACK__" && flaggedItems.length === 1) {
    return flaggedItems[0];
  }
  const upper = block.tokenRaw.toUpperCase().replace(/\s+/g, "");
  for (const item of flaggedItems) {
    const exactToken = buildRepairTargetToken(item).toUpperCase();
    if (upper === exactToken || upper.includes(exactToken)) return item;
  }
  const numMatch = upper.match(/(\d+)/);
  if (numMatch?.[1]) {
    const num = Number(numMatch[1]);
    return flaggedItems.find((item) => item.questionNumber === num);
  }
  return flaggedItems.length === 1 ? flaggedItems[0] : undefined;
}

function isFigureOnlyRepairBody(body: string): boolean {
  const withoutTag = stripStructuredFigureTagsFromText(body)
    .replace(/^(?:النص|الشكل|الرسم)\s*[:：]?\s*/i, "")
    .replace(/[\s\-•*.:؛،]+/g, "");
  return findStructuredFigureTagSpan(body) !== null && withoutTag.length < 8;
}

function patchQuestionWithRepairBlock(params: {
  readonly original: PrintableMathQuestionItem;
  readonly bodyText: string;
  readonly branchId: MathBranchId;
  readonly gradeId?: string;
  readonly notationLanguage: MathNotationLanguage;
  readonly numeralMode: NumeralDisplayMode;
}): PrintableMathQuestionItem {
  const { original, bodyText, branchId, gradeId, notationLanguage, numeralMode } = params;
  const cleanedBody = stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(bodyText));

  if (isFigureOnlyRepairBody(cleanedBody)) {
    const res = resolveStructuredFigureFromInput({
      rawText: cleanedBody,
      figureId: `${original.id}_fig`,
      notationLanguage,
      numeralMode,
      contextPromptArabic: original.promptAr,
    });
    if (!res.handled) return original;
    return {
      ...original,
      geometryFigure: res.figure,
      graphSpec: res.graphSpec,
      rawSvgMarkup: res.rawSvgMarkup,
      figureDiagnosticsAr: res.diagnosticsAr,
      partialStatsFigureSpec: res.partialStatsSpec,
      rawDrawingTagArabic: res.rawTag ?? original.rawDrawingTagArabic,
    };
  }

  const wrappedBlock = /^\[1\]/m.test(cleanedBody) ? cleanedBody : `[1]\n${cleanedBody}`;
  const parsedList = parseNotebookLMExamQuestionsToIR({
    rawText: wrappedBlock,
    branchId,
    unitId: "repair",
    lessonId: "repair",
    lessonTitleArabic: original.branchBadgeAr || "إصلاح",
    gradeId,
    notationLanguage,
    numeralMode,
    disableMcqAutoDetection: original.kind !== "mcq",
  });

  const parsedIr = parsedList[0];
  if (!parsedIr) {
    // محاولة أخيرة لاستخلاص بطاقة الشكل أو النص مباشرةً
    const tagSpan = findStructuredFigureTagSpan(cleanedBody);
    const figRes = tagSpan
      ? resolveStructuredFigureFromInput({
          rawText: cleanedBody,
          figureId: `${original.id}_fig`,
          notationLanguage,
          numeralMode,
          contextPromptArabic: original.promptAr,
        })
      : null;
    const barePrompt = stripStructuredFigureTagsFromText(cleanedBody).replace(/^\s*النص\s*:\s*/i, "").trim();
    return healPrintableMathQuestionItem({
      ...original,
      ...(barePrompt.length >= 6 && !/^(?:الاختيارات|الإجابة)/i.test(barePrompt) ? { promptAr: barePrompt } : {}),
      ...(figRes?.handled
        ? {
            geometryFigure: figRes.figure,
            graphSpec: figRes.graphSpec,
            rawSvgMarkup: figRes.rawSvgMarkup,
            figureDiagnosticsAr: figRes.diagnosticsAr,
            partialStatsFigureSpec: figRes.partialStatsSpec,
            rawDrawingTagArabic: figRes.rawTag ?? original.rawDrawingTagArabic,
          }
        : {}),
    }, cleanedBody);
  }

  const mergedCandidate: PrintableMathQuestionItem = {
    ...original,
    promptAr: parsedIr.promptArabic?.trim() ? parsedIr.promptArabic : original.promptAr,
    mcqChoicesAr: parsedIr.mcqChoicesArabic ?? original.mcqChoicesAr,
    correctMcqChoiceIndex: parsedIr.correctMcqChoiceIndex ?? original.correctMcqIndex,
    correctMcqIndex: parsedIr.correctMcqChoiceIndex ?? original.correctMcqIndex,
    synthesizedMcqIndices: parsedIr.synthesizedMcqIndices,
    modelAnswerAr: parsedIr.finalCanonicalAnswerArabic?.trim()
      ? parsedIr.finalCanonicalAnswerArabic
      : original.modelAnswerAr,
    solutionStepsAr:
      parsedIr.modelSolutionStepsArabic && parsedIr.modelSolutionStepsArabic.length > 0
        ? parsedIr.modelSolutionStepsArabic
        : original.solutionStepsAr,
    geometryFigure: parsedIr.attachedGeometryFigure ?? original.geometryFigure,
    graphSpec: parsedIr.graphSpec ?? original.graphSpec,
    solutionGraphSpec: parsedIr.solutionGraphSpec ?? original.solutionGraphSpec,
    solutionRawSvgMarkup: parsedIr.solutionRawSvgMarkup ?? original.solutionRawSvgMarkup,
    rawSvgMarkup: parsedIr.rawSvgMarkup ?? original.rawSvgMarkup,
    figureDiagnosticsAr: parsedIr.figureDiagnosticsAr,
    partialStatsFigureSpec: parsedIr.partialStatsFigureSpec ?? original.partialStatsFigureSpec,
  } as PrintableMathQuestionItem;

  return healPrintableMathQuestionItem(mergedCandidate, cleanedBody);
}

export function applyTargetedQualityGateRepairReply(params: {
  readonly rawRepairReply: string;
  readonly report: SheetQualityGateReport;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly branchId: MathBranchId;
  readonly gradeId?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
}): {
  readonly updatedQuestions?: readonly PrintableMathQuestionItem[];
  readonly updatedForms?: readonly PrintableExamFormGroup[];
  readonly matchedCount: number;
  readonly patchedGreenCount: number;
  readonly unresolvedCount: number;
  readonly summaryAr: string;
} {
  const {
    rawRepairReply,
    report,
    questions,
    forms,
    branchId,
    gradeId,
    notationLanguage = "english",
    numeralMode = "western",
  } = params;

  const blocks = splitRepairReplyIntoBlocks(rawRepairReply);
  if (blocks.length === 0) {
    return {
      updatedQuestions: questions,
      updatedForms: forms,
      matchedCount: 0,
      patchedGreenCount: 0,
      unresolvedCount: report.flaggedItems.length,
      summaryAr: "لم يُعثر على نص إصلاح صالح في الصندوق — الصق رد NotebookLM أولاً.",
    };
  }

  let nextQuestions = questions ? [...questions] : undefined;
  let nextForms = forms ? forms.map((f) => ({ ...f, questions: [...f.questions] })) : undefined;
  let matchedCount = 0;

  for (const block of blocks) {
    const flagged = matchBlockToFlaggedItem(block, report.flaggedItems);
    if (!flagged) continue;
    const orig = locateQuestionForFlaggedItem(flagged, nextQuestions, nextForms);
    if (!orig) continue;

    const patched = patchQuestionWithRepairBlock({
      original: orig,
      bodyText: block.bodyText,
      branchId,
      gradeId,
      notationLanguage,
      numeralMode,
    });

    matchedCount += 1;
    if (nextForms) {
      const fIdx = flagged.formIdx ?? 0;
      const targetForm = nextForms[fIdx];
      if (targetForm) {
        const qIdx = targetForm.questions.findIndex((q) => q.id === orig.id);
        if (qIdx >= 0) targetForm.questions[qIdx] = patched;
      }
    } else if (nextQuestions) {
      const qIdx = nextQuestions.findIndex((q) => q.id === orig.id);
      if (qIdx >= 0) nextQuestions[qIdx] = patched;
    }
  }

  const afterReport = auditPrintableSheetQualityGate({ questions: nextQuestions, forms: nextForms });
  const beforeFlagged = report.redCount + report.yellowCount;
  const afterFlagged = afterReport.redCount + afterReport.yellowCount;
  const patchedGreenCount = Math.max(0, beforeFlagged - afterFlagged);
  const summaryAr =
    matchedCount === 0
      ? "تعذر مطابقة أي سؤال من الرد المُلصق — تأكد من نسخ الرد كاملاً متضمناً رمز السؤال [REPAIR_TARGET]."
      : afterFlagged === 0
        ? `✓ تم إصلاح ${matchedCount} سؤالاً تلقائياً وأصبحت المذكرة/الاختبار سليمة 100% وجاهزة للطباعة!`
        : `تم تحديث ${matchedCount} سؤالاً (تحوّل ${patchedGreenCount} إلى سليم تماماً، ومتبقٍ ${afterFlagged} للمراجعة).`;

  return {
    updatedQuestions: nextQuestions,
    updatedForms: nextForms,
    matchedCount,
    patchedGreenCount,
    unresolvedCount: afterFlagged,
    summaryAr,
  };
}
