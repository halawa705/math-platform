"use client";

/**
 * @file teacher-curriculum-library-view.tsx
 * @description الواجهة الرئيسية لمركز مكتبة الرياضيات والمنهج (المركز الثاني من المراكز الأربعة).
 * تضم ثلاثة تبويبات ذرية:
 * 1. مستكشف المنهج المعتمد (Explorer): استعراض شجرة المنهج المعزولة لكل صف دراسي على حدة.
 * 2. تقسيم واستيراد المنهج (Splitter): ربط NotebookLM واستيراد الوحدات والدروس الحقيقية.
 * 3. خزينة المذكرات والاختبارات (Drive Archive): أرشيف ملفات المعلم على Google Drive.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطر).
 */

import { useState, useEffect } from "react";
import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import CalmPageTitleHeader from "@/components/global-ui/calm-page-title-header";
import SegmentedWorkspaceTabsBar, {
  type SegmentedTabItem,
} from "@/components/global-ui/segmented-workspace-tabs-bar";
import CurriculumExplorerTreeTab from "./curriculum-explorer-tree-tab";
import CurriculumNotebooklmSplitterTab from "./curriculum-notebooklm-splitter-tab";
import SavedBookletsReviewsArchiveTab from "./saved-booklets-reviews-archive-tab";
import ArchivedElectronicExamsLibraryTab from "./archived-electronic-exams-library-tab";
import SavedFiguresLibraryHubTab from "./saved-figures-library-hub-tab";
import LibraryGameQuestionBankTab from "./library-game-question-bank-tab";

export const MODULE_ID_TEACHER_CURRICULUM_LIBRARY_VIEW =
  "teacher_curriculum_library_view" as const;

const LIBRARY_TABS: readonly SegmentedTabItem[] = [
  { id: "explorer", labelAr: "مستكشف المنهج المعتمد", icon: "compass" },
  { id: "splitter", labelAr: "تقسيم واستيراد المنهج", icon: "download" },
  { id: "archive", labelAr: "خزينة المذكرات والاختبارات (Drive)", icon: "cloud" },
  { id: "archived_exams", labelAr: "أرشيف الاختبارات الإلكترونية", icon: "archive" },
  { id: "figures", labelAr: "مكتبة الرسومات المحفوظة", icon: "pen" },
  { id: "game_bank", labelAr: "بنك أسئلة الألعاب", icon: "sparkles" },
];

export default function TeacherCurriculumLibraryView() {
  const [activeTabId, setActiveTabId] = useState<string>("explorer");
  const [splitterTargetGradeId, setSplitterTargetGradeId] = useState<string>("prep-3");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab === "explorer" || tab === "splitter" || tab === "archive" || tab === "archived_exams" || tab === "figures" || tab === "game_bank") {
      setActiveTabId(tab);
    }
  }, []);

  const handleOpenSplitterForGrade = (gradeId: string) => {
    setSplitterTargetGradeId(gradeId);
    setActiveTabId("splitter");
  };

  return (
    <div
      dir="rtl"
      className="platform-page-shell min-h-screen overflow-x-hidden pb-32 md:pb-16"
    >
      <TopFourCentersNavigationBar activeCenter="library" />

      <main className="max-w-3xl mx-auto px-3 sm:px-5 pt-4 space-y-3">
        <CalmPageTitleHeader
          titleAr="مستكشف المنهج وخزينة الرياضيات"
          hintAr="استعرض وحدات ودروس كل صف دراسي على حدة، أو قسّم المنهج عبر NotebookLM، أو استعرض الخزينة"
        />
        <SegmentedWorkspaceTabsBar
          tabs={LIBRARY_TABS}
          activeTabId={activeTabId}
          onSelectTab={setActiveTabId}
        />

        {activeTabId === "explorer" && (
          <CurriculumExplorerTreeTab
            onOpenSplitterForGrade={handleOpenSplitterForGrade}
          />
        )}
        {activeTabId === "splitter" && (
          <CurriculumNotebooklmSplitterTab
            initialGradeId={splitterTargetGradeId}
          />
        )}
        {activeTabId === "archive" && <SavedBookletsReviewsArchiveTab />}
        {activeTabId === "archived_exams" && <ArchivedElectronicExamsLibraryTab />}
        {activeTabId === "figures" && <SavedFiguresLibraryHubTab />}
        {activeTabId === "game_bank" && <LibraryGameQuestionBankTab />}
      </main>
    </div>
  );
}