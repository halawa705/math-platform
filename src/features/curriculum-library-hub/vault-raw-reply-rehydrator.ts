/**
 * @file vault-raw-reply-rehydrator.ts
 * @description محرك حفظ واسترجاع رد NotebookLM النصي الخفيف وإعادة تصيير المذكرات والمراجعات
 * والاختبارات والنماذج في أي وقت، مع حفظ فروق التعديلات اليدوية فقط بأقل مساحة تخزينية ممكنة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { convertQuestionAssessmentIRToPrintableItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "@math-pdf-core/ingestion/notebooklm-booklet-stages-merger";
import { mergeFinalReviewThreeStagesToPrintableItems } from "@math-pdf-core/ingestion/notebooklm-final-review-parser";
import { parseNotebookLMWorksheetResponse } from "@math-pdf-core/ingestion/notebooklm-worksheet-parser";
import { parseNotebookLMExamQuestionsToIR } from "@math-pdf-core/ingestion/notebooklm-exam-questions-parser";
import { parseNotebookLMExamForms } from "@math-pdf-core/ingestion/notebooklm-exam-forms-parser";
import {
  loadStudioBookletSettingsSSOT,
  loadStudioExamFormsSettingsSSOT,
  loadStudioExamSettingsSSOT,
  loadStudioGlobalContextSSOT,
  loadStudioReviewSettingsSSOT,
  loadStudioWorksheetSettingsSSOT,
  type WorksheetSubModeId,
} from "@/core/ssot/studio-state-persistence-ssot";

export const MODULE_ID_VAULT_RAW_REPLY_REHYDRATOR = "vault_raw_reply_rehydrator" as const;

export type VaultSourceTabKind = "booklet" | "review" | "worksheet" | "exam" | "forms";

export interface VaultRawNotebookSourcePayload {
  readonly sourceTabId: VaultSourceTabKind;
  readonly worksheetSubMode?: WorksheetSubModeId;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly gradeId?: string;
  readonly unitTitleAr?: string;
  readonly lessonTitleAr?: string;
  readonly baseTitleAr?: string;
  readonly formsCount?: number;
  readonly singleReply?: string;
  readonly stageReplies?: Readonly<Record<number, string>>;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly essayAnswerLinesCount?: number;
}

export interface VaultQuestionOverridePatch {
  readonly promptAr?: string;
  readonly modelAnswerAr?: string;
  readonly finalCanonicalAnswerAr?: string;
  readonly figureScaleOverride?: number;
  readonly answerLinesCount?: number;
  readonly hasCustomAnswerLines?: boolean;
  readonly marks?: number;
  readonly mcqChoicesAr?: PrintableMathQuestionItem["mcqChoicesAr"];
  readonly correctMcqIndex?: PrintableMathQuestionItem["correctMcqIndex"];
  readonly solutionStepsAr?: PrintableMathQuestionItem["solutionStepsAr"];
  readonly givenDataAr?: string;
  readonly requiredToFindAr?: string;
  readonly geometryFigure?: PrintableMathQuestionItem["geometryFigure"];
  readonly graphSpec?: PrintableMathQuestionItem["graphSpec"];
  readonly solutionGraphSpec?: PrintableMathQuestionItem["solutionGraphSpec"];
  readonly rawSvgMarkup?: string;
  readonly solutionRawSvgMarkup?: string;
  readonly blankStudentAxisSvgMarkup?: string;
  readonly partialStatsFigureSpec?: PrintableMathQuestionItem["partialStatsFigureSpec"];
}

function resolveStageFromGrade(gradeId?: string): "primary" | "preparatory" | "secondary" {
  if (gradeId?.startsWith("prim")) return "primary";
  if (gradeId?.startsWith("sec")) return "secondary";
  return "preparatory";
}

export function collectActiveStudioRawSourcePayload(params: {
  readonly sourceTabId?: string;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly gradeId?: string;
  readonly baseTitleAr?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly essayAnswerLinesCount?: number;
}): VaultRawNotebookSourcePayload | undefined {
  const { sourceTabId, branchId, branchNameAr, gradeId, baseTitleAr, notationLanguage, numeralMode, essayAnswerLinesCount } = params;
  if (!sourceTabId || !["booklet", "review", "worksheet", "exam", "forms"].includes(sourceTabId)) return undefined;
  const ctx = loadStudioGlobalContextSSOT();
  const base = {
    sourceTabId: sourceTabId as VaultSourceTabKind,
    branchId, branchNameAr, gradeId, unitTitleAr: ctx.unitTitle, lessonTitleAr: ctx.lessonTitle,
    baseTitleAr, notationLanguage, numeralMode, essayAnswerLinesCount,
  };

  if (sourceTabId === "booklet") {
    const replies = loadStudioBookletSettingsSSOT().savedReplies;
    if (!replies?.[1]?.trim() && !replies?.[2]?.trim()) return undefined;
    return { ...base, stageReplies: { 1: replies[1] || "", 2: replies[2] || "", 3: replies[3] || "" } };
  }
  if (sourceTabId === "review") {
    const replies = loadStudioReviewSettingsSSOT().savedReplies;
    if (!replies?.[1]?.trim() && !replies?.[2]?.trim()) return undefined;
    return { ...base, stageReplies: { 1: replies[1] || "", 2: replies[2] || "", 3: replies[3] || "" } };
  }
  if (sourceTabId === "worksheet") {
    const ws = loadStudioWorksheetSettingsSSOT();
    const subMode: WorksheetSubModeId = ws.activeWorksheetSubMode ?? "concept_and_drills";
    const raw =
      subMode === "laws_encyclopedia"
        ? ws.savedReplyLawsEncyclopedia || ""
        : subMode === "weakness_remediation"
          ? ws.savedReplyWeaknessRemediation || ""
          : ws.savedReply || "";
    return raw.trim() ? { ...base, worksheetSubMode: subMode, singleReply: raw } : undefined;
  }
  if (sourceTabId === "exam") {
    const raw = loadStudioExamSettingsSSOT().savedReply || "";
    return raw.trim() ? { ...base, singleReply: raw } : undefined;
  }
  const formsCfg = loadStudioExamFormsSettingsSSOT();
  const rawForms = formsCfg.savedReply || "";
  return rawForms.trim() ? { ...base, singleReply: rawForms, formsCount: formsCfg.formsCount } : undefined;
}

export function rehydrateFromRawSourcePayload(payload: VaultRawNotebookSourcePayload): {
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
} {
  const stage = resolveStageFromGrade(payload.gradeId);
  const lessonTitle = payload.lessonTitleAr || payload.baseTitleAr || "درس الرياضيات";
  const essayLines = payload.essayAnswerLinesCount ?? 2;

  if (payload.sourceTabId === "booklet") {
    const sr = payload.stageReplies ?? {};
    return {
      questions: mergeBookletThreeStagesRepliesToPrintableItems({
        stage1Raw: sr[1] || "", stage2Raw: sr[2] || "", stage3Raw: sr[3] || "",
        branchId: payload.branchId, branchNameAr: payload.branchNameAr,
        unitId: "vault-unit", lessonId: "vault-lesson", lessonTitleArabic: lessonTitle,
        gradeId: payload.gradeId, stage,
      }),
    };
  }
  if (payload.sourceTabId === "review") {
    const sr = payload.stageReplies ?? {};
    return {
      questions: mergeFinalReviewThreeStagesToPrintableItems({
        stage1Raw: sr[1] || "", stage2Raw: sr[2] || "", stage3Raw: sr[3] || "",
        branchId: payload.branchId, branchNameAr: payload.branchNameAr,
        titleArabic: payload.baseTitleAr || lessonTitle, gradeId: payload.gradeId, stage,
      }),
    };
  }
  if (payload.sourceTabId === "worksheet") {
    return {
      questions: parseNotebookLMWorksheetResponse({
        rawText: payload.singleReply || "", branchId: payload.branchId, branchNameAr: payload.branchNameAr,
        lessonTitleArabic: lessonTitle, includeAnswerLines: essayLines > 0, gradeId: payload.gradeId, stage,
      }),
    };
  }
  if (payload.sourceTabId === "exam") {
    const ir = parseNotebookLMExamQuestionsToIR({
      rawText: payload.singleReply || "", branchId: payload.branchId, unitId: "exam-unit", lessonId: "exam-lesson",
      lessonTitleArabic: lessonTitle, gradeId: payload.gradeId, stage,
      notationLanguage: payload.notationLanguage, numeralMode: payload.numeralMode,
    });
    return {
      questions: ir.map((q) => {
        const item = convertQuestionAssessmentIRToPrintableItem(q, payload.branchNameAr);
        const isMcq = q.patternKind === "mcq" || Boolean(item.mcqChoicesAr?.length);
        return { ...item, answerLinesCount: isMcq ? 0 : (q.answerLinesCount && q.answerLinesCount > 0 ? q.answerLinesCount : essayLines) };
      }),
    };
  }
  const parsedForms = parseNotebookLMExamForms({
    rawText: payload.singleReply || "", branchId: payload.branchId, unitId: "forms-unit", lessonId: "forms-lesson",
    lessonTitleArabic: lessonTitle, expectedFormsCount: payload.formsCount ?? 3,
    gradeId: payload.gradeId, stage, notationLanguage: payload.notationLanguage, numeralMode: payload.numeralMode,
  });
  const baseTitle = payload.baseTitleAr || "نماذج امتحانية";
  const forms: PrintableExamFormGroup[] = parsedForms.map((f) => ({
    formId: f.formId, formIndex: f.formIndex, formLetterAr: f.formLetterAr, formTitleAr: f.formTitleAr,
    fullDocumentTitleAr: baseTitle.includes(f.formTitleAr) ? baseTitle : `${baseTitle} — ${f.formTitleAr}`,
    questions: f.questions.map((q) => {
      const item = convertQuestionAssessmentIRToPrintableItem(q, payload.branchNameAr);
      const isMcq = q.patternKind === "mcq" || Boolean(item.mcqChoicesAr?.length);
      return { ...item, answerLinesCount: isMcq ? 0 : (q.answerLinesCount && q.answerLinesCount > 0 ? q.answerLinesCount : essayLines) };
    }),
  }));
  return { questions: forms.flatMap((f) => f.questions), forms };
}

const PATCHABLE_SCALAR_KEYS = [
  "promptAr", "modelAnswerAr", "finalCanonicalAnswerAr", "figureScaleOverride",
  "answerLinesCount", "hasCustomAnswerLines", "marks", "correctMcqIndex",
  "givenDataAr", "requiredToFindAr", "rawSvgMarkup", "solutionRawSvgMarkup",
  "blankStudentAxisSvgMarkup",
] as const;

const PATCHABLE_DEEP_KEYS = [
  "mcqChoicesAr", "solutionStepsAr", "geometryFigure", "graphSpec",
  "solutionGraphSpec", "partialStatsFigureSpec",
] as const;

export function computeMinimalQuestionOverridePatches(
  baseQuestions: readonly PrintableMathQuestionItem[],
  currentQuestions: readonly PrintableMathQuestionItem[]
): Readonly<Record<string, VaultQuestionOverridePatch>> | undefined {
  const baseById = new Map(baseQuestions.map((q) => [q.id, q]));
  const patches: Record<string, VaultQuestionOverridePatch> = {};
  for (const cur of currentQuestions) {
    const base = baseById.get(cur.id);
    if (!base) continue;
    const diff: Record<string, unknown> = {};
    for (const key of PATCHABLE_SCALAR_KEYS) {
      if (cur[key] !== base[key]) diff[key] = cur[key];
    }
    for (const key of PATCHABLE_DEEP_KEYS) {
      if (JSON.stringify(cur[key]) !== JSON.stringify(base[key])) diff[key] = cur[key];
    }
    if (Object.keys(diff).length > 0) patches[cur.id] = diff as VaultQuestionOverridePatch;
  }
  return Object.keys(patches).length > 0 ? patches : undefined;
}

export function applyQuestionPatchesToList(
  questions: readonly PrintableMathQuestionItem[],
  patches?: Readonly<Record<string, VaultQuestionOverridePatch>>
): readonly PrintableMathQuestionItem[] {
  if (!patches) return questions;
  return questions.map((q) => (patches[q.id] ? { ...q, ...patches[q.id] } : q));
}

export function rehydrateVaultRecordToPrintableContent(record: {
  readonly rawSourcePayload?: VaultRawNotebookSourcePayload;
  readonly questionPatchesById?: Readonly<Record<string, VaultQuestionOverridePatch>>;
  readonly questions?: readonly PrintableMathQuestionItem[];
}): { readonly questions: readonly PrintableMathQuestionItem[]; readonly forms?: readonly PrintableExamFormGroup[] } {
  if (!record.rawSourcePayload) return { questions: record.questions ?? [] };
  const rawOut = rehydrateFromRawSourcePayload(record.rawSourcePayload);
  const questions = applyQuestionPatchesToList(rawOut.questions, record.questionPatchesById);
  const forms = rawOut.forms?.map((f) => ({ ...f, questions: applyQuestionPatchesToList(f.questions, record.questionPatchesById) }));
  return { questions, forms };
}
