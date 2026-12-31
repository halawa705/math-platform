"use client";

/**
 * @file studio-exam-generator-tab.tsx
 * @description تبويب الاختبار التقييمي الرسمي والإلكتروني مع المعاينة الفورية للأسئلة ونشرها وطباعتها،
 * وضبط نسب التركيز للوحدات والدروس المختارة، وسطور إجابة المقالي حصراً دون MCQ.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 270 سطراً).
 */

import { useEffect, useState, useMemo } from "react";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import { getMathDifficultyLabelArSSOT, normalizeMathDifficultyLevelSSOT, type MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { loadPersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import { buildStandardDocumentTitleSSOT, loadActiveCurriculumUnitsSSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { buildOfficialExamNotebookLMPrompt } from "@math-pdf-core/prompts/official-exam-prompt-builder";
import { buildOnlineExamNotebookLMPrompt } from "@math-pdf-core/prompts/online-exam-prompt-builder";
import StudioExamUnitFocusWeightsCard from "./studio-exam-unit-focus-weights-card";
import { useStudioExamUnitFocusWeights } from "./use-studio-exam-unit-focus-weights";
import StudioEssayAnswerLinesStepper from "./studio-essay-answer-lines-stepper";
import StudioMcqExplanationCheckboxControl from "./studio-mcq-explanation-checkbox-control";
import { parseNotebookLMExamQuestionsToIR } from "@math-pdf-core/ingestion/notebooklm-exam-questions-parser";
import { convertQuestionAssessmentIRToPrintableItem, type PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { copyPromptAndOpenGradeNotebookLmSSOT, loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import { buildStudentExamShareUrlSSOT, publishOnlineExamSSOT, refreshPublishedExamsFromSupabaseSSOT } from "@/features/electronic-exams-hub/published-online-exams-store";
import { loadStudioExamSettingsSSOT, saveStudioExamSettingsSSOT, loadStudioGlobalContextSSOT, saveStudioGlobalContextSSOT } from "@/core/ssot/studio-state-persistence-ssot";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioNumberStepperField from "./studio-number-stepper-field";
import StudioCustomDirectivesCard from "./studio-custom-directives-card";
import { useGradeScopedCustomDirectives } from "./use-grade-scoped-custom-directives";
import StudioSingleStagePastePanel from "./studio-single-stage-paste-panel";
import StudioStickyPrimaryActionBar from "./studio-sticky-primary-action-bar";
import StudioExamOnlinePublishPanel, { type PublishedExamSummaryInfo } from "./studio-exam-online-publish-panel";
import StudioExamQuestionsInspectorCard from "./studio-exam-questions-inspector-card";
import StudioFigureDiagnosticsBanner, { type FigureDiagnosticRow } from "./studio-figure-diagnostics-banner";
import StudioExamFlowChoiceBanner from "./studio-exam-flow-choice-banner";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import StudioQualityGateSummaryCard from "./studio-quality-gate-summary-card";
import StudioDifficultyLevelScaleSelector from "./studio-difficulty-level-scale-selector";

export const MODULE_ID_STUDIO_EXAM_GENERATOR_TAB = "studio_exam_generator_tab" as const;

export interface StudioExamGeneratorTabProps {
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
  readonly onApplyExamTitleToSheet: (newTitle: string) => void;
  readonly onApplyParsedQuestionsToSheet?: (questions: readonly PrintableMathQuestionItem[]) => void;
  readonly onSyncQuestionsToSheet?: (questions: readonly PrintableMathQuestionItem[]) => void;
}

export default function StudioExamGeneratorTab({
  gradeId = "prep-3", gradeNameAr = "الصف الثالث الإعدادي", branchId = "plane_geometry",
  unitTitleAr = "", lessonTitle, branchNameAr,
  selectedUnitIds = [], selectedLessonIds = [], targetedScopeText, notationLanguage = "english",
  essayAnswerLinesCount, hasManualLinesLock = false, onChangeEssayAnswerLinesCount, onResetAutoEssayLines,
  onApplyExamTitleToSheet, onApplyParsedQuestionsToSheet, onSyncQuestionsToSheet,
}: StudioExamGeneratorTabProps) {
  const [initial] = useState(() => loadStudioExamSettingsSSOT());
  const [mcqCount, setMcqCount] = useState(initial.mcqCount);
  const [mcqEnabled, setMcqEnabled] = useState(initial.mcqEnabled);
  const [proofCount, setProofCount] = useState(initial.proofCount);
  const [proofEnabled, setProofEnabled] = useState(initial.proofEnabled);
  const [isOnlineMode, setIsOnlineMode] = useState(initial.isOnlineMode);
  const [difficulty, setDifficulty] = useState<MathDifficultyLevel>(() => normalizeMathDifficultyLevelSSOT(initial.difficulty));
  const persist = (p: Partial<ReturnType<typeof loadStudioExamSettingsSSOT>>) => saveStudioExamSettingsSSOT(p);
  const directives = useGradeScopedCustomDirectives({
    gradeId, initialDirectives: initial.customDirectives, initialDirectivesGradeId: initial.customDirectivesGradeId, onPersist: persist,
  });
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState(initial.savedReply || "");
  const [parsedQuestions, setParsedQuestions] = useState<readonly QuestionAssessmentIR[]>([]);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [publishMsg, setPublishMsg] = useState<string | null>(null);
  const [publishedInfo, setPublishedInfo] = useState<PublishedExamSummaryInfo | null>(null);
  const [diagRows, setDiagRows] = useState<readonly FigureDiagnosticRow[]>([]);
  const [focusRequest, setFocusRequest] = useState<{ readonly questionId: string; readonly nonce: number } | null>(null);

  // سطور إجابة المقالي الموحدة عالمياً
  const [localLines, setLocalLines] = useState<number>(() => loadStudioGlobalContextSSOT().essayAnswerLinesCount ?? 3);
  const [includeMcqExplanations, setIncludeMcqExplanations] = useState<boolean>(
    () => loadStudioGlobalContextSSOT().includeMcqExplanations ?? false
  );
  const essayAnswerLines = essayAnswerLinesCount ?? localLines;

  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveProof = proofEnabled ? proofCount : 0;
  const stage = gradeId.startsWith("prim") ? "primary" : gradeId.startsWith("sec") ? "secondary" : "preparatory";
  const allCurriculumUnits = useMemo(() => loadActiveCurriculumUnitsSSOT(gradeId), [gradeId]);
  const activeTermNumber: 1 | 2 = allCurriculumUnits[0]?.termNumber === 2 ? 2 : 1;

  const { activeSelectedUnits, weights, includeInPrompt, focusWeightItems, handleWeightsChange, handleToggleIncludeInPrompt } = useStudioExamUnitFocusWeights({
    allCurriculumUnits, selectedUnitIds, selectedLessonIds,
    initialWeights: initial.unitFocusWeights, initialIncludeInPrompt: initial.includeUnitFocusWeightsInPrompt ?? true,
    totalQuestionsCount: effectiveMcq + effectiveProof, onPersist: persist,
  });

  const handleEssayLinesChange = (cnt: number) => {
    setLocalLines(cnt);
    onChangeEssayAnswerLinesCount?.(cnt);
    saveStudioGlobalContextSSOT({ essayAnswerLinesCount: cnt });
    if (parsedQuestions.length > 0) onSyncQuestionsToSheet?.(parsedQuestions.map((q) => mapToPrintable(q, cnt)));
  };

  const mapToPrintable = (q: QuestionAssessmentIR, linesCount = essayAnswerLines): PrintableMathQuestionItem => {
    const item = convertQuestionAssessmentIRToPrintableItem(q, branchNameAr);
    const isMcq = q.patternKind === "mcq" || (item.mcqChoicesAr && item.mcqChoicesAr.length > 0);
    return {
      ...item,
      answerLinesCount: isMcq ? 0 : (typeof q.answerLinesCount === "number" && q.answerLinesCount > 0 ? q.answerLinesCount : linesCount),
    };
  };

  useEffect(() => {
    const baseCfg = {
      gradeId, gradeNameArabic: gradeNameAr, termNumber: activeTermNumber, branchId,
      units: allCurriculumUnits, selectedUnitIds, selectedLessonIds,
      targetedLessonTitlesArabic: [lessonTitle], targetedScopeArabic: targetedScopeText,
      unitFocusWeights: focusWeightItems, mcqQuestionsCount: effectiveMcq,
      totalMarks: Math.max(1, effectiveMcq + effectiveProof * 3), durationTextArabic: "ساعة ونصف",
      difficultyProfile: difficulty, notationLanguage, includeMcqExplanations, customDirectivesArabic: directives.effectiveDirectives,
    };
    setPrompt(
      isOnlineMode
        ? buildOnlineExamNotebookLMPrompt({ ...baseCfg, shortAnswerQuestionsCount: effectiveProof })
        : buildOfficialExamNotebookLMPrompt({ ...baseCfg, essayAndProofQuestionsCount: effectiveProof })
    );
  }, [gradeId, gradeNameAr, activeTermNumber, branchId, allCurriculumUnits, selectedUnitIds, selectedLessonIds, lessonTitle, targetedScopeText, focusWeightItems, effectiveMcq, effectiveProof, difficulty, isOnlineMode, notationLanguage, includeMcqExplanations, directives.effectiveDirectives]);

  const parseExamReply = (raw: string): readonly QuestionAssessmentIR[] => {
    if (!raw.trim()) return [];
    const numeralMode = loadPersistedPDFPrintSettingsSSOT().numeralMode ?? "western";
    return parseNotebookLMExamQuestionsToIR({
      rawText: raw, branchId, unitId: "exam-unit", lessonId: "exam-lesson",
      lessonTitleArabic: lessonTitle, gradeId, stage, notationLanguage, numeralMode,
    });
  };

  useEffect(() => {
    if (initial.savedReply?.trim()) {
      const extracted = parseExamReply(initial.savedReply);
      setParsedQuestions(extracted);
      setDiagRows(extracted.filter((q) => q.figureDiagnosticsAr?.length).map((q) => ({ questionNumber: q.displayOrderNumber, warnings: q.figureDiagnosticsAr! })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReplyChange = (raw: string) => {
    setNotice(null);
    setReply(raw);
    persist({ savedReply: raw });
    if (!raw.trim()) { setParsedQuestions([]); setDiagRows([]); return; }
    const extracted = parseExamReply(raw);
    setParsedQuestions(extracted);
    onSyncQuestionsToSheet?.(extracted.map((q) => mapToPrintable(q)));
    setDiagRows(extracted.filter((q) => q.figureDiagnosticsAr?.length).map((q) => ({ questionNumber: q.displayOrderNumber, warnings: q.figureDiagnosticsAr! })));
  };

  const handleUpdateQuestions = (nextQs: readonly QuestionAssessmentIR[]) => {
    setParsedQuestions(nextQs);
    onSyncQuestionsToSheet?.(nextQs.map((q) => mapToPrintable(q)));
  };

  const handleApplyAnswerFix = (questionId: string, suggestedAnswerAr: string) => {
    handleUpdateQuestions(
      parsedQuestions.map((q) => (q.questionId === questionId ? { ...q, finalCanonicalAnswerArabic: suggestedAnswerAr } : q))
    );
  };

  const handleApplyAllAnswerFixes = (
    fixes: ReadonlyArray<{ readonly questionId: string; readonly suggestedAnswerAr: string }>
  ) => {
    const fixMap = new Map(fixes.map((f) => [f.questionId, f.suggestedAnswerAr]));
    handleUpdateQuestions(
      parsedQuestions.map((q) =>
        fixMap.has(q.questionId) ? { ...q, finalCanonicalAnswerArabic: fixMap.get(q.questionId)! } : q
      )
    );
  };

  const getActiveQuestions = (): readonly QuestionAssessmentIR[] => {
    if (parsedQuestions.length > 0) return parsedQuestions;
    const fresh = parseExamReply(reply);
    if (fresh.length > 0) setParsedQuestions(fresh);
    return fresh;
  };

  const handleRender = () => {
    const qs = getActiveQuestions();
    if (qs.length === 0) { setNotice("⚠️ الصق رد NotebookLM أولاً ثم اضغط تصيير."); return; }
    setNotice(null);
    const activeScope = targetedScopeText || lessonTitle;
    const stdTitle = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText?.trim() ? "" : (unitTitleAr || branchNameAr),
      lessonTitleInput: activeScope,
      promptText: prompt,
      rawReplyText: reply,
      omitLessonOrder: true,
    });
    onApplyExamTitleToSheet(stdTitle.includes("اختبار") ? stdTitle : `اختبار — ${stdTitle}`);
    onApplyParsedQuestionsToSheet?.(qs.map((q) => mapToPrintable(q)));
  };

  const handlePublish = async (p: { customTitleAr: string; durationMinutes: number; availabilityDays: number; revealAnswers: boolean; includeEssayPhotoQuestions?: boolean }) => {
    const rawQs = getActiveQuestions();
    if (rawQs.length === 0) { setPublishMsg("⚠️ الصق رد NotebookLM أولاً ليتم استخراج الأسئلة."); return; }
    const numeralMode = loadPersistedPDFPrintSettingsSSOT().numeralMode ?? "western";
    const qs = rawQs.map((q) => ({ ...q, notationLanguage: q.notationLanguage ?? notationLanguage, numeralMode: q.numeralMode ?? numeralMode }));
    const finalTitle = p.customTitleAr.trim() || `اختبار — ${targetedScopeText || lessonTitle}`;
    const activeTerm: 1 | 2 = loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1;
    let examCode = publishedInfo?.examId;
    let excl: readonly number[] = [];

    try {
      const res = await fetch("/api/exams/publish", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examCode,
          gradeId,
          gradeNameArabic: gradeNameAr,
          titleAr: finalTitle,
          lessonTitleAr: (targetedScopeText || lessonTitle || "").trim(),
          unitTitleAr: (unitTitleAr || "").trim(),
          termNumber: activeTerm,
          durationMinutes: p.durationMinutes,
          availabilityDays: p.availabilityDays,
          revealAnswers: p.revealAnswers,
          includeEssayPhotoQuestions: Boolean(p.includeEssayPhotoQuestions),
          questions: qs,
        }),
      });
      const data = (await res.json()) as { success: boolean; examCode?: string; excludedQuestionNumbers?: readonly number[]; error?: string };
      if (!res.ok || !data.success || !data.examCode) {
        setPublishMsg(`⚠️ تعذر نشر الاختبار على الخادم: ${data.error || "تأكد من تسجيل الدخول والاتصال بالإنترنت."}`);
        return;
      }
      examCode = data.examCode;
      excl = data.excludedQuestionNumbers ?? [];
    } catch {
      setPublishMsg("⚠️ تعذر الاتصال بالخادم لنشر الاختبار — لم يُنشر للطلاب بعد، تحقق من الإنترنت وحاول مجدداً.");
      return;
    }
    const created = publishOnlineExamSSOT({
      examId: examCode, gradeId, gradeNameArabic: gradeNameAr, titleAr: finalTitle, termNumber: activeTerm,
      difficultyLevel: difficulty, durationMinutes: p.durationMinutes, availabilityDays: p.availabilityDays, questions: qs,
    });
    void refreshPublishedExamsFromSupabaseSSOT();
    const shareUrl = buildStudentExamShareUrlSSOT({ examId: created.examId, gradeId });
    setPublishedInfo({ examId: created.examId, gradeId, titleAr: finalTitle, shareUrl });
    const exclNote = excl.length > 0 ? ` ⚠️ استُبعدت الأسئلة (${excl.join("، ")}) لعدم قابليتها للتصحيح الآلي.` : "";
    setPublishMsg(`✓ تم نشر «${finalTitle}» (${created.questions.length} سؤالاً) لطلاب ${gradeNameAr} لمدة ${p.availabilityDays} يوم.${exclNote}`);
  };

  const examQualityReport = useMemo(
    () =>
      auditPrintableSheetQualityGate({
        questions: parsedQuestions.map((q) => mapToPrintable(q)),
        auditMode: isOnlineMode ? "online_exam" : "print_sheet",
      }),
    [parsedQuestions, isOnlineMode, essayAnswerLines, branchNameAr]
  );

  const summaryAr = `${effectiveMcq} اختر • ${effectiveProof} ${isOnlineMode ? "إجابة قصيرة" : "مقالي"} • ${getMathDifficultyLabelArSSOT(difficulty)}`;

  return (
    <div className="space-y-3">
      <StudioCollapsibleSectionCard icon="hash" titleAr="أعداد الأسئلة ومستوى الصعوبة" summaryAr={summaryAr}>
        <div className="space-y-2.5 pt-2">
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-slate-800/70 text-xs font-black text-[var(--brand-primary)] cursor-pointer">
            <span>⚡ اختبار إلكتروني (تصحيح آلي)</span>
            <input type="checkbox" checked={isOnlineMode} onChange={(e) => { setIsOnlineMode(e.target.checked); persist({ isOnlineMode: e.target.checked }); }} className="w-4 h-4 accent-[var(--brand-primary)]" />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <StudioNumberStepperField labelAr="أسئلة اختر" value={mcqCount} min={0} max={40} enabled={mcqEnabled} onToggleEnabled={(v) => { setMcqEnabled(v); persist({ mcqEnabled: v }); }} onChange={(v) => { setMcqCount(v); persist({ mcqCount: v }); }} />
            <StudioNumberStepperField labelAr={isOnlineMode ? "أسئلة إجابة قصيرة" : "مقالي وبرهان"} value={proofCount} min={0} max={25} enabled={proofEnabled} onToggleEnabled={(v) => { setProofEnabled(v); persist({ proofEnabled: v }); }} onChange={(v) => { setProofCount(v); persist({ proofCount: v }); }} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch">
            {!isOnlineMode && (
              <StudioEssayAnswerLinesStepper value={essayAnswerLines} isAutoMode={!hasManualLinesLock} onResetAuto={onResetAutoEssayLines} onChange={handleEssayLinesChange} compact />
            )}
            <StudioMcqExplanationCheckboxControl
              checked={includeMcqExplanations}
              onChange={(checked) => {
                setIncludeMcqExplanations(checked);
                saveStudioGlobalContextSSOT({ includeMcqExplanations: checked });
              }}
              compact
            />
          </div>
          <div className="pt-1 border-t border-[var(--border-hairline)]">
            <StudioDifficultyLevelScaleSelector value={difficulty} onChange={(d) => { setDifficulty(d); persist({ difficulty: d }); }} />
          </div>
        </div>
      </StudioCollapsibleSectionCard>

      <StudioExamUnitFocusWeightsCard selectedUnits={activeSelectedUnits} totalQuestionsCount={effectiveMcq + effectiveProof} weights={weights} onChangeWeights={handleWeightsChange} includeInPrompt={includeInPrompt} onToggleIncludeInPrompt={handleToggleIncludeInPrompt} selectedLessonIds={selectedLessonIds} />
      <StudioCustomDirectivesCard customDirectives={directives.rawDirectives} totalPromptLength={prompt.length} isPausedForDifferentGrade={directives.isPausedForDifferentGrade} pausedFromGradeNameAr={directives.pausedFromGradeNameAr} onChangeDirectives={directives.handleChangeDirectives} onActivateForCurrentGrade={directives.handleActivateForCurrentGrade} onClearDirectives={directives.handleClearDirectives} />
      <StudioSingleStagePastePanel stageTitleAr={`اختبار تقييمي — ${targetedScopeText || lessonTitle}`} stageHintAr="انسخ البرومبت، ثم الصق رد NotebookLM لمعاينة الأسئلة وتعديلها وطباعتها أو نشرها أونلاين." promptText={prompt} onChangePrompt={setPrompt} onCopyPromptAndOpenNotebook={() => { copyPromptAndOpenGradeNotebookLmSSOT(prompt, gradeId); setCopied(true); setTimeout(() => setCopied(false), 3000); }} isPromptCopied={copied} replyValue={reply} onChangeReply={handleReplyChange} replyPlaceholderAr="الصق رد أسئلة الاختبار هنا..." />
      <StudioExamFlowChoiceBanner questionsCount={parsedQuestions.length} onRenderPdf={handleRender} />
      <StudioFigureDiagnosticsBanner rows={diagRows} />
      {parsedQuestions.length > 0 && (
        <StudioQualityGateSummaryCard report={examQualityReport} onJumpToQuestion={(questionId) => setFocusRequest({ questionId, nonce: Date.now() })} onApplyAnswerFix={handleApplyAnswerFix} onApplyAllAnswerFixes={handleApplyAllAnswerFixes} />
      )}
      <StudioExamQuestionsInspectorCard questions={parsedQuestions} gradeId={gradeId} focusedQuestionId={focusRequest?.questionId} focusNonce={focusRequest?.nonce} onChangeQuestions={handleUpdateQuestions} />
      <div id="online-publish-section">
        <StudioExamOnlinePublishPanel
          gradeNameAr={gradeNameAr} defaultTitleAr={`اختبار — ${unitTitleAr ? `${unitTitleAr} — ` : ""}${lessonTitle}`}
          statusMessageAr={publishMsg} publishedExamInfo={publishedInfo} redErrorsCount={examQualityReport.redCount}
          answerMismatchesCount={examQualityReport.flaggedItems.filter((i) => Boolean(i.answerFixSuggestion)).length}
          onPublish={handlePublish}
        />
      </div>
      <StudioStickyPrimaryActionBar primaryLabelAr="📄 تصيير الاختبار كـ PDF ومعاينته" onPrimary={handleRender} noticeAr={notice} />
    </div>
  );
}
