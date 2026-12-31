"use client";

/**
 * @file teacher-generation-studio-view.tsx
 * @description واجهة استوديو التوليد والطباعة مع الحفظ التلقائي الفوري للحالة الأخيرة (الصف، الوحدة، الدرس، التبويب).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 185 سطراً).
 */

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import SegmentedWorkspaceTabsBar, { type SegmentedTabItem } from "@/components/global-ui/segmented-workspace-tabs-bar";
import { MATH_BRANCHES_SSOT, type MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import { EGYPTIAN_MATH_GRADES_SSOT, loadActiveCurriculumUnitsSSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { IDENTITY_UPDATED_EVENT_NAME, loadTeacherIdentitySSOT, type AcademicTermNumber } from "@/core/ssot/teacher-identity-ssot";
import { formatSelectedCurriculumScopeArabic } from "./studio-curriculum-units-checklist";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import { applyOrientationTransformToForms, applyOrientationTransformToQuestions, type GeometryFigureOrientationAction } from "@math-pdf-core/geometry-engine/geometry-figure-orientation-transformer";
import { applyFigureScaleDeltaToForms, applyFigureScaleDeltaToQuestions, applyPreviewFigureMutationToSheet, applyQuestionFigurePatchToForms, applyQuestionFigurePatchToQuestions } from "@math-pdf-core/pdf-layout-engine/preview-figure-live-mutation-helpers";
import PDFPreviewOrchestrator from "@/features/pdf-preview-controls/pdf-preview-orchestrator";
import {
  loadStudioExamFormsSettingsSSOT,
  loadStudioExamSettingsSSOT,
  loadStudioGlobalContextSSOT,
  loadStudioReviewSettingsSSOT,
  loadStudioWorksheetSettingsSSOT,
  saveStudioGlobalContextSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";
import type { MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { FinalReviewScopeKind } from "@math-pdf-core/prompts/final-review-prompt-builder";
import { loadStudioEditedSheetDraft, saveStudioEditedSheetDraft } from "@/core/ssot/studio-edited-sheet-draft-storage";
import { loadPersistedPDFPrintSettingsSSOT, savePersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { getDefaultNumeralAndNotationForGradeSSOT, type MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { useStudioSheetDraftController } from "./use-studio-sheet-draft-controller";
import StudioSchemaReferenceDownloadButton from "./studio-schema-reference-download-button";
import StudioContextRibbonBar from "./studio-context-ribbon-bar";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioMobilePaneFloatingSwitch, { type StudioActivePane } from "./studio-mobile-pane-floating-switch";
import StudioPrintableQuestionsVisualEditor from "./studio-printable-questions-visual-editor";
import StudioExamGeneratorTab from "./studio-exam-generator-tab";
import StudioExamFormsGeneratorTab from "./studio-exam-forms-generator-tab";
import StudioBookletGeneratorTab from "./studio-booklet-generator-tab";
import StudioFinalReviewGeneratorTab from "./studio-final-review-generator-tab";
import StudioWorksheetGeneratorTab from "./studio-worksheet-generator-tab";
import StudioVisualGeometryLabTab from "./studio-visual-geometry-lab-tab";
import { buildExpectedStudioTabDocumentTitle } from "./studio-scope-draft-sync-helper";
import StudioDraftScopeMismatchBanner from "./studio-draft-scope-mismatch-banner";
import StudioSavedDraftResumeBar from "./studio-saved-draft-resume-bar";

export const MODULE_ID_TEACHER_GENERATION_STUDIO_VIEW = "teacher_generation_studio_view" as const;

const STUDIO_TABS: readonly SegmentedTabItem[] = [
  { id: "exam", labelAr: "اختبار", icon: "file" },
  { id: "forms", labelAr: "النماذج", icon: "layers" },
  { id: "booklet", labelAr: "مذكرة", icon: "book" },
  { id: "review", labelAr: "مراجعة", icon: "award" },
  { id: "worksheet", labelAr: "ورقة عمل", icon: "zap" },
  { id: "geometry_lab", labelAr: "معمل الأشكال", icon: "pen" },
];

export default function TeacherGenerationStudioView() {
  const [initial] = useState(() => loadStudioGlobalContextSSOT());
  const [activeTabId, setActiveTabId] = useState<string>(initial.activeTabId === "figure_review" ? "exam" : initial.activeTabId);
  const [gradeId, setGradeId] = useState<string>(initial.gradeId);
  const [branchId, setBranchId] = useState<MathBranchId>(initial.branchId);
  const [lessonOrder, setLessonOrder] = useState<number>(initial.lessonOrder);
  const [unitTitle, setUnitTitle] = useState<string>(initial.unitTitle);
  const [lessonTitle, setLessonTitle] = useState<string>(initial.lessonTitle);
  const [sheetTitle, setSheetTitle] = useState<string>(initial.sheetTitle);
  const sheetTitleRef = useRef(sheetTitle); sheetTitleRef.current = sheetTitle;
  const [selectedUnitIds, setSelectedUnitIds] = useState<readonly string[]>(initial.selectedUnitIds || []);
  const [selectedLessonIds, setSelectedLessonIds] = useState<readonly string[]>(initial.selectedLessonIds || []);
  const [scopeTitleAutoSynced, setScopeTitleAutoSynced] = useState<boolean>(false);
  const [isClientHydrated, setIsClientHydrated] = useState<boolean>(false);
  const [pane, setPane] = useState<StudioActivePane>("builder");
  const [editorFocusTarget, setEditorFocusTarget] = useState<{ readonly questionId: string; readonly formIdx?: number; readonly nonce: number } | null>(null);
  const [essayAnswerLinesCount, setEssayAnswerLinesCount] = useState<number>(() => loadStudioGlobalContextSSOT().essayAnswerLinesCount ?? 3);
  const [hasManualLinesLock, setHasManualLinesLock] = useState<boolean>(false);
  const [reviewScope, setReviewScope] = useState<FinalReviewScopeKind>(() => loadStudioReviewSettingsSSOT().scope);
  const [activeTerm, setActiveTerm] = useState<AcademicTermNumber>(() => loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
  const [notationLanguage, setNotationLanguage] = useState<MathNotationLanguage>(() => loadPersistedPDFPrintSettingsSSOT().notationLanguage ?? "english");
  const {
    sheetQuestions, setSheetQuestions, sheetForms, setSheetForms,
    hasSavedDraft, persistDraftForTab, replaceSheetContent, clearCurrentDraft,
  } = useStudioSheetDraftController({
    activeTabId, isClientHydrated, branchId, gradeId, notationLanguage, sheetTitleRef, setSheetTitle, setPane,
  });

  const activeTabDifficultyLevel = useMemo<MathDifficultyLevel | undefined>(() => {
    if (activeTabId === "exam") return loadStudioExamSettingsSSOT().difficulty;
    if (activeTabId === "forms") return loadStudioExamFormsSettingsSSOT().difficulty;
    if (activeTabId === "review") return loadStudioReviewSettingsSSOT().difficulty;
    if (activeTabId === "worksheet") return loadStudioWorksheetSettingsSSOT().difficulty;
    return undefined;
  }, [activeTabId, pane]);

  const resetEssayLinesToAuto = useCallback(() => {
    setHasManualLinesLock(false);
    saveStudioGlobalContextSSOT({ hasManualEssayLinesLock: false });
    const curr = loadPersistedPDFPrintSettingsSSOT();
    savePersistedPDFPrintSettingsSSOT({ ...curr, hasManualEssayLinesLock: false });
  }, []);

  const updateEssayAnswerLinesCount = useCallback((cnt: number, isManual = true) => {
    setEssayAnswerLinesCount(cnt);
    if (isManual) setHasManualLinesLock(true);
    saveStudioGlobalContextSSOT({ essayAnswerLinesCount: cnt, hasManualEssayLinesLock: isManual });
    const curr = loadPersistedPDFPrintSettingsSSOT();
    savePersistedPDFPrintSettingsSSOT({ ...curr, essayAnswerLinesCount: cnt, hasManualEssayLinesLock: isManual });
    setSheetQuestions((prev) => prev ? prev.map((q) => ({ ...q, answerLinesCount: q.kind === "mcq" || q.mcqChoicesAr?.length ? 0 : cnt })) : prev);
    setSheetForms((prev) => prev ? prev.map((form) => ({ ...form, questions: form.questions.map((q) => ({ ...q, answerLinesCount: q.kind === "mcq" || q.mcqChoicesAr?.length ? 0 : cnt })) })) : prev);
  }, []);

  const handleAutoFitResolvedLines = useCallback((resolvedLines: number) => {
    setHasManualLinesLock((locked) => {
      if (locked) return locked;
      setEssayAnswerLinesCount(resolvedLines);
      saveStudioGlobalContextSSOT({ essayAnswerLinesCount: resolvedLines });
      return false;
    });
  }, []);

  const updateNotationLanguage = (lang: MathNotationLanguage) => {
    setNotationLanguage(lang);
    savePersistedPDFPrintSettingsSSOT({ ...loadPersistedPDFPrintSettingsSSOT(), notationLanguage: lang });
  };
  const branch = MATH_BRANCHES_SSOT[branchId] || MATH_BRANCHES_SSOT.plane_geometry;
  const grade = EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === gradeId) || EGYPTIAN_MATH_GRADES_SSOT[6];
  const gradeUnits = useMemo(() => loadActiveCurriculumUnitsSSOT(gradeId, activeTerm), [gradeId, activeTerm]);
  const targetedScopeText = useMemo(() => formatSelectedCurriculumScopeArabic(gradeUnits, selectedUnitIds, selectedLessonIds), [gradeUnits, selectedUnitIds, selectedLessonIds]);
  const activeUnitDisplayAr = useMemo(() => {
    const selectedTitles = gradeUnits.filter((u) => selectedUnitIds.includes(u.id)).map((u) => u.titleArabic.trim()).filter(Boolean);
    if (selectedTitles.length > 0) return selectedTitles.slice(0, 3).join(" + ");
    return unitTitle.trim();
  }, [gradeUnits, selectedUnitIds, unitTitle]);
  const effectiveBranchDisplayAr = useMemo(() => {
    const active = gradeUnits.filter((u) => selectedUnitIds.includes(u.id) || u.lessons.some((l) => selectedLessonIds.includes(l.id)));
    const distinct = new Set(active.map((u) => u.branchId));
    return distinct.size >= 2 ? "الرياضيات الشاملة" : branch.nameArabic;
  }, [gradeUnits, selectedUnitIds, selectedLessonIds, branch.nameArabic]);

  // مزامنة الحالة المحفوظة فوراً عند تحميل الصفحة في المتصفح (لتفادي ضياع التبويب والشاشة بعد SSR أو Refresh)
  useEffect(() => {
    const p = loadStudioGlobalContextSSOT();
    setActiveTabId(p.activeTabId === "figure_review" ? "exam" : p.activeTabId); setGradeId(p.gradeId); setBranchId(p.branchId);
    setLessonOrder(p.lessonOrder); setUnitTitle(p.unitTitle); setLessonTitle(p.lessonTitle);
    setSheetTitle(p.sheetTitle); setSelectedUnitIds(p.selectedUnitIds || []); setSelectedLessonIds(p.selectedLessonIds || []);
    if (p.essayAnswerLinesCount !== undefined) setEssayAnswerLinesCount(p.essayAnswerLinesCount);
    if (p.hasManualEssayLinesLock !== undefined) setHasManualLinesLock(p.hasManualEssayLinesLock);
    setReviewScope(loadStudioReviewSettingsSSOT().scope);
    setActiveTerm(loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
    setIsClientHydrated(true);
    const syncTerm = () => setActiveTerm(loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncTerm);
    return () => window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncTerm);
  }, []);

  const updatePane = useCallback((nextPane: StudioActivePane) => {
    setPane(nextPane);
    saveStudioGlobalContextSSOT({ activePane: nextPane });
  }, []);

  const expectedScopeTitle = useMemo(() => buildExpectedStudioTabDocumentTitle({
    activeTabId, gradeId, unitTitle, lessonTitle, lessonOrder, targetedScopeText, reviewScope,
  }), [activeTabId, gradeId, unitTitle, lessonTitle, lessonOrder, targetedScopeText, reviewScope]);

  const applyTitle = (t: string) => {
    sheetTitleRef.current = t; setSheetTitle(t); saveStudioGlobalContextSSOT({ sheetTitle: t });
    const d = loadStudioEditedSheetDraft(activeTabId);
    if (d) saveStudioEditedSheetDraft({ ...d, sheetTitle: t, savedAtIso: new Date().toISOString() });
  };
  const syncTitleIfDraftExists = (opts: { g?: string; u?: string; l?: string; o?: number; s?: string; rs?: FinalReviewScopeKind }) => {
    const count = sheetForms ? sheetForms.reduce((sum, f) => sum + f.questions.length, 0) : (sheetQuestions?.length ?? 0);
    if (!hasSavedDraft && count <= 0) return;
    const nextT = buildExpectedStudioTabDocumentTitle({
      activeTabId, gradeId: opts.g ?? gradeId, unitTitle: opts.u ?? unitTitle,
      lessonTitle: opts.l ?? lessonTitle, lessonOrder: opts.o ?? lessonOrder, targetedScopeText: opts.s ?? targetedScopeText,
      reviewScope: opts.rs ?? reviewScope,
    });
    if (nextT) { applyTitle(nextT); setScopeTitleAutoSynced(true); }
  };

  const updateTab = (id: string) => { setActiveTabId(id); setScopeTitleAutoSynced(false); updatePane("builder"); saveStudioGlobalContextSSOT({ activeTabId: id, activePane: "builder" }); };
  const updateGrade = (id: string) => {
    setGradeId(id); saveStudioGlobalContextSSOT({ gradeId: id });
    const defaults = getDefaultNumeralAndNotationForGradeSSOT(id);
    setNotationLanguage(defaults.notationLanguage);
    savePersistedPDFPrintSettingsSSOT({ ...loadPersistedPDFPrintSettingsSSOT(), ...defaults });
    const nextUnits = loadActiveCurriculumUnitsSSOT(id, activeTerm);
    syncTitleIfDraftExists({ g: id, u: nextUnits[0]?.titleArabic || "", l: nextUnits[0]?.lessons[0]?.titleArabic || "", s: formatSelectedCurriculumScopeArabic(nextUnits, selectedUnitIds, selectedLessonIds) });
  };
  const updateBranch = (b: MathBranchId) => { setBranchId(b); saveStudioGlobalContextSSOT({ branchId: b }); };
  const updateUnit = (u: string) => { setUnitTitle(u); saveStudioGlobalContextSSOT({ unitTitle: u }); syncTitleIfDraftExists({ u }); };
  const updateLesson = (l: string) => { setLessonTitle(l); saveStudioGlobalContextSSOT({ lessonTitle: l }); syncTitleIfDraftExists({ l }); };
  const updateOrder = (o: number) => { setLessonOrder(o); saveStudioGlobalContextSSOT({ lessonOrder: o }); };
  const handleScopeSelection = (unitIds: readonly string[], lessonIds: readonly string[]) => {
    setSelectedUnitIds(unitIds); setSelectedLessonIds(lessonIds); saveStudioGlobalContextSSOT({ selectedUnitIds: unitIds, selectedLessonIds: lessonIds });
    syncTitleIfDraftExists({ s: formatSelectedCurriculumScopeArabic(gradeUnits, unitIds, lessonIds) });
  };
  const selectAllScopeUnitsAndLessons = () => handleScopeSelection(gradeUnits.map((u) => u.id), gradeUnits.flatMap((u) => u.lessons.map((l) => l.id)));

  const syncQuestions = (qs: readonly PrintableMathQuestionItem[]) => { setSheetQuestions(qs); setSheetForms(undefined); persistDraftForTab(qs, undefined); };
  const applyQuestions = (qs: readonly PrintableMathQuestionItem[]) => { setScopeTitleAutoSynced(false); setSheetQuestions(qs); setSheetForms(undefined); persistDraftForTab(qs, undefined); updatePane("inspect"); };
  const applyForms = (forms: readonly PrintableExamFormGroup[]) => { setScopeTitleAutoSynced(false); setSheetForms(forms); persistDraftForTab(undefined, forms); updatePane("inspect"); };
  const handleClearDraft = () => { setScopeTitleAutoSynced(false); clearCurrentDraft(); };
  const totalEditableQuestions = sheetForms ? sheetForms.reduce((s, f) => s + f.questions.length, 0) : (sheetQuestions?.length ?? 0);

  const contextSummary = `${grade.nameArabic} • ${targetedScopeText || `${unitTitle || "الوحدة"} • ${lessonTitle}`}`;

  return (
    <div dir="rtl" className="platform-page-shell min-h-screen overflow-x-hidden pb-36 lg:pb-16">
      <TopFourCentersNavigationBar activeCenter="studio" />
      <main className="max-w-3xl mx-auto px-3 sm:px-5 pt-4 space-y-3">
        <header className="px-1 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-black">استوديو التوليد والطباعة</h1>
            <p className="text-[11px] font-bold text-slate-500">اختر النوع ← جهّز المحتوى ← عاين وعدّل الأسئلة واطبعها</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StudioSchemaReferenceDownloadButton />
            {totalEditableQuestions > 0 && activeTabId !== "geometry_lab" && (
              <button type="button" onClick={() => updatePane(pane === "inspect" ? "preview" : "inspect")} className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-xs">
                {pane === "inspect" ? "🖨️ طباعة / تصدير PDF" : `✏️ معاينة وتعديل الأسئلة (${totalEditableQuestions})`}
              </button>
            )}
          </div>
        </header>
        <SegmentedWorkspaceTabsBar tabs={STUDIO_TABS} activeTabId={activeTabId} onSelectTab={updateTab} />
        {pane === "builder" && hasSavedDraft && totalEditableQuestions > 0 && activeTabId !== "geometry_lab" && (
          <StudioSavedDraftResumeBar questionsCount={totalEditableQuestions} onOpenInspect={() => updatePane("inspect")} onOpenPreview={() => updatePane("preview")} />
        )}
        <StudioCollapsibleSectionCard icon="target" titleAr="النطاق والدروس المستهدفة" summaryAr={contextSummary}>
          <StudioContextRibbonBar
            selectedGradeId={gradeId} selectedBranchId={branchId} selectedUnitTitle={unitTitle}
            selectedLessonTitle={lessonTitle} selectedLessonOrder={lessonOrder}
            notationLanguage={notationLanguage} onChangeNotationLanguage={updateNotationLanguage}
            selectedUnitIds={selectedUnitIds} selectedLessonIds={selectedLessonIds}
            essayAnswerLinesCount={essayAnswerLinesCount} onChangeEssayAnswerLinesCount={updateEssayAnswerLinesCount}
            onChangeGrade={updateGrade} onChangeBranch={updateBranch} onChangeUnitTitle={updateUnit}
            onChangeLessonTitle={updateLesson} onChangeLessonOrder={updateOrder} onChangeScopeSelection={handleScopeSelection}
          />
        </StudioCollapsibleSectionCard>
        <StudioDraftScopeMismatchBanner
          currentSheetTitle={sheetTitle} expectedScopeTitle={expectedScopeTitle} questionsCount={totalEditableQuestions}
          wasAutoSynced={scopeTitleAutoSynced} onSyncTitleToScope={(t) => { applyTitle(t); setScopeTitleAutoSynced(true); }} onClearDraft={handleClearDraft}
        />

        <div className={pane === "builder" ? "block" : "hidden"}>
          {activeTabId === "exam" && (
            <StudioExamGeneratorTab
              gradeId={gradeId} gradeNameAr={grade.nameArabic} branchId={branchId} unitTitleAr={unitTitle || "الوحدة الأولى"}
              lessonTitle={lessonTitle} branchNameAr={effectiveBranchDisplayAr} selectedUnitIds={selectedUnitIds} selectedLessonIds={selectedLessonIds}
              targetedScopeText={targetedScopeText} notationLanguage={notationLanguage} essayAnswerLinesCount={essayAnswerLinesCount}
              hasManualLinesLock={hasManualLinesLock} onChangeEssayAnswerLinesCount={updateEssayAnswerLinesCount}
              onResetAutoEssayLines={resetEssayLinesToAuto} onApplyExamTitleToSheet={applyTitle} onApplyParsedQuestionsToSheet={applyQuestions} onSyncQuestionsToSheet={syncQuestions}
            />
          )}
          {activeTabId === "forms" && (
            <StudioExamFormsGeneratorTab
              gradeId={gradeId} gradeNameAr={grade.nameArabic} branchId={branchId} unitTitleAr={unitTitle || "الوحدة الأولى"}
              lessonTitle={lessonTitle} branchNameAr={effectiveBranchDisplayAr} selectedUnitIds={selectedUnitIds} selectedLessonIds={selectedLessonIds}
              targetedScopeText={targetedScopeText} notationLanguage={notationLanguage} essayAnswerLinesCount={essayAnswerLinesCount}
              hasManualLinesLock={hasManualLinesLock} onChangeEssayAnswerLinesCount={updateEssayAnswerLinesCount}
              onResetAutoEssayLines={resetEssayLinesToAuto} onSelectAllCurriculum={selectAllScopeUnitsAndLessons}
              onApplyFormsTitleToSheet={applyTitle} onApplyParsedQuestionsToSheet={setSheetQuestions} onApplyExamFormsToSheet={applyForms}
            />
          )}
          {activeTabId === "booklet" && (
            <StudioBookletGeneratorTab
              gradeId={gradeId} gradeNameAr={grade.nameArabic} branchId={branchId} activeTerm={activeTerm} notationLanguage={notationLanguage} unitTitleAr={unitTitle || "الوحدة الثالثة"}
              lessonTitle={lessonTitle} lessonOrder={lessonOrder} branchNameAr={branch.nameArabic} targetedScopeText={targetedScopeText}
              essayAnswerLinesCount={essayAnswerLinesCount} onChangeEssayAnswerLinesCount={updateEssayAnswerLinesCount} onApplyBookletTitleToSheet={applyTitle} onApplyParsedQuestionsToSheet={applyQuestions}
            />
          )}
          {activeTabId === "review" && (
            <StudioFinalReviewGeneratorTab
              gradeId={gradeId} gradeNameAr={grade.nameArabic} branchId={branchId} activeTerm={activeTerm} notationLanguage={notationLanguage} unitTitleAr={unitTitle || "جميع وحدات المنهج"}
              branchNameAr={effectiveBranchDisplayAr} units={gradeUnits} selectedUnitIds={selectedUnitIds} selectedLessonIds={selectedLessonIds}
              targetedScopeText={targetedScopeText} essayAnswerLinesCount={essayAnswerLinesCount}
              onChangeEssayAnswerLinesCount={updateEssayAnswerLinesCount}
              onChangeReviewScope={(nextScope) => { setReviewScope(nextScope); syncTitleIfDraftExists({ rs: nextScope }); }}
              onApplyReviewTitleToSheet={applyTitle} onApplyParsedQuestionsToSheet={applyQuestions}
            />
          )}
          {activeTabId === "worksheet" && (
            <StudioWorksheetGeneratorTab
              gradeId={gradeId} gradeNameAr={grade.nameArabic} branchId={branchId} branchNameAr={effectiveBranchDisplayAr}
              unitTitleAr={unitTitle || "الوحدة الأولى"} lessonTitle={lessonTitle} notationLanguage={notationLanguage}
              selectedUnitIds={selectedUnitIds} selectedLessonIds={selectedLessonIds} targetedScopeText={targetedScopeText}
              essayAnswerLinesCount={essayAnswerLinesCount} onChangeEssayAnswerLinesCount={updateEssayAnswerLinesCount} onApplyWorksheetTitleToSheet={applyTitle} onApplyParsedQuestionsToSheet={applyQuestions}
            />
          )}
          {activeTabId === "geometry_lab" && <StudioVisualGeometryLabTab gradeId={gradeId} branchId={branchId} />}
        </div>
        {pane === "inspect" && (
          <StudioPrintableQuestionsVisualEditor
            questions={sheetQuestions} forms={sheetForms} branchId={branchId} gradeId={gradeId} notationLanguage={notationLanguage}
            numeralMode={loadPersistedPDFPrintSettingsSSOT().numeralMode ?? (notationLanguage === "arabic" ? "eastern" : "western")}
            hasSavedDraft={hasSavedDraft} initialFocusQuestionId={editorFocusTarget?.questionId} initialFocusFormIdx={editorFocusTarget?.formIdx}
            focusNonce={editorFocusTarget?.nonce} onClearDraft={handleClearDraft} onUpdateQuestions={syncQuestions}
            onUpdateForms={(nextForms) => { setSheetForms(nextForms); persistDraftForTab(undefined, nextForms); }}
            onReplaceQuestionsAndForms={replaceSheetContent} onGoToPreview={() => updatePane("preview")} onBackToBuilder={() => updatePane("builder")}
          />
        )}
        {pane === "preview" && (
          <PDFPreviewOrchestrator
            key={sheetTitle} customTitle={sheetTitle} customQuestions={sheetQuestions} customForms={sheetForms}
            gradeNameAr={grade.nameArabic} branchNameAr={effectiveBranchDisplayAr} unitNameAr={activeUnitDisplayAr} branchId={branchId} gradeId={gradeId}
            sourceTabId={activeTabId} reviewScope={reviewScope} difficultyLevel={activeTabDifficultyLevel} essayAnswerLinesCount={essayAnswerLinesCount} hasManualEssayLinesLock={hasManualLinesLock}
            onAutoFitResolvedLines={handleAutoFitResolvedLines} questionsCount={totalEditableQuestions}
            onOpenQuestionsEditor={() => updatePane("inspect")} onClosePreview={() => updatePane("builder")}
            onJumpToQuestionInEditor={(questionId, formIdx) => { setEditorFocusTarget({ questionId, formIdx, nonce: Date.now() }); updatePane("inspect"); }}
            onTransformGeometryFigure={(figId, act) => applyPreviewFigureMutationToSheet({ questions: sheetQuestions, forms: sheetForms, setQuestions: setSheetQuestions, setForms: setSheetForms, persist: persistDraftForTab, mutateQuestions: (qs) => applyOrientationTransformToQuestions(qs, figId, act), mutateForms: (fs) => applyOrientationTransformToForms(fs, figId, act) })}
            onScaleQuestionFigure={(tId, mode) => applyPreviewFigureMutationToSheet({ questions: sheetQuestions, forms: sheetForms, setQuestions: setSheetQuestions, setForms: setSheetForms, persist: persistDraftForTab, mutateQuestions: (qs) => applyFigureScaleDeltaToQuestions(qs, tId, mode), mutateForms: (fs) => applyFigureScaleDeltaToForms(fs, tId, mode) })}
            onPatchQuestionFigure={(qId, patch) => applyPreviewFigureMutationToSheet({ questions: sheetQuestions, forms: sheetForms, setQuestions: setSheetQuestions, setForms: setSheetForms, persist: persistDraftForTab, mutateQuestions: (qs) => applyQuestionFigurePatchToQuestions(qs, qId, patch), mutateForms: (fs) => applyQuestionFigurePatchToForms(fs, qId, patch) })}
            onApplyTargetedRepair={replaceSheetContent}
          />
        )}
      </main>
      {activeTabId !== "geometry_lab" && <StudioMobilePaneFloatingSwitch activePane={pane} questionsCount={totalEditableQuestions} onChangePane={updatePane} />}
    </div>
  );
}
