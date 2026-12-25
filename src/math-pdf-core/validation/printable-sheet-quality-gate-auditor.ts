/**
 * @file printable-sheet-quality-gate-auditor.ts
 * @description بوابة فحص الجودة الرياضية والبصرية الشاملة للأسئلة قبل الطباعة وتصدير PDF:
 * تتحقق من سلامة بدائل الاختيار من متعدد، عدم التكرار، صحة الإجابات، سلامة الرسوم الهندسية،
 * ومطابقة الإشارات البصرية في متن السؤال مع وجود رسم فعلي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { detectCrowdedAngleLabelsInFigure } from "../geometry-engine/geometry-angle-label-crowding-auditor";
import { validatePieSectorsAndProbability } from "./statistics-metrics-validator";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  detectEssayAnswerStepsMismatch,
  type EssayAnswerStepsMismatchSuggestion,
} from "../ingestion/essay-answer-steps-reconciler";
import {
  analyzePrintableSheetTopicCoverage,
  type TopicCoverageBucket,
} from "./printable-sheet-topic-coverage-analyzer";
import { detectStrippedRootsOrIntervalsIssues } from "../ingestion/notebooklm-stripped-roots-and-intervals-healer";
import { detectPromptMathContradictions } from "./prompt-math-contradiction-auditor";
import {
  detectCrossFormDuplicateQuestions,
  detectSheetDuplicateQuestions,
} from "./sheet-duplicate-questions-auditor";

export const MODULE_ID_PRINTABLE_SHEET_QUALITY_GATE_AUDITOR =
  "printable_sheet_quality_gate_auditor" as const;

export type QuestionQualityStatus = "green" | "yellow" | "red";
export type QualityGateIssueCategory =
  | "missing_figure"
  | "figure_warning"
  | "mcq_or_text"
  | "math_integrity"
  | "duplicate_question";

export interface QualityGateFlaggedItem {
  readonly questionId: string;
  readonly questionNumber: number;
  readonly sectionLabelAr?: string;
  readonly formIdx?: number;
  readonly formTitleAr?: string;
  readonly status: "yellow" | "red";
  readonly category?: QualityGateIssueCategory;
  readonly canAutoZoomFigure?: boolean;
  readonly answerFixSuggestion?: EssayAnswerStepsMismatchSuggestion;
  readonly reasonsAr: readonly string[];
}

export interface SheetQualityGateReport {
  readonly overallStatus: QuestionQualityStatus;
  readonly totalQuestions: number;
  readonly greenCount: number;
  readonly yellowCount: number;
  readonly redCount: number;
  readonly protectedTheoryCount: number;
  readonly flaggedItems: readonly QualityGateFlaggedItem[];
  readonly topicCoverage: readonly TopicCoverageBucket[];
}

export type QualityAuditMode = "print_sheet" | "online_exam";

const VISUAL_REF_CUES_RE =
  /(?:في|من|بـ)?\s*الشكل\s*(?:المقابل|المجاور|المرسوم|الموضح|يوضح)|الرسم\s*(?:المقابل|البياني\s*المقابل)|من\s+الرسم|المنحنى\s*المقابل|المخطط\s*المقابل/i;

const EXPLICIT_GIVEN_FIGURE_RE =
  /(?:الشكل|الرسم|المنحنى|المخطط)\s*(?:المقابل|المجاور|المرسوم|الموضح)/i;

const STUDENT_MANUAL_GRAPH_OR_DRAW_RE =
  /(?:^|\s|،)(?:مثل\s*بيانياً?|ارسم|ارسمي|أنشئ|انشئ)/i;

const PROTECTED_NO_DIAGRAM_THEORY_RE =
  /(?:^|\s|،)(?:ارسم|أنشئ|انشئ|ارسمي|مثل\s*بيانياً?|نوع\s+(?:هذا\s+)?المثلث\s+بالنسبة|الزاوية\s+الخارجة|مجموع\s+قياسات\s+زوايا|متوازي\s*(?:ال)?أضلاع\s+الذي|قياس\s+(?:ال)?زاوية\s+(?:ال)?(?:داخلة|خارجة|منعكسة)|إذا\s+قطع\s+مستقيم\s+مستقيمين\s+متوازيين|محيط\s+(?:ال)?(?:مستطيل|مربع)\s+الذي|مساحة\s+(?:ال)?(?:مستطيل|مربع)\s+الذي)/i;

function isStudentHomeworkOrDrillItem(q: PrintableMathQuestionItem): boolean {
  if (/(?:-hw-|homework|-drill-|practice-|try-)/i.test(q.id || "")) return true;
  if (/(?:واجب\s*منزلي|حل\s*الطالب|حاول\s*بنفسك)/i.test(q.modelAnswerAr || "")) return true;
  if (/(?:الواجب\s*المنزلي|حاول\s*بنفسك|تدريبات\s*منزلية)/i.test(q.ideaBannerTitleAr || "")) return true;
  if (/^\s*(?:سؤال\s*واجب|تمرين\s*حاول\s*بنفسك)/i.test(q.promptAr || "")) return true;
  return false;
}

function normalizeChoiceForComparison(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/[$\\\s]+/g, "")
    .trim()
    .toLowerCase();
}

function resolveQuestionSectionLabelAr(q: PrintableMathQuestionItem): string | undefined {
  if (/^rev-mcq-/i.test(q.id || "")) {
    const num = (q.id || "").match(/(\d+)$/)?.[1];
    return num ? `اختياري #${num}` : "اختياري";
  }
  if (/^rev-essay-/i.test(q.id || "")) {
    const num = (q.id || "").match(/(\d+)$/)?.[1];
    return num ? `مقالي #${num}` : "مقالي";
  }
  return undefined;
}

function auditSinglePrintableQuestion(
  q: PrintableMathQuestionItem,
  displayNum: number,
  auditMode: QualityAuditMode,
  formIdx?: number,
  formTitleAr?: string
): QualityGateFlaggedItem | null {
  const redReasons: string[] = [];
  const yellowReasons: string[] = [];
  const skipAnswerKeyCheck = auditMode !== "online_exam" && isStudentHomeworkOrDrillItem(q);

  if (!q.promptAr || !q.promptAr.trim()) {
    redReasons.push("نص السؤال فارغ.");
  }

  // 1. فحص بدائل الاختيار من متعدد (4 اختيارات غير فارغة + غير مكررة + فهرس صحيح)
  if (q.kind === "mcq") {
    const choices = q.mcqChoicesAr ?? ["", "", "", ""];
    const nonEmpty = choices.map((c) => c.trim()).filter(Boolean);
    if (nonEmpty.length < 4) {
      redReasons.push(`الاختيارات ناقصة (${nonEmpty.length} من 4 فقط).`);
    } else {
      const uniqueNormalized = new Set(nonEmpty.map(normalizeChoiceForComparison));
      if (uniqueNormalized.size < 4) {
        redReasons.push("يوجد اختياران متكرران في سؤال الاختيار من متعدد.");
      }
    }

    if (!skipAnswerKeyCheck) {
      const idx = q.correctMcqIndex;
      if (idx === undefined || idx < 0 || idx > 3) {
        redReasons.push("لم تُحدد الإجابة الصحيحة ضمن الاختيارات الأربعة.");
      } else if (!choices[idx]?.trim()) {
        redReasons.push("الاختيار المحدد كإجابة صحيحة فارغ.");
      }
    }

    if (q.synthesizedMcqIndices && q.synthesizedMcqIndices.length > 0) {
      yellowReasons.push("تم استكمال بعض الاختيارات الفارغة تلقائياً — يُفضّل مراجعتها.");
    }
  } else if (
    !skipAnswerKeyCheck &&
    !q.isWorkedExample &&
    !q.modelAnswerAr?.trim() &&
    !(q.solutionStepsAr && q.solutionStepsAr.length > 0)
  ) {
    yellowReasons.push("السؤال المقالي لا يحتوي على إجابة نموذجية أو خطوات حل.");
  }

  // 2. فحص تشخيصات الرسم وإشارات الشكل المقابل (مع استثناء أسئلة «مثل بيانياً / ارسم ... ومن الرسم أوجد»)
  const hasFigure = Boolean(q.geometryFigure || q.graphSpec || q.rawSvgMarkup);
  const isStudentManualDraw =
    STUDENT_MANUAL_GRAPH_OR_DRAW_RE.test(q.promptAr || "") ||
    Boolean(q.blankStudentAxisSvgMarkup || q.solutionGraphSpec || q.solutionRawSvgMarkup);
  const skipMissingFigureForManualDraw =
    isStudentManualDraw && !EXPLICIT_GIVEN_FIGURE_RE.test(q.promptAr || "");
  const firstDiag = q.figureDiagnosticsAr?.[0];
  let category: QualityGateIssueCategory | undefined;
  if (firstDiag) {
    if (!hasFigure) {
      redReasons.push(firstDiag);
      category = "missing_figure";
    } else {
      yellowReasons.push(firstDiag);
      category = "figure_warning";
    }
  } else if (!skipMissingFigureForManualDraw && VISUAL_REF_CUES_RE.test(q.promptAr || "") && !hasFigure) {
    redReasons.push("السؤال يشير إلى «الشكل المقابل» بدون بطاقة هوية رسم صالحة — يُمنع طباعة سؤال ناقص الشكل.");
    category = "missing_figure";
  }

  // 3. فحص هندسي آلي للشكل المرسوم (الأطوال والزوايا والتقاطع) مع منع تكرار نفس السبب
  let canAutoZoomFigure = false;
  if (q.geometryFigure && q.geometryFigure.vertices.length >= 2) {
    const report = verifyGeometryFigure(q.geometryFigure);
    const geomErrors = report.issues.filter((i) => i.severity === "error");
    if (geomErrors.length > 0) {
      const errMsg = geomErrors[0].message;
      redReasons.push(errMsg);
      const dupIdx = yellowReasons.findIndex((yr) => yr === errMsg || yr.endsWith(errMsg));
      if (dupIdx !== -1) yellowReasons.splice(dupIdx, 1);
      category = category ?? "figure_warning";
    } else if (q.geometryFigure.angles.length >= 2 && (q.figureScaleOverride ?? 1) < 1.65) {
      const crowding = detectCrowdedAngleLabelsInFigure(q.geometryFigure, q.figureScaleOverride);
      if (crowding.hasOverlap && crowding.messageAr) {
        yellowReasons.push(crowding.messageAr);
        category = category ?? "figure_warning";
        canAutoZoomFigure = true;
      }
    }
  }

  // 4. فحص احتمالات خارج النطاق [0, 1] في الإجابة الصريحة
  if (/احتمال/i.test(q.promptAr || "") && q.modelAnswerAr) {
    const cleanAns = toWesternNumeralsSSOT(q.modelAnswerAr).replace(/[$%]/g, "").trim();
    if (/^-?\d+(?:\.\d+)?$/.test(cleanAns) && !q.modelAnswerAr.includes("%")) {
      const p = Number(cleanAns);
      if (Number.isFinite(p) && !validatePieSectorsAndProbability({ probabilityValue: p }).isProbabilityInRangeZeroToOne) {
        redReasons.push(`قيمة الاحتمال (${cleanAns}) خارج النطاق الصحيح بين 0 و 1.`);
        category = category ?? "math_integrity";
      }
    }
  }

  // 5. فحص تعارض الإجابة النهائية مع آخر خطوة في الحل للمقالي والواجب (تحذير + مقترح تصحيح يدوي)
  const isProofOnlyPrompt =
    /^\s*(?:إذا\s+كانت?.*)?(?:ف?أثبت\s*أن|ف?برهن\s*أن)/i.test(q.promptAr || "") &&
    !/(?:أوجد|احسب)/i.test(q.promptAr || "");
  const answerToAudit =
    q.finalCanonicalAnswerAr?.trim() ||
    (q.modelAnswerAr && q.modelAnswerAr !== q.solutionStepsAr?.join(" ⇐ ") ? q.modelAnswerAr : "");
  const answerFixSuggestion =
    q.kind !== "mcq" && answerToAudit && q.solutionStepsAr && q.solutionStepsAr.length > 0
      ? detectEssayAnswerStepsMismatch({
          isMcq: false,
          isProofOnly: isProofOnlyPrompt,
          finalAnswerArabic: answerToAudit,
          solutionStepsArabic: q.solutionStepsAr,
        }) ?? undefined
      : undefined;
  if (answerFixSuggestion) {
    yellowReasons.push("تعارض بين الإجابة النهائية وآخر خطوة في الحل — اضغط «تصحيح تلقائي» بعد المراجعة.");
    category = category ?? "math_integrity";
  }

  // 6. فحص الجذور التكعيبية أو الفترات المغلقة المحذوفة أثناء النسخ (تحذير غير مانع للطباعة)
  const strippedWarnings = detectStrippedRootsOrIntervalsIssues(q);
  if (strippedWarnings.length > 0) {
    yellowReasons.push(...strippedWarnings);
    category = category ?? "math_integrity";
  }

  // 7. فحص التناقضات الرياضية في معطيات نص السؤال الصادر من NotebookLM
  const contradictionWarnings = detectPromptMathContradictions(q);
  if (contradictionWarnings.length > 0) {
    yellowReasons.push(...contradictionWarnings);
    category = category ?? "math_integrity";
  }

  const sectionLabelAr = resolveQuestionSectionLabelAr(q);
  if (redReasons.length > 0) {
    return {
      questionId: q.id,
      questionNumber: displayNum,
      ...(sectionLabelAr ? { sectionLabelAr } : {}),
      formIdx,
      formTitleAr,
      status: "red",
      category: category ?? "mcq_or_text",
      ...(canAutoZoomFigure ? { canAutoZoomFigure: true } : {}),
      ...(answerFixSuggestion ? { answerFixSuggestion } : {}),
      reasonsAr: [...redReasons, ...yellowReasons],
    };
  }
  if (yellowReasons.length > 0) {
    return {
      questionId: q.id,
      questionNumber: displayNum,
      ...(sectionLabelAr ? { sectionLabelAr } : {}),
      formIdx,
      formTitleAr,
      status: "yellow",
      category: category ?? "mcq_or_text",
      ...(canAutoZoomFigure ? { canAutoZoomFigure: true } : {}),
      ...(answerFixSuggestion ? { answerFixSuggestion } : {}),
      reasonsAr: yellowReasons,
    };
  }
  return null;
}

function isProtectedTheoryOrManualDrawQuestion(q: PrintableMathQuestionItem): boolean {
  const hasFigure = Boolean(q.geometryFigure || q.graphSpec || q.rawSvgMarkup);
  if (hasFigure || EXPLICIT_GIVEN_FIGURE_RE.test(q.promptAr || "")) return false;
  if (q.figureDiagnosticsAr && q.figureDiagnosticsAr.length > 0) return false;
  if (STUDENT_MANUAL_GRAPH_OR_DRAW_RE.test(q.promptAr || "")) return true;
  if (VISUAL_REF_CUES_RE.test(q.promptAr || "")) return false;
  return PROTECTED_NO_DIAGRAM_THEORY_RE.test(q.promptAr || "");
}

export function auditPrintableSheetQualityGate(params: {
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly auditMode?: QualityAuditMode;
}): SheetQualityGateReport {
  const auditMode: QualityAuditMode = params.auditMode ?? "print_sheet";
  const flaggedItems: QualityGateFlaggedItem[] = [];
  let totalQuestions = 0;
  let protectedTheoryCount = 0;

  const mergeDuplicatesIntoFlags = (
    list: readonly PrintableMathQuestionItem[],
    formIdx?: number,
    formTitleAr?: string
  ) => {
    const dupMap = detectSheetDuplicateQuestions(list);
    if (dupMap.size === 0) return;
    list.forEach((q, qIdx) => {
      const reason = dupMap.get(q.id);
      if (!reason) return;
      const existingIdx = flaggedItems.findIndex(
        (f) => f.questionId === q.id && f.formIdx === formIdx
      );
      if (existingIdx !== -1) {
        const cur = flaggedItems[existingIdx];
        flaggedItems[existingIdx] = {
          ...cur,
          reasonsAr: [...cur.reasonsAr, reason],
        };
      } else {
        const sectionLabelAr = resolveQuestionSectionLabelAr(q);
        flaggedItems.push({
          questionId: q.id,
          questionNumber: qIdx + 1,
          ...(sectionLabelAr ? { sectionLabelAr } : {}),
          formIdx,
          formTitleAr,
          status: "yellow",
          category: "duplicate_question",
          reasonsAr: [reason],
        });
      }
    });
  };

  if (params.forms && params.forms.length > 0) {
    params.forms.forEach((form, formIdx) => {
      const auditableQuestions = form.questions.filter((q) => !q.isLawsOnlyAnchor);
      auditableQuestions.forEach((q, qIdx) => {
        totalQuestions += 1;
        if (isProtectedTheoryOrManualDrawQuestion(q)) protectedTheoryCount += 1;
        const flagged = auditSinglePrintableQuestion(q, qIdx + 1, auditMode, formIdx, form.formTitleAr);
        if (flagged) flaggedItems.push(flagged);
      });
      mergeDuplicatesIntoFlags(auditableQuestions, formIdx, form.formTitleAr);
    });
    if (params.forms.length >= 2) {
      const crossDupMap = detectCrossFormDuplicateQuestions(params.forms);
      params.forms.forEach((form, formIdx) => {
        form.questions.forEach((q, qIdx) => {
          const reason = crossDupMap.get(`${formIdx}::${q.id}`);
          if (!reason) return;
          const existingIdx = flaggedItems.findIndex(
            (f) => f.questionId === q.id && f.formIdx === formIdx
          );
          if (existingIdx !== -1) {
            const cur = flaggedItems[existingIdx];
            if (!cur.reasonsAr.includes(reason)) {
              flaggedItems[existingIdx] = {
                ...cur,
                reasonsAr: [...cur.reasonsAr, reason],
              };
            }
          } else {
            const sectionLabelAr = resolveQuestionSectionLabelAr(q);
            flaggedItems.push({
              questionId: q.id,
              questionNumber: qIdx + 1,
              ...(sectionLabelAr ? { sectionLabelAr } : {}),
              formIdx,
              formTitleAr: form.formTitleAr,
              status: "yellow",
              category: "duplicate_question",
              reasonsAr: [reason],
            });
          }
        });
      });
    }
  } else {
    const list = (params.questions ?? []).filter((q) => !q.isLawsOnlyAnchor);
    list.forEach((q, qIdx) => {
      totalQuestions += 1;
      if (isProtectedTheoryOrManualDrawQuestion(q)) protectedTheoryCount += 1;
      const flagged = auditSinglePrintableQuestion(q, qIdx + 1, auditMode);
      if (flagged) flaggedItems.push(flagged);
    });
    mergeDuplicatesIntoFlags(list);
  }

  const redCount = flaggedItems.filter((f) => f.status === "red").length;
  const yellowCount = flaggedItems.filter((f) => f.status === "yellow").length;
  const greenCount = Math.max(0, totalQuestions - redCount - yellowCount);
  const overallStatus: QuestionQualityStatus =
    redCount > 0 ? "red" : yellowCount > 0 ? "yellow" : "green";

  const flatAllQuestions =
    params.forms && params.forms.length > 0
      ? params.forms.flatMap((f) => f.questions)
      : (params.questions ?? []);
  const topicCoverage = analyzePrintableSheetTopicCoverage(flatAllQuestions);

  return {
    overallStatus,
    totalQuestions,
    greenCount,
    yellowCount,
    redCount,
    protectedTheoryCount,
    flaggedItems,
    topicCoverage,
  };
}
