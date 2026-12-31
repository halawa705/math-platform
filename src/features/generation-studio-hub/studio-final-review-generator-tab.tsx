"use client";

/**
 * @file studio-final-review-generator-tab.tsx
 * @description تبويب المراجعة النهائية والشهرية مع استرجاع وحفظ الحالة وتوجيهات المعلم الخاصة وتخصيص نوع وعدد الأسئلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 190 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import {
  getMathDifficultyLabelArSSOT,
  normalizeMathDifficultyLevelSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import { buildStandardDocumentTitleSSOT, type CurriculumUnitNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { getDefaultNumeralAndNotationForGradeSSOT, type MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { loadPersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import {
  buildFinalReviewNotebookLMPrompt,
  extractCompactMcqFingerprintsFromReviewStage1Reply,
  extractEssayQuestionsFromReviewStage2Reply,
  type FinalReviewScopeKind,
  type FinalReviewStageNumber,
} from "@math-pdf-core/prompts/final-review-prompt-builder";
import { mergeFinalReviewThreeStagesToPrintableItems } from "@math-pdf-core/ingestion/notebooklm-final-review-parser";
import { auditFinalReviewStagesQuality } from "@math-pdf-core/ingestion/review-stages-quality-auditor";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { copyPromptAndOpenGradeNotebookLmSSOT, loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  loadStudioReviewSettingsSSOT,
  saveStudioReviewSettingsSSOT,
  loadStudioGlobalContextSSOT,
  saveStudioGlobalContextSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioNumberStepperField from "./studio-number-stepper-field";
import StudioEssayAnswerLinesStepper from "./studio-essay-answer-lines-stepper";
import StudioMcqExplanationCheckboxControl from "./studio-mcq-explanation-checkbox-control";
import StudioCustomDirectivesCard from "./studio-custom-directives-card";
import { useGradeScopedCustomDirectives } from "./use-grade-scoped-custom-directives";
import StudioStageStepperPills from "./studio-stage-stepper-pills";
import StudioSingleStagePastePanel from "./studio-single-stage-paste-panel";
import StudioStickyPrimaryActionBar from "./studio-sticky-primary-action-bar";
import StudioFigureDiagnosticsBanner, { type FigureDiagnosticRow } from "./studio-figure-diagnostics-banner";
import StudioReviewStagesQualityBanner from "./studio-review-stages-quality-banner";
import StudioDifficultyLevelScaleSelector from "./studio-difficulty-level-scale-selector";
import { useDebouncedValue } from "./use-debounced-value";

export const MODULE_ID_STUDIO_FINAL_REVIEW_GENERATOR_TAB = "studio_final_review_generator_tab" as const;

export interface StudioFinalReviewGeneratorTabProps {
  readonly gradeId?: string;
  readonly gradeNameAr?: string;
  readonly branchId?: MathBranchId;
  readonly activeTerm?: 1 | 2;
  readonly notationLanguage?: MathNotationLanguage;
  readonly unitTitleAr?: string;
  readonly branchNameAr: string;
  readonly units?: readonly CurriculumUnitNode[];
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedScopeText?: string;
  readonly essayAnswerLinesCount?: number;
  readonly onChangeEssayAnswerLinesCount?: (cnt: number) => void;
  readonly onChangeReviewScope?: (scope: FinalReviewScopeKind) => void;
  readonly onApplyReviewTitleToSheet: (newTitle: string) => void;
  readonly onApplyParsedQuestionsToSheet?: (questions: readonly PrintableMathQuestionItem[]) => void;
}

const STAGE_COPY = {
  1: { short: "أسئلة اختر", title: "المرحلة ١ — أسئلة الاختيار من متعدد وإجابتها", hint: "كل سؤال بأربعة بدائل والإجابة الصحيحة تحته مباشرة.", placeholder: "الصق رد المرحلة ١ هنا..." },
  2: { short: "الأسئلة المقالية", title: "المرحلة ٢ — الأسئلة المقالية والبرهان", hint: "نصوص المسائل فقط بدون حلول لضمان عدم بتر الرد.", placeholder: "الصق رد المرحلة ٢ هنا..." },
  3: { short: "إجابات المقالي", title: "المرحلة ٣ (اختيارية) — إجابات الأسئلة المقالية", hint: "تقرأ مسائل المرحلة ٢ وتكتب حلها النموذجي بالخطوات.", placeholder: "الصق رد المرحلة ٣ هنا..." },
} as const;

export default function StudioFinalReviewGeneratorTab({
  gradeId = "prep-3", gradeNameAr = "الصف الثالث الإعدادي", branchId = "plane_geometry",
  activeTerm, notationLanguage,
  unitTitleAr = "جميع وحدات المنهج", branchNameAr,
  units = [], selectedUnitIds = [], selectedLessonIds = [],
  targetedScopeText,
  essayAnswerLinesCount, onChangeEssayAnswerLinesCount,
  onChangeReviewScope,
  onApplyReviewTitleToSheet, onApplyParsedQuestionsToSheet,
}: StudioFinalReviewGeneratorTabProps) {
  const [initial] = useState(() => loadStudioReviewSettingsSSOT());
  const [scope, setScope] = useState<FinalReviewScopeKind>(initial.scope);
  const [activeStage, setActiveStage] = useState<FinalReviewStageNumber>(initial.activeStage);
  const [mcqCount, setMcqCount] = useState(initial.mcqCount);
  const [mcqEnabled, setMcqEnabled] = useState(initial.mcqEnabled);
  const [essayCount, setEssayCount] = useState(initial.essayCount);
  const [essayEnabled, setEssayEnabled] = useState(initial.essayEnabled);
  const [difficulty, setDifficulty] = useState<MathDifficultyLevel>(() =>
    normalizeMathDifficultyLevelSSOT(initial.difficulty)
  );
  const [localLines, setLocalLines] = useState<number>(() => loadStudioGlobalContextSSOT().essayAnswerLinesCount ?? 3);
  const [includeMcqExplanations, setIncludeMcqExplanations] = useState<boolean>(
    () => loadStudioGlobalContextSSOT().includeMcqExplanations ?? false
  );
  const essayAnswerLines = essayAnswerLinesCount ?? localLines;
  const persist = (p: Partial<ReturnType<typeof loadStudioReviewSettingsSSOT>>) => saveStudioReviewSettingsSSOT(p);
  const directives = useGradeScopedCustomDirectives({
    gradeId, initialDirectives: initial.customDirectives, initialDirectivesGradeId: initial.customDirectivesGradeId, onPersist: persist,
  });
  const [prompt, setPrompt] = useState("");
  const [replies, setReplies] = useState<Record<FinalReviewStageNumber, string>>(() => ({
    1: initial.savedReplies?.[1] || "",
    2: initial.savedReplies?.[2] || "",
    3: initial.savedReplies?.[3] || "",
  }));
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [diagRows, setDiagRows] = useState<readonly FigureDiagnosticRow[]>([]);

  const debouncedReplies = useDebouncedValue(replies, 450);
  const debouncedDirectives = useDebouncedValue(directives.effectiveDirectives, 350);
  const stage1Fingerprints = useMemo(() => extractCompactMcqFingerprintsFromReviewStage1Reply(debouncedReplies[1]), [debouncedReplies]);
  const essays = useMemo(() => extractEssayQuestionsFromReviewStage2Reply(debouncedReplies[2]), [debouncedReplies]);

  useEffect(() => {
    persist({ savedReplies: debouncedReplies });
  }, [debouncedReplies]);

  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveEssay = essayEnabled ? essayCount : 0;

  const qualityReport = useMemo(
    () =>
      auditFinalReviewStagesQuality({
        stage1Raw: debouncedReplies[1],
        stage2Raw: debouncedReplies[2],
        stage3Raw: debouncedReplies[3],
        expectedMcqCount: effectiveMcq,
        expectedEssayCount: effectiveEssay,
        branchId,
        branchNameAr,
        titleArabic:
          scope === "final_exam_night_capsule"
            ? "المراجعة النهائية الشاملة"
            : "مراجعة اختبار الشهر",
        gradeId,
      }),
    [debouncedReplies, effectiveMcq, effectiveEssay, branchId, branchNameAr, scope, gradeId]
  );

  useEffect(() => {
    const resolvedTerm: 1 | 2 = activeTerm ?? (loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
    setPrompt(
      buildFinalReviewNotebookLMPrompt({
        reviewScope: scope, stageNumber: activeStage, gradeId, gradeNameArabic: gradeNameAr, termNumber: resolvedTerm, branchId,
        units, selectedUnitIds, selectedLessonIds,
        coveredUnitsTitlesArabic: unitTitleAr ? [unitTitleAr] : [],
        targetedScopeArabic: targetedScopeText,
        totalReviewQuestionsCount: Math.max(1, effectiveMcq + effectiveEssay),
        mcqCount: effectiveMcq, essayCount: effectiveEssay, difficultyLevel: difficulty,
        notationLanguage,
        includeMcqExplanations,
        extractedStage1McqFingerprints: stage1Fingerprints, extractedStage2EssayQuestions: essays,
        customDirectivesArabic: debouncedDirectives,
      })
    );
  }, [scope, activeStage, gradeId, gradeNameAr, activeTerm, notationLanguage, branchId, units, selectedUnitIds, selectedLessonIds, unitTitleAr, targetedScopeText, effectiveMcq, effectiveEssay, difficulty, includeMcqExplanations, stage1Fingerprints, essays, debouncedDirectives]);

  const buildPdf = (withStage3: boolean) => {
    persist({ savedReplies: replies });
    const defaultScope = scope === "final_exam_night_capsule" ? "مراجعة ليلة الامتحان" : "مراجعة اختبار الشهر";
    const activeScope = targetedScopeText || defaultScope;
    const persistedPrint = loadPersistedPDFPrintSettingsSSOT();
    const gradeDefaults = getDefaultNumeralAndNotationForGradeSSOT(gradeId);
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: replies[1], stage2Raw: replies[2], stage3Raw: withStage3 ? replies[3] : "", branchId, branchNameAr,
      titleArabic: defaultScope, gradeId,
      numeralMode: persistedPrint.numeralMode ?? gradeDefaults.numeralMode,
      notationLanguage: persistedPrint.notationLanguage ?? gradeDefaults.notationLanguage,
    });
    if (items.length === 0) { setNotice("⚠️ الصق رد المرحلة ١ أو ٢ أولاً ثم اضغط إنشاء."); return; }
    setNotice(null);
    setDiagRows(items.filter((q) => q.figureDiagnosticsAr?.length).map((q) => ({ questionNumber: q.questionNumber, warnings: q.figureDiagnosticsAr! })));
    const withLines = items.map((item) => {
      const isMcq = item.kind === "mcq" || (item.mcqChoicesAr && item.mcqChoicesAr.length > 0);
      return {
        ...item,
        answerLinesCount: isMcq ? 0 : (typeof item.answerLinesCount === "number" && item.answerLinesCount > 0 ? item.answerLinesCount : essayAnswerLines),
      };
    });
    const standardTitle = buildStandardDocumentTitleSSOT({
      gradeId,
      unitTitleInput: targetedScopeText ? "" : unitTitleAr,
      lessonTitleInput: activeScope,
      promptText: prompt,
      rawReplyText: replies[1] || replies[2],
      omitLessonOrder: true,
    });
    const reviewPrefix = scope === "final_exam_night_capsule" ? "مراجعة ليلة الامتحان" : "مراجعة شهر";
    const finalReviewTitle = standardTitle.includes("مراجعة")
      ? standardTitle
      : `${reviewPrefix} • ${standardTitle}`;
    onApplyReviewTitleToSheet(finalReviewTitle);
    onApplyParsedQuestionsToSheet?.(withLines);
  };

  const stage = STAGE_COPY[activeStage];
  const summaryAr = `${effectiveMcq} اختر • ${effectiveEssay} مقالي • ${getMathDifficultyLabelArSSOT(difficulty)}`;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900">
        {([{ id: "final_exam_night_capsule", label: "🌟 ليلة الامتحان" }, { id: "monthly_revision", label: "📅 مراجعة الشهر" }] as const).map((opt) => (
          <button
            key={opt.id} type="button" onClick={() => { setScope(opt.id); persist({ scope: opt.id }); onChangeReviewScope?.(opt.id); }}
            className={`min-h-[44px] rounded-xl text-xs font-black cursor-pointer ${scope === opt.id ? "bg-[var(--bg-surface)] text-amber-700 dark:text-amber-300 shadow-sm" : "text-slate-600 dark:text-slate-400"}`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <StudioStageStepperPills
        steps={([1, 2, 3] as const).map((n) => ({
          stageNum: n, shortTitleAr: STAGE_COPY[n].short, isFilled: replies[n].trim().length > 5, isOptional: n === 3,
        }))}
        activeStageNum={activeStage}
        onSelectStage={(n) => { const next = n as FinalReviewStageNumber; setActiveStage(next); persist({ activeStage: next }); }}
      />

      <StudioCollapsibleSectionCard icon="hash" titleAr="أعداد الأسئلة والصعوبة" summaryAr={summaryAr}>
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <StudioNumberStepperField
            labelAr="أسئلة اختر" value={mcqCount} min={0} max={100} enabled={mcqEnabled}
            onToggleEnabled={(v) => { setMcqEnabled(v); persist({ mcqEnabled: v }); }}
            onChange={(v) => { setMcqCount(v); persist({ mcqCount: v }); }}
          />
          <StudioNumberStepperField
            labelAr="أسئلة مقالية" value={essayCount} min={0} max={100} enabled={essayEnabled}
            onToggleEnabled={(v) => { setEssayEnabled(v); persist({ essayEnabled: v }); }}
            onChange={(v) => { setEssayCount(v); persist({ essayCount: v }); }}
          />
        </div>

        <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch">
          <StudioEssayAnswerLinesStepper
            value={essayAnswerLines}
            onChange={(cnt) => {
              setLocalLines(cnt);
              onChangeEssayAnswerLinesCount?.(cnt);
              saveStudioGlobalContextSSOT({ essayAnswerLinesCount: cnt });
            }}
            compact
          />
          <StudioMcqExplanationCheckboxControl
            checked={includeMcqExplanations}
            onChange={(checked) => {
              setIncludeMcqExplanations(checked);
              saveStudioGlobalContextSSOT({ includeMcqExplanations: checked });
            }}
            compact
          />
        </div>

        <div className="pt-2 border-t border-[var(--border-hairline)]">
          <StudioDifficultyLevelScaleSelector
            value={difficulty}
            onChange={(d) => {
              setDifficulty(d);
              persist({ difficulty: d });
            }}
          />
        </div>
      </StudioCollapsibleSectionCard>

      <StudioCustomDirectivesCard
        customDirectives={directives.rawDirectives}
        totalPromptLength={prompt.length}
        isPausedForDifferentGrade={directives.isPausedForDifferentGrade}
        pausedFromGradeNameAr={directives.pausedFromGradeNameAr}
        onChangeDirectives={directives.handleChangeDirectives}
        onActivateForCurrentGrade={directives.handleActivateForCurrentGrade}
        onClearDirectives={directives.handleClearDirectives}
      />

      <StudioSingleStagePastePanel
        stageTitleAr={stage.title} stageHintAr={stage.hint} promptText={prompt} onChangePrompt={setPrompt}
        opensNotebook={activeStage === 1}
        onCopyPromptAndOpenNotebook={() => { copyPromptAndOpenGradeNotebookLmSSOT(prompt, gradeId, { openNotebook: activeStage === 1 }); setCopied(true); setTimeout(() => setCopied(false), 3000); }}
        isPromptCopied={copied} replyValue={replies[activeStage]}
        onChangeReply={(val) => {
          setNotice(null);
          setReplies((prev) => ({ ...prev, [activeStage]: val }));
        }}
        replyPlaceholderAr={stage.placeholder}
        contextNoteAr={activeStage === 3 && essays.length > 0 ? `تمت قراءة ${essays.length} مسألة مقالية من المرحلة ٢` : undefined}
      />

      <StudioReviewStagesQualityBanner report={qualityReport} />
      <StudioFigureDiagnosticsBanner rows={diagRows} />
      <StudioStickyPrimaryActionBar
        primaryLabelAr="📄 إنشاء المراجعة ومعاينتها" onPrimary={() => buildPdf(replies[3].trim().length > 5)}
        secondaryLabelAr="بدون إجابات المرحلة ٣" onSecondary={() => buildPdf(false)} noticeAr={notice}
      />
    </div>
  );
}
