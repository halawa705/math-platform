"use client";

/**
 * @file studio-worksheet-generator-tab.tsx
 * @description تبويب ورقة العمل الموحّد بـ 3 تبويبات فرعية و3 برومبتات مستقلة:
 * 1) شرح وتدريب (الشكل الحالي)
 * 2) موسوعة القوانين (قوانين فقط، كل قانون في سطر مستقل + في ماذا يُستخدم، فاصل بين الدروس)
 * 3) علاج نقاط الضعف (هجين مرتبط بنتائج الاختبارات الإلكترونية مع وسوم تنفيذ تراكمية تنتهي بنهاية الترم)
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 295 سطراً).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import { normalizeMathDifficultyLevelSSOT, type MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { buildStandardDocumentTitleSSOT, EGYPTIAN_MATH_GRADES_SSOT, loadActiveCurriculumUnitsSSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { buildWorksheetDrillNotebookLMPrompt } from "@math-pdf-core/prompts/worksheet-drill-prompt-builder";
import { buildWorksheetLawsEncyclopediaPrompt } from "@math-pdf-core/prompts/worksheet-laws-reference-prompt-builder";
import { buildRemedialWorksheetNotebookLMPrompt } from "@math-pdf-core/prompts/remedial-worksheet-prompt-builder";
import { parseNotebookLMWorksheetResponse } from "@math-pdf-core/ingestion/notebooklm-worksheet-parser";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { LessonMasteryDiagnosticItem } from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import { copyPromptAndOpenGradeNotebookLmSSOT, getActiveTermNumberSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  loadStudioWorksheetSettingsSSOT,
  saveStudioWorksheetSettingsSSOT,
  loadStudioGlobalContextSSOT,
  saveStudioGlobalContextSSOT,
  type WorksheetSubModeId,
} from "@/core/ssot/studio-state-persistence-ssot";
import { recordWeaknessRemediationExecutionSSOT } from "@/core/ssot/weakness-remediation-badges-ssot";
import { loadPersistedPDFPrintSettingsSSOT, savePersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import StudioCustomDirectivesCard from "./studio-custom-directives-card";
import { useGradeScopedCustomDirectives } from "./use-grade-scoped-custom-directives";
import StudioSingleStagePastePanel from "./studio-single-stage-paste-panel";
import StudioSavedFiguresLibraryDrawer from "./studio-saved-figures-library-drawer";
import StudioStickyPrimaryActionBar from "./studio-sticky-primary-action-bar";
import StudioWorksheetPageTargetControl from "./studio-worksheet-page-target-control";
import StudioWorksheetQuestionsCountCard from "./studio-worksheet-questions-count-card";
import StudioWorksheetPublishToStudentsBar from "./studio-worksheet-publish-to-students-bar";
import StudioWorksheetLawsPublishBar from "./studio-worksheet-laws-publish-bar";
import StudioWorksheetSubmodeSwitcher from "./studio-worksheet-submode-switcher";
import StudioWorksheetLawsEncyclopediaPanel from "./studio-worksheet-laws-encyclopedia-panel";
import StudioWorksheetWeaknessRemediationPanel from "./studio-worksheet-weakness-remediation-panel";

export const MODULE_ID_STUDIO_WORKSHEET_GENERATOR_TAB = "studio_worksheet_generator_tab" as const;

export interface StudioWorksheetGeneratorTabProps {
  readonly gradeId?: string;
  readonly gradeNameAr?: string;
  readonly branchId?: MathBranchId;
  readonly branchNameAr?: string;
  readonly unitTitleAr?: string;
  readonly lessonTitle: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedScopeText?: string;
  readonly essayAnswerLinesCount?: number;
  readonly onChangeEssayAnswerLinesCount?: (cnt: number) => void;
  readonly onApplyWorksheetTitleToSheet: (newTitle: string) => void;
  readonly onApplyParsedQuestionsToSheet?: (questions: readonly PrintableMathQuestionItem[]) => void;
}

export default function StudioWorksheetGeneratorTab(props: StudioWorksheetGeneratorTabProps) {
  const {
    gradeId = "prep-3", gradeNameAr = "الصف الثالث الإعدادي", branchId = "plane_geometry",
    branchNameAr = "الرياضيات", unitTitleAr = "", lessonTitle, notationLanguage = "english",
    selectedUnitIds = [], selectedLessonIds = [], targetedScopeText, essayAnswerLinesCount,
    onChangeEssayAnswerLinesCount, onApplyWorksheetTitleToSheet, onApplyParsedQuestionsToSheet,
  } = props;

  const [initial] = useState(() => loadStudioWorksheetSettingsSSOT());
  const persist = (p: Partial<ReturnType<typeof loadStudioWorksheetSettingsSSOT>>) => saveStudioWorksheetSettingsSSOT(p);

  const [subMode, setSubMode] = useState<WorksheetSubModeId>(initial.activeWorksheetSubMode ?? "concept_and_drills");
  const [workedExamplesCount, setWorkedExamplesCount] = useState(initial.workedExamplesCount ?? 2);
  const [workedExamplesEnabled, setWorkedExamplesEnabled] = useState(initial.workedExamplesEnabled ?? true);
  const [includeFoundationalIntro, setIncludeFoundationalIntro] = useState(initial.includeFoundationalIntro ?? false);
  const [mcqCount, setMcqCount] = useState(initial.mcqCount ?? 10);
  const [mcqEnabled, setMcqEnabled] = useState(initial.mcqEnabled ?? true);
  const [essayCount, setEssayCount] = useState(initial.essayCount ?? 5);
  const [essayEnabled, setEssayEnabled] = useState(initial.essayEnabled ?? true);
  const [durationMinutes, setDurationMinutes] = useState(initial.durationMinutes ?? 25);
  const [targetPagesCount, setTargetPagesCount] = useState(initial.targetPagesCount ?? 6);
  const [lawsTargetPagesCount, setLawsTargetPagesCount] = useState(initial.lawsTargetPagesCount ?? 4);
  const [lawsCustomLessonsAr, setLawsCustomLessonsAr] = useState("");
  const [lawsIncludePractice, setLawsIncludePractice] = useState(initial.lawsIncludeQuickPractice ?? false);
  const [lawsExCnt, setLawsExCnt] = useState(initial.lawsWorkedExamplesCount ?? 1);
  const [lawsMcqCnt, setLawsMcqCnt] = useState(initial.lawsQuickMcqCount ?? 4);
  const [lawsEssayCnt, setLawsEssayCnt] = useState(initial.lawsQuickEssayCount ?? 2);
  const [weakGradeId, setWeakGradeId] = useState(initial.weaknessSelectedGradeId || gradeId);
  const [weakTerm, setWeakTerm] = useState<1 | 2>(initial.weaknessSelectedTerm ?? getActiveTermNumberSSOT());
  const [weakThreshold, setWeakThreshold] = useState(initial.weaknessErrorThresholdPct ?? 40);
  const [weakSelectedKeys, setWeakSelectedKeys] = useState<readonly string[]>(initial.weaknessSelectedLessonKeys ?? []);
  const [weakCustomAr, setWeakCustomAr] = useState(initial.weaknessCustomTopicsAr ?? "");
  const [weakExamplesCnt, setWeakExamplesCnt] = useState(initial.weaknessWorkedExamplesCount ?? 2);
  const [weakMcqOn, setWeakMcqOn] = useState(initial.weaknessMcqEnabled ?? true);
  const [weakMcqCnt, setWeakMcqCnt] = useState(initial.weaknessMcqCount ?? 12);
  const [weakEssayOn, setWeakEssayOn] = useState(initial.weaknessEssayEnabled ?? true);
  const [weakEssayCnt, setWeakEssayCnt] = useState(initial.weaknessEssayCount ?? 6);
  const [detectedWeakLessons, setDetectedWeakLessons] = useState<readonly LessonMasteryDiagnosticItem[]>([]);
  const [includeAnswerLines, setIncludeAnswerLines] = useState(initial.includeAnswerLines ?? true);
  const [difficulty, setDifficulty] = useState<MathDifficultyLevel>(() => normalizeMathDifficultyLevelSSOT(initial.difficulty));
  const [localLines, setLocalLines] = useState<number>(() => loadStudioGlobalContextSSOT().essayAnswerLinesCount ?? 3);
  const [includeMcqExplanations, setIncludeMcqExplanations] = useState<boolean>(() => loadStudioGlobalContextSSOT().includeMcqExplanations ?? false);
  const essayAnswerLines = essayAnswerLinesCount ?? localLines;

  const directives = useGradeScopedCustomDirectives({
    gradeId, initialDirectives: initial.customDirectives, initialDirectivesGradeId: initial.customDirectivesGradeId, onPersist: persist,
  });

  const [repliesByMode, setRepliesByMode] = useState<Record<WorksheetSubModeId, string>>({
    concept_and_drills: initial.savedReply || "",
    laws_encyclopedia: initial.savedReplyLawsEncyclopedia || "",
    weakness_remediation: initial.savedReplyWeaknessRemediation || "",
  });
  const [prompt, setPrompt] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastParsedQuestions, setLastParsedQuestions] = useState<readonly PrintableMathQuestionItem[]>([]);
  const lastWeaknessStampRef = useRef<string>("");

  const reply = repliesByMode[subMode];
  const setReplyForMode = (mode: WorksheetSubModeId, val: string) => {
    setRepliesByMode((prev) => ({ ...prev, [mode]: val }));
    const key = mode === "laws_encyclopedia" ? "savedReplyLawsEncyclopedia" : mode === "weakness_remediation" ? "savedReplyWeaknessRemediation" : "savedReply";
    persist({ [key]: val });
  };

  const activeScopeDisplay = targetedScopeText?.trim() || lessonTitle;
  const effectiveExamples = workedExamplesEnabled ? workedExamplesCount : 0;
  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveEssay = essayEnabled ? essayCount : 0;
  const weakGradeNameAr = EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === weakGradeId)?.nameArabic || gradeNameAr;
  const chosenWeakLessons = detectedWeakLessons.filter((l) => weakSelectedKeys.includes(l.lessonKey));

  const onDetectedChange = useCallback((list: readonly LessonMasteryDiagnosticItem[]) => setDetectedWeakLessons(list), []);

  useEffect(() => {
    const units = loadActiveCurriculumUnitsSSOT(gradeId);
    if (subMode === "laws_encyclopedia") {
      setPrompt(buildWorksheetLawsEncyclopediaPrompt({
        gradeId, gradeNameArabic: gradeNameAr, branchId, units, selectedUnitIds, selectedLessonIds,
        lessonTitleArabic: lessonTitle, targetedScopeArabic: targetedScopeText,
        customLessonsListArabic: lawsCustomLessonsAr, targetPagesCount: lawsTargetPagesCount,
        notationLanguage, customDirectivesArabic: directives.effectiveDirectives,
        includeQuickPractice: lawsIncludePractice, workedExamplesCount: lawsExCnt,
        quickMcqCount: lawsMcqCnt, quickEssayCount: lawsEssayCnt,
      }));
    } else if (subMode === "weakness_remediation") {
      setPrompt(buildRemedialWorksheetNotebookLMPrompt({
        gradeId: weakGradeId, gradeNameArabic: weakGradeNameAr,
        lessons: chosenWeakLessons.map((l) => ({
          lessonTitleAr: l.lessonTitleAr, branchId: l.branchId,
          examineeErrorPct: l.examineeErrorPct, topCommonMistakeAr: l.topCommonMistakeAr,
        })),
        customWeaknessTopicsAr: weakCustomAr, workedExamplesCount: weakExamplesCnt,
        mcqCount: weakMcqOn ? weakMcqCnt : 0, essayCount: weakEssayOn ? weakEssayCnt : 0,
        targetPagesCount, difficultyLevel: difficulty, includeMcqExplanations,
        notationLanguage, customDirectivesArabic: directives.effectiveDirectives,
      }));
    } else {
      setPrompt(buildWorksheetDrillNotebookLMPrompt({
        gradeId, gradeNameArabic: gradeNameAr, branchId, units, selectedUnitIds, selectedLessonIds,
        lessonTitleArabic: lessonTitle, targetedScopeArabic: targetedScopeText,
        workedExamplesCount: effectiveExamples, includeFoundationalIntro,
        quickMcqCount: effectiveMcq, quickEssayCount: effectiveEssay,
        durationMinutes, targetPagesCount, includeAnswerLines, includeMcqExplanations,
        difficultyLevel: difficulty, notationLanguage, customDirectivesArabic: directives.effectiveDirectives,
      }));
    }
  }, [
    subMode, gradeId, gradeNameAr, branchId, selectedUnitIds, selectedLessonIds, lessonTitle, targetedScopeText,
    lawsCustomLessonsAr, lawsTargetPagesCount, lawsIncludePractice, lawsExCnt, lawsMcqCnt, lawsEssayCnt, weakGradeId, weakGradeNameAr, weakSelectedKeys, detectedWeakLessons,
    weakCustomAr, weakExamplesCnt, weakMcqOn, weakMcqCnt, weakEssayOn, weakEssayCnt, effectiveExamples,
    includeFoundationalIntro, effectiveMcq, effectiveEssay, durationMinutes, targetPagesCount,
    includeAnswerLines, includeMcqExplanations, difficulty, notationLanguage, directives.effectiveDirectives,
  ]);

  const stampWeaknessBadgesIfNeeded = (reason: "copy" | "render") => {
    if (subMode !== "weakness_remediation") return;
    const targets: Array<{ lessonKey: string; lessonTitleAr: string; errorPctAtTime?: number }> =
      chosenWeakLessons.map((l) => ({ lessonKey: l.lessonKey, lessonTitleAr: l.lessonTitleAr, errorPctAtTime: l.examineeErrorPct }));
    const customTrim = weakCustomAr.trim();
    if (customTrim) targets.push({ lessonKey: `custom::${customTrim}`, lessonTitleAr: customTrim });
    if (targets.length === 0) return;
    const signature = `${weakGradeId}|t${weakTerm}|${targets.map((t) => t.lessonKey).sort().join(",")}`;
    if (reason === "render" && lastWeaknessStampRef.current === signature) return;
    lastWeaknessStampRef.current = signature;
    recordWeaknessRemediationExecutionSSOT({ gradeId: weakGradeId, termNumber: weakTerm, lessons: targets });
    setNotice("✓ تم تسجيل وسم تنفيذ ورقة العمل على نقاط الضعف المختارة (للعلم فقط ولا يمنع التكرار).");
  };

  const handleRender = () => {
    const printed = loadPersistedPDFPrintSettingsSSOT();
    const parsed = parseNotebookLMWorksheetResponse({
      rawText: reply, branchId, branchNameAr,
      lessonTitleArabic: subMode === "laws_encyclopedia" ? (lawsCustomLessonsAr.trim() || activeScopeDisplay) : activeScopeDisplay,
      includeAnswerLines, gradeId: subMode === "weakness_remediation" ? weakGradeId : gradeId,
      notationLanguage: notationLanguage ?? printed.notationLanguage,
      numeralMode: printed.numeralMode ?? (notationLanguage === "arabic" ? "eastern" : "western"),
    });
    if (parsed.length === 0) {
      setNotice("⚠️ لم يُتعرف على بنية الرد. تأكد من لصق رد نوت بوك كاملاً.");
      return;
    }
    setNotice(null);
    stampWeaknessBadgesIfNeeded("render");
    const withLines = parsed.map((item) => {
      const isMcq = item.kind === "mcq" || (item.mcqChoicesAr && item.mcqChoicesAr.length > 0);
      return { ...item, answerLinesCount: isMcq || item.isWorkedExample || item.isLawsOnlyAnchor ? 0 : (includeAnswerLines ? essayAnswerLines : 0) };
    });
    const activeGId = subMode === "weakness_remediation" ? weakGradeId : gradeId;
    const allUnits = loadActiveCurriculumUnitsSSOT(activeGId);
    const selectedUnitsList = allUnits.filter((u) => selectedUnitIds.includes(u.id));
    const derivedUnitTitle = selectedUnitsList.length > 1
      ? `الوحدات (${selectedUnitsList.map((u) => u.orderIndex || u.titleArabic.match(/\d+/)?.[0]).filter(Boolean).join("، ")})`
      : selectedUnitsList[0]?.titleArabic || unitTitleAr;
    const shortLawsScope = (() => {
      const raw = (lawsCustomLessonsAr.trim() || activeScopeDisplay || "").replace(/\s+/g, " ").trim();
      if (raw.length <= 52) return raw;
      const clause = raw.split(/[،.؛(\n]/)[0]?.trim() || "";
      return clause.length >= 8 && clause.length <= 52 ? clause : `${raw.slice(0, 48).trim()}…`;
    })();
    const computedTitle = subMode === "laws_encyclopedia"
      ? `موسوعة القوانين — ${shortLawsScope}`
      : buildStandardDocumentTitleSSOT({ gradeId: activeGId, unitTitleInput: derivedUnitTitle, lessonTitleInput: activeScopeDisplay, promptText: prompt, rawReplyText: reply });

    onApplyWorksheetTitleToSheet(computedTitle);
    onApplyParsedQuestionsToSheet?.(withLines);
    setLastParsedQuestions(withLines);
    savePersistedPDFPrintSettingsSSOT({ ...loadPersistedPDFPrintSettingsSSOT(), answerSpaceStyle: includeAnswerLines ? "dotted" : "hidden", essayAnswerLinesCount: essayAnswerLines });
  };

  const panelTitle = subMode === "laws_encyclopedia"
    ? `موسوعة القوانين — ${lawsCustomLessonsAr.trim() || activeScopeDisplay}`
    : subMode === "weakness_remediation"
      ? `ورقة علاج نقاط الضعف — ${weakGradeNameAr}`
      : `ورقة عمل وبطاقة تعلم — ${activeScopeDisplay}`;
  const panelHint = subMode === "laws_encyclopedia"
    ? "جميع القوانين الأساسية والصغيرة — كل قانون في سطر مستقل + (يُستخدم في: ...) — بلا أسئلة."
    : subMode === "weakness_remediation"
      ? "ملخص قوانين + أمثلة على نقطة الضعف ← أسئلة كثيرة متدرجة حتى الإتقان."
      : "شرح مبسط وجدول قوانين ← أمثلة محلولة ← أسئلة متتالية مرقمة بالفكرة.";

  return (
    <div className="space-y-3">
      <StudioWorksheetSubmodeSwitcher
        activeSubMode={subMode}
        onChangeSubMode={(mode) => { setSubMode(mode); setNotice(null); persist({ activeWorksheetSubMode: mode }); }}
      />

      {subMode === "concept_and_drills" && (
        <>
          <StudioWorksheetQuestionsCountCard
            workedExamplesCount={workedExamplesCount} workedExamplesEnabled={workedExamplesEnabled} includeFoundationalIntro={includeFoundationalIntro}
            mcqCount={mcqCount} mcqEnabled={mcqEnabled} essayCount={essayCount} essayEnabled={essayEnabled} durationMinutes={durationMinutes}
            includeAnswerLines={includeAnswerLines} includeMcqExplanations={includeMcqExplanations} essayAnswerLinesCount={essayAnswerLines} difficulty={difficulty}
            onChangeDifficulty={(d) => { setDifficulty(d); persist({ difficulty: d }); }}
            onToggleWorkedExamples={(v) => { setWorkedExamplesEnabled(v); persist({ workedExamplesEnabled: v }); }}
            onChangeWorkedExamplesCount={(v) => { setWorkedExamplesCount(v); persist({ workedExamplesCount: v }); }}
            onToggleFoundationalIntro={(v) => { setIncludeFoundationalIntro(v); persist({ includeFoundationalIntro: v }); }}
            onChangeEssayAnswerLinesCount={(cnt) => { setLocalLines(cnt); onChangeEssayAnswerLinesCount?.(cnt); saveStudioGlobalContextSSOT({ essayAnswerLinesCount: cnt }); }}
            onToggleMcqExplanations={(checked) => { setIncludeMcqExplanations(checked); saveStudioGlobalContextSSOT({ includeMcqExplanations: checked }); }}
            onToggleMcq={(v) => { setMcqEnabled(v); persist({ mcqEnabled: v }); }} onChangeMcqCount={(v) => { setMcqCount(v); persist({ mcqCount: v }); }}
            onToggleEssay={(v) => { setEssayEnabled(v); persist({ essayEnabled: v }); }} onChangeEssayCount={(v) => { setEssayCount(v); persist({ essayCount: v }); }}
            onChangeDuration={(v) => { setDurationMinutes(v); persist({ durationMinutes: v }); }}
            onToggleAnswerLines={(v) => { setIncludeAnswerLines(v); persist({ includeAnswerLines: v }); savePersistedPDFPrintSettingsSSOT({ ...loadPersistedPDFPrintSettingsSSOT(), answerSpaceStyle: v ? "dotted" : "hidden" }); }}
          />
          <StudioWorksheetPageTargetControl targetPagesCount={targetPagesCount} onChangeTargetPagesCount={(v) => { setTargetPagesCount(v); persist({ targetPagesCount: v }); }} />
        </>
      )}

      {subMode === "laws_encyclopedia" && (
        <StudioWorksheetLawsEncyclopediaPanel
          scopeDisplayAr={activeScopeDisplay} customLessonsListAr={lawsCustomLessonsAr}
          onChangeCustomLessonsListAr={setLawsCustomLessonsAr} targetPagesCount={lawsTargetPagesCount}
          onChangeTargetPagesCount={(p) => { setLawsTargetPagesCount(p); persist({ lawsTargetPagesCount: p }); }}
          includeQuickPractice={lawsIncludePractice}
          onToggleQuickPractice={(v) => { setLawsIncludePractice(v); persist({ lawsIncludeQuickPractice: v }); }}
          workedExamplesCount={lawsExCnt}
          onChangeWorkedExamplesCount={(c) => { setLawsExCnt(c); persist({ lawsWorkedExamplesCount: c }); }}
          quickMcqCount={lawsMcqCnt}
          onChangeQuickMcqCount={(c) => { setLawsMcqCnt(c); persist({ lawsQuickMcqCount: c }); }}
          quickEssayCount={lawsEssayCnt}
          onChangeQuickEssayCount={(c) => { setLawsEssayCnt(c); persist({ lawsQuickEssayCount: c }); }}
        />
      )}

      {subMode === "weakness_remediation" && (
        <StudioWorksheetWeaknessRemediationPanel
          selectedGradeId={weakGradeId} selectedTerm={weakTerm} errorThresholdPct={weakThreshold}
          selectedLessonKeys={weakSelectedKeys} customWeaknessTopicsAr={weakCustomAr} workedExamplesCount={weakExamplesCnt}
          mcqEnabled={weakMcqOn} mcqCount={weakMcqCnt} essayEnabled={weakEssayOn} essayCount={weakEssayCnt}
          onChangeGradeId={(g) => { setWeakGradeId(g); setWeakSelectedKeys([]); persist({ weaknessSelectedGradeId: g, weaknessSelectedLessonKeys: [] }); }}
          onChangeTerm={(t) => { setWeakTerm(t); setWeakSelectedKeys([]); persist({ weaknessSelectedTerm: t, weaknessSelectedLessonKeys: [] }); }}
          onChangeErrorThresholdPct={(p) => { setWeakThreshold(p); persist({ weaknessErrorThresholdPct: p }); }}
          onChangeSelectedLessonKeys={(ks) => { setWeakSelectedKeys(ks); persist({ weaknessSelectedLessonKeys: ks }); }}
          onChangeCustomWeaknessTopicsAr={(v) => { setWeakCustomAr(v); persist({ weaknessCustomTopicsAr: v }); }}
          onChangeWorkedExamplesCount={(c) => { setWeakExamplesCnt(c); persist({ weaknessWorkedExamplesCount: c }); }}
          onToggleMcq={(v) => { setWeakMcqOn(v); persist({ weaknessMcqEnabled: v }); }} onChangeMcqCount={(c) => { setWeakMcqCnt(c); persist({ weaknessMcqCount: c }); }}
          onToggleEssay={(v) => { setWeakEssayOn(v); persist({ weaknessEssayEnabled: v }); }} onChangeEssayCount={(c) => { setWeakEssayCnt(c); persist({ weaknessEssayCount: c }); }}
          onDetectedLessonsChange={onDetectedChange}
        />
      )}

      <StudioCustomDirectivesCard
        customDirectives={directives.rawDirectives} totalPromptLength={prompt.length}
        isPausedForDifferentGrade={directives.isPausedForDifferentGrade} pausedFromGradeNameAr={directives.pausedFromGradeNameAr}
        onChangeDirectives={directives.handleChangeDirectives} onActivateForCurrentGrade={directives.handleActivateForCurrentGrade} onClearDirectives={directives.handleClearDirectives}
      />

      <StudioSingleStagePastePanel
        stageTitleAr={panelTitle} stageHintAr={panelHint} promptText={prompt} onChangePrompt={setPrompt}
        onCopyPromptAndOpenNotebook={() => {
          copyPromptAndOpenGradeNotebookLmSSOT(prompt, subMode === "weakness_remediation" ? weakGradeId : gradeId);
          stampWeaknessBadgesIfNeeded("copy");
          setCopied(true); setTimeout(() => setCopied(false), 3000);
        }}
        isPromptCopied={copied} replyValue={reply}
        onChangeReply={(v) => { setNotice(null); setReplyForMode(subMode, v); }}
        replyPlaceholderAr={subMode === "laws_encyclopedia" ? "الصق رد موسوعة القوانين هنا..." : "الصق رد ورقة العمل هنا..."}
      />

      {subMode !== "laws_encyclopedia" && (
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <StudioSavedFiguresLibraryDrawer
            insertButtonLabelAr="➕ إدراج في ورقة العمل"
            numeralMode={notationLanguage === "arabic" ? "eastern" : "western"} notationLanguage={notationLanguage}
            onInsertFigure={(rec) => {
              if (rec.rawCardTag) {
                setReplyForMode(subMode, reply.trim() ? `${reply.trimEnd()}\n${rec.rawCardTag}` : rec.rawCardTag);
                setNotice("✓ تم إدراج بطاقة الرسم في نص ورقة العمل.");
              } else setNotice("💡 هذا الرسم قديم بدون بطاقة نصية؛ صيّر ورقة العمل ثم افتح «تعديل الأسئلة» لإدراجه.");
            }}
          />
        </div>
      )}

      {subMode === "laws_encyclopedia" ? (
        <StudioWorksheetLawsPublishBar
          gradeId={gradeId} gradeNameAr={gradeNameAr} branchId={branchId} branchNameAr={branchNameAr}
          unitTitleAr={unitTitleAr} lessonsScopeAr={lawsCustomLessonsAr.trim() || activeScopeDisplay}
          rawReply={reply} notationLanguage={notationLanguage} parsedQuestions={lastParsedQuestions}
        />
      ) : (
        <StudioWorksheetPublishToStudentsBar
          gradeId={subMode === "weakness_remediation" ? weakGradeId : gradeId}
          gradeNameAr={subMode === "weakness_remediation" ? weakGradeNameAr : gradeNameAr}
          branchNameAr={branchNameAr} lessonsScopeAr={activeScopeDisplay} parsedQuestions={lastParsedQuestions}
        />
      )}

      <StudioStickyPrimaryActionBar
        primaryLabelAr={subMode === "laws_encyclopedia" ? "⚡ تصيير موسوعة القوانين ومعاينتها" : "⚡ تصيير ورقة العمل ومعاينتها"}
        onPrimary={handleRender} noticeAr={notice}
      />
    </div>
  );
}
