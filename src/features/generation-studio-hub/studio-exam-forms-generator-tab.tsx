"use client";

/**
 * @file studio-exam-forms-generator-tab.tsx
 * @description تبويب توليد النماذج الامتحانية المتعددة بالاعتماد المباشر على النطاق العلوي المحدد،
 * مع اختيارات نوع النماذج وأعدادها والصعوبة (موحدة أو متدرجة) وربط محرك الصفحتين والرسوم الهندسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 245 سطراً).
 */

import { useEffect, useState, useMemo } from "react";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import { getMathDifficultyLabelArSSOT, normalizeMathDifficultyLevelSSOT, type MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { loadPersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import { buildStandardDocumentTitleSSOT, loadActiveCurriculumUnitsSSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { buildExamFormsNotebookLMPrompt } from "@math-pdf-core/prompts/exam-forms-notebooklm-prompt-builder";
import { parseNotebookLMExamForms, type ParsedExamFormBlock } from "@math-pdf-core/ingestion/notebooklm-exam-forms-parser";
import { convertQuestionAssessmentIRToPrintableItem, type PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { copyPromptAndOpenGradeNotebookLmSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  loadStudioExamFormsSettingsSSOT, saveStudioExamFormsSettingsSSOT,
  loadStudioGlobalContextSSOT, saveStudioGlobalContextSSOT,
  type ExamFormsProgressionMode, type ExamFormsScopeKind,
} from "@/core/ssot/studio-state-persistence-ssot";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioExamFormsScopeCard from "./studio-exam-forms-scope-card";
import StudioNumberStepperField from "./studio-number-stepper-field";
import StudioEssayAnswerLinesStepper from "./studio-essay-answer-lines-stepper";
import StudioMcqExplanationCheckboxControl from "./studio-mcq-explanation-checkbox-control";
import StudioExamUnitFocusWeightsCard from "./studio-exam-unit-focus-weights-card";
import { useStudioExamUnitFocusWeights } from "./use-studio-exam-unit-focus-weights";
import StudioCustomDirectivesCard from "./studio-custom-directives-card";
import { useGradeScopedCustomDirectives } from "./use-grade-scoped-custom-directives";
import StudioSingleStagePastePanel from "./studio-single-stage-paste-panel";
import StudioStickyPrimaryActionBar from "./studio-sticky-primary-action-bar";
import StudioExamQuestionsInspectorCard from "./studio-exam-questions-inspector-card";
import StudioFigureDiagnosticsBanner, { type FigureDiagnosticRow } from "./studio-figure-diagnostics-banner";
import StudioExamFormsDifficultyAndProgressionSelector from "./studio-exam-forms-difficulty-and-progression-selector";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import StudioQualityGateSummaryCard from "./studio-quality-gate-summary-card";

export const MODULE_ID_STUDIO_EXAM_FORMS_GENERATOR_TAB = "studio_exam_forms_generator_tab" as const;

export interface StudioExamFormsGeneratorTabProps {
  readonly gradeId?: string;
  readonly gradeNameAr?: string;
  readonly branchId?: MathBranchId;
  readonly unitTitleAr?: string;
  readonly lessonTitle: string;
  readonly branchNameAr: string;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedScopeText?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly essayAnswerLinesCount?: number;
  readonly hasManualLinesLock?: boolean;
  readonly onChangeEssayAnswerLinesCount?: (cnt: number) => void;
  readonly onResetAutoEssayLines?: () => void;
  readonly onSelectAllCurriculum?: () => void;
  readonly onApplyFormsTitleToSheet: (newTitle: string) => void;
  readonly onApplyParsedQuestionsToSheet?: (questions: readonly PrintableMathQuestionItem[]) => void;
  readonly onApplyExamFormsToSheet?: (forms: readonly PrintableExamFormGroup[]) => void;
}

export default function StudioExamFormsGeneratorTab({
  gradeId = "prep-3",
  gradeNameAr = "الصف الثالث الإعدادي",
  branchId = "plane_geometry",
  unitTitleAr = "",
  lessonTitle,
  branchNameAr,
  selectedUnitIds = [],
  selectedLessonIds = [],
  targetedScopeText,
  notationLanguage = "english",
  essayAnswerLinesCount,
  hasManualLinesLock = false,
  onChangeEssayAnswerLinesCount,
  onResetAutoEssayLines,
  onSelectAllCurriculum,
  onApplyFormsTitleToSheet,
  onApplyParsedQuestionsToSheet,
  onApplyExamFormsToSheet,
}: StudioExamFormsGeneratorTabProps) {
  const [initial] = useState(() => loadStudioExamFormsSettingsSSOT());
  const [formsCount, setFormsCount] = useState(initial.formsCount);
  const [scopeKind, setScopeKind] = useState<ExamFormsScopeKind>(initial.scopeKind);
  const [mcqCount, setMcqCount] = useState(initial.mcqCount);
  const [mcqEnabled, setMcqEnabled] = useState(initial.mcqEnabled);
  const [proofCount, setProofCount] = useState(initial.proofCount);
  const [proofEnabled, setProofEnabled] = useState(initial.proofEnabled);
  const [difficulty, setDifficulty] = useState<MathDifficultyLevel>(() => normalizeMathDifficultyLevelSSOT(initial.difficulty));
  const [progressionMode, setProgressionMode] = useState<ExamFormsProgressionMode>(initial.progressionMode ?? "uniform_equivalent");
  const persist = (p: Partial<ReturnType<typeof loadStudioExamFormsSettingsSSOT>>) => saveStudioExamFormsSettingsSSOT(p);
  const directives = useGradeScopedCustomDirectives({
    gradeId, initialDirectives: initial.customDirectives, initialDirectivesGradeId: initial.customDirectivesGradeId, onPersist: persist,
  });
  const [localLines, setLocalLines] = useState<number>(() => loadStudioGlobalContextSSOT().essayAnswerLinesCount ?? 2);
  const [includeMcqExplanations, setIncludeMcqExplanations] = useState<boolean>(
    () => loadStudioGlobalContextSSOT().includeMcqExplanations ?? false
  );
  const effectiveEssayLines = essayAnswerLinesCount ?? localLines;

  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState(initial.savedReply || "");
  const [parsedForms, setParsedForms] = useState<readonly ParsedExamFormBlock[]>([]);
  const [selectedInspectorFormIndex, setSelectedInspectorFormIndex] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [diagRows, setDiagRows] = useState<readonly FigureDiagnosticRow[]>([]);
  const [focusRequest, setFocusRequest] = useState<{ readonly questionId: string; readonly nonce: number } | null>(null);
  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveProof = proofEnabled ? proofCount : 0;
  const totalMarksPerForm = Math.max(1, effectiveMcq + effectiveProof * 3);
  const stage = gradeId.startsWith("prim") ? "primary" : gradeId.startsWith("sec") ? "secondary" : "preparatory";

  const allCurriculumUnits = useMemo(() => loadActiveCurriculumUnitsSSOT(gradeId), [gradeId]);
  const activeTermNumber: 1 | 2 = allCurriculumUnits[0]?.termNumber === 2 ? 2 : 1;
  const {
    activeSelectedUnits, weights, includeInPrompt, focusWeightItems,
    handleWeightsChange, handleToggleIncludeInPrompt,
  } = useStudioExamUnitFocusWeights({
    allCurriculumUnits, selectedUnitIds, selectedLessonIds,
    initialWeights: initial.unitFocusWeights,
    initialIncludeInPrompt: initial.includeUnitFocusWeightsInPrompt ?? false,
    totalQuestionsCount: effectiveMcq + effectiveProof,
    onPersist: persist,
  });

  const activeScopeDesc = scopeKind === "end_of_term"
    ? (targetedScopeText?.trim() || "كامل وحدات ودروس المنهج المقرر")
    : (targetedScopeText?.trim() || unitTitleAr || lessonTitle || "الوحدات والدروس المقررة");

  useEffect(() => {
    setPrompt(
      buildExamFormsNotebookLMPrompt({
        gradeId, gradeNameArabic: gradeNameAr, termNumber: activeTermNumber, branchId, scopeKind,
        scopeDescriptionArabic: activeScopeDesc, units: allCurriculumUnits,
        selectedUnitIds, selectedLessonIds, unitFocusWeights: focusWeightItems,
        formsCount, mcqQuestionsCount: effectiveMcq, essayAndProofQuestionsCount: effectiveProof,
        totalMarksPerForm, durationTextArabic: "ساعة ونصف", difficultyProfile: difficulty,
        progressionMode, notationLanguage, includeMcqExplanations, customDirectivesArabic: directives.effectiveDirectives,
      })
    );
  }, [gradeId, gradeNameAr, activeTermNumber, branchId, scopeKind, activeScopeDesc, allCurriculumUnits, selectedUnitIds, selectedLessonIds, focusWeightItems, formsCount, effectiveMcq, effectiveProof, totalMarksPerForm, difficulty, progressionMode, notationLanguage, includeMcqExplanations, directives.effectiveDirectives]);

  const refreshDiagnostics = (forms: readonly ParsedExamFormBlock[]) => {
    const rows: FigureDiagnosticRow[] = [];
    for (const f of forms) {
      for (const q of f.questions) {
        if (q.figureDiagnosticsAr?.length) {
          rows.push({ questionNumber: q.displayOrderNumber, warnings: q.figureDiagnosticsAr.map((w) => `[${f.formTitleAr}] ${w}`) });
        }
      }
    }
    setDiagRows(rows);
  };

  const parseFormsReply = (raw: string): readonly ParsedExamFormBlock[] => {
    if (!raw.trim()) return [];
    const numeralMode = loadPersistedPDFPrintSettingsSSOT().numeralMode ?? "western";
    return parseNotebookLMExamForms({
      rawText: raw, branchId, unitId: "forms-unit", lessonId: "forms-lesson",
      lessonTitleArabic: activeScopeDesc, expectedFormsCount: formsCount,
      gradeId, stage, notationLanguage, numeralMode,
    });
  };

  useEffect(() => {
    if (initial.savedReply?.trim()) {
      const forms = parseFormsReply(initial.savedReply);
      setParsedForms(forms);
      refreshDiagnostics(forms);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReplyChange = (raw: string) => {
    setNotice(null);
    setReply(raw);
    persist({ savedReply: raw });
    if (!raw.trim()) { setParsedForms([]); setDiagRows([]); return; }
    const forms = parseFormsReply(raw);
    setParsedForms(forms);
    refreshDiagnostics(forms);
  };

  const activeInspectorQuestions = useMemo(() => {
    if (parsedForms.length === 0) return [];
    return (parsedForms[selectedInspectorFormIndex] || parsedForms[0])?.questions ?? [];
  }, [parsedForms, selectedInspectorFormIndex]);

  const activeFormQualityReport = useMemo(
    () => auditPrintableSheetQualityGate({
      questions: activeInspectorQuestions.map((q) => convertQuestionAssessmentIRToPrintableItem(q, branchNameAr)),
      auditMode: "print_sheet",
    }),
    [activeInspectorQuestions, branchNameAr]
  );

  const handleUpdateInspectorQuestions = (updated: readonly QuestionAssessmentIR[]) => {
    const nextForms = parsedForms.map((f, idx) => (idx === selectedInspectorFormIndex ? { ...f, questions: updated } : f));
    setParsedForms(nextForms);
    refreshDiagnostics(nextForms);
  };

  const handleApplyAnswerFix = (questionId: string, suggestedAnswerAr: string) => {
    const updated = activeInspectorQuestions.map((q) =>
      q.questionId === questionId ? { ...q, finalCanonicalAnswerArabic: suggestedAnswerAr } : q
    );
    handleUpdateInspectorQuestions(updated);
  };

  const handleApplyAllAnswerFixes = (fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string }>) => {
    const fixMap = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
    handleUpdateInspectorQuestions(activeInspectorQuestions.map((q) => (fixMap.has(q.questionId) ? { ...q, finalCanonicalAnswerArabic: fixMap.get(q.questionId)! } : q)));
  };

  const handleRender = () => {
    let activeForms = parsedForms;
    if (activeForms.length === 0 && reply.trim()) {
      activeForms = parseFormsReply(reply);
      setParsedForms(activeForms);
      refreshDiagnostics(activeForms);
    }
    if (activeForms.length === 0 || activeForms.every((f) => f.questions.length === 0)) {
      setNotice("⚠️ الصق رد NotebookLM أولاً ثم اضغط تصيير.");
      return;
    }
    setNotice(null);
    const scopeTitle = scopeKind === "end_of_term" ? "اختبار نهاية الترم" : scopeKind === "monthly_exam" ? "اختبار شهر" : "مراجعة تدريبية";
    const baseStdTitle = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText?.trim() ? "" : (unitTitleAr || branchNameAr),
      lessonTitleInput: activeScopeDesc,
      promptText: prompt,
      rawReplyText: reply,
      omitLessonOrder: true,
    });
    const finalBaseTitle = `${scopeTitle} — ${baseStdTitle}`;
    const printableForms: PrintableExamFormGroup[] = activeForms.map((f) => ({
      formId: f.formId, formIndex: f.formIndex, formLetterAr: f.formLetterAr, formTitleAr: f.formTitleAr,
      fullDocumentTitleAr: `${finalBaseTitle} — ${f.formTitleAr}`,
      questions: f.questions.map((q) => {
        const item = convertQuestionAssessmentIRToPrintableItem(q, branchNameAr);
        const isMcq = q.patternKind === "mcq" || (item.mcqChoicesAr && item.mcqChoicesAr.length > 0);
        return {
          ...item,
          answerLinesCount: isMcq ? 0 : (typeof q.answerLinesCount === "number" && q.answerLinesCount > 0 ? q.answerLinesCount : effectiveEssayLines),
        };
      }),
    }));
    onApplyFormsTitleToSheet(finalBaseTitle);
    onApplyParsedQuestionsToSheet?.(printableForms.flatMap((f) => f.questions));
    onApplyExamFormsToSheet?.(printableForms);
  };

  const summaryAr = `${formsCount} نماذج • ${effectiveMcq} اختر + ${effectiveProof} مقالي • ${getMathDifficultyLabelArSSOT(difficulty)} • ${progressionMode === "progressive_escalating" ? "متدرج" : "متكافئ"}`;

  return (
    <div className="space-y-3">
      <StudioCollapsibleSectionCard icon="settings" titleAr="إعدادات النماذج وأعداد الأسئلة والصعوبة" summaryAr={summaryAr}>
        <div className="space-y-2.5 pt-2">
          <StudioExamFormsScopeCard scopeKind={scopeKind} activeScopeSummaryAr={activeScopeDesc} onSelectScopeKind={(k) => { setScopeKind(k); persist({ scopeKind: k }); if (k === "end_of_term") onSelectAllCurriculum?.(); }} />
          <div className="grid grid-cols-3 gap-2">
            <StudioNumberStepperField labelAr="عدد النماذج" value={formsCount} min={1} max={999} onChange={(v) => { setFormsCount(v); persist({ formsCount: v }); }} />
            <StudioNumberStepperField labelAr="اختر لكل نموذج" value={mcqCount} min={0} max={999} enabled={mcqEnabled} onToggleEnabled={(v) => { setMcqEnabled(v); persist({ mcqEnabled: v }); }} onChange={(v) => { setMcqCount(v); persist({ mcqCount: v }); }} />
            <StudioNumberStepperField labelAr="مقالي لكل نموذج" value={proofCount} min={0} max={999} enabled={proofEnabled} onToggleEnabled={(v) => { setProofEnabled(v); persist({ proofEnabled: v }); }} onChange={(v) => { setProofCount(v); persist({ proofCount: v }); }} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch">
            <StudioEssayAnswerLinesStepper value={effectiveEssayLines} isAutoMode={!hasManualLinesLock} onResetAuto={onResetAutoEssayLines} onChange={(cnt) => { setLocalLines(cnt); onChangeEssayAnswerLinesCount?.(cnt); saveStudioGlobalContextSSOT({ essayAnswerLinesCount: cnt }); }} compact />
            <StudioMcqExplanationCheckboxControl
              checked={includeMcqExplanations}
              onChange={(checked) => {
                setIncludeMcqExplanations(checked);
                saveStudioGlobalContextSSOT({ includeMcqExplanations: checked });
              }}
              compact
            />
          </div>
          <StudioExamFormsDifficultyAndProgressionSelector formsCount={formsCount} difficulty={difficulty} progressionMode={progressionMode} onChangeDifficulty={(d) => { setDifficulty(d); persist({ difficulty: d }); }} onChangeProgressionMode={(m) => { setProgressionMode(m); persist({ progressionMode: m }); }} />
        </div>
      </StudioCollapsibleSectionCard>

      <StudioExamUnitFocusWeightsCard selectedUnits={activeSelectedUnits} totalQuestionsCount={effectiveMcq + effectiveProof} weights={weights} onChangeWeights={handleWeightsChange} includeInPrompt={includeInPrompt} onToggleIncludeInPrompt={handleToggleIncludeInPrompt} selectedLessonIds={selectedLessonIds} />
      <StudioCustomDirectivesCard customDirectives={directives.rawDirectives} totalPromptLength={prompt.length} isPausedForDifferentGrade={directives.isPausedForDifferentGrade} pausedFromGradeNameAr={directives.pausedFromGradeNameAr} onChangeDirectives={directives.handleChangeDirectives} onActivateForCurrentGrade={directives.handleActivateForCurrentGrade} onClearDirectives={directives.handleClearDirectives} />
      <StudioSingleStagePastePanel stageTitleAr={`نماذج امتحانية (${formsCount} نماذج)`} stageHintAr="انسخ البرومبت وافتحه في NotebookLM، ثم الصق الرد لمعاينة كل نموذج في صفحتين A4 وطباعته." promptText={prompt} onChangePrompt={setPrompt} onCopyPromptAndOpenNotebook={() => { copyPromptAndOpenGradeNotebookLmSSOT(prompt, gradeId); setCopied(true); setTimeout(() => setCopied(false), 3000); }} isPromptCopied={copied} replyValue={reply} onChangeReply={handleReplyChange} replyPlaceholderAr="الصق رد النماذج المستخرجة من NotebookLM هنا..." />
      <StudioFigureDiagnosticsBanner rows={diagRows} />

      {parsedForms.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-black px-2 text-slate-700 dark:text-slate-300 shrink-0">معاينة النموذج:</span>
            {parsedForms.map((f, idx) => {
              const hasIssue = f.questions.length === 0 || f.questions.some((q) => Boolean(q.figureDiagnosticsAr?.length));
              return (
                <button key={f.formId} type="button" onClick={() => setSelectedInspectorFormIndex(idx)} className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer transition-all flex items-center gap-1.5 ${selectedInspectorFormIndex === idx ? "bg-[var(--bg-surface)] text-[var(--brand-primary)]  shadow-sm" : "text-slate-600 dark:text-slate-400"}`}>
                  {hasIssue && <span className={`w-2 h-2 rounded-full ${f.questions.length === 0 ? "bg-rose-500" : "bg-amber-500"}`} />}
                  <span>{f.formTitleAr} ({f.questions.length} سؤالاً)</span>
                </button>
              );
            })}
          </div>
          <StudioQualityGateSummaryCard report={activeFormQualityReport} onJumpToQuestion={(questionId) => setFocusRequest({ questionId, nonce: Date.now() })} onApplyAnswerFix={handleApplyAnswerFix} onApplyAllAnswerFixes={handleApplyAllAnswerFixes} />
          <StudioExamQuestionsInspectorCard questions={activeInspectorQuestions} gradeId={gradeId} focusedQuestionId={focusRequest?.questionId} focusNonce={focusRequest?.nonce} onChangeQuestions={handleUpdateInspectorQuestions} />
        </div>
      )}

      <StudioStickyPrimaryActionBar primaryLabelAr="📄 تصيير النماذج كـ PDF ومعاينتها" onPrimary={handleRender} noticeAr={notice} />
    </div>
  );
}
