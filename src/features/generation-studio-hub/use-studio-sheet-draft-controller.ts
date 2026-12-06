"use client";

/**
 * @file use-studio-sheet-draft-controller.ts
 * @description خطاف ذري لإدارة مسودة الأسئلة/النماذج المحفوظة والتعافي التلقائي عبر أحدث إصدار لمحرك الهندسة في الاستوديو.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import { useCallback, useEffect, useState } from "react";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { loadPersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import {
  CURRENT_ENGINE_HEAL_VERSION,
  clearStudioEditedSheetDraft,
  loadStudioEditedSheetDraft,
  loadStudioEditedSheetDraftAsync,
  saveStudioEditedSheetDraft,
} from "@/core/ssot/studio-edited-sheet-draft-storage";
import { rehealSavedDraftWithLatestEngine } from "@/core/ssot/studio-saved-draft-engine-rehealer";
import { loadStudioGlobalContextSSOT, saveStudioGlobalContextSSOT } from "@/core/ssot/studio-state-persistence-ssot";
import type { StudioActivePane } from "./studio-mobile-pane-floating-switch";

export const MODULE_ID_USE_STUDIO_SHEET_DRAFT_CONTROLLER =
  "use_studio_sheet_draft_controller" as const;

export function useStudioSheetDraftController(params: {
  readonly activeTabId: string;
  readonly isClientHydrated: boolean;
  readonly branchId: MathBranchId;
  readonly gradeId: string;
  readonly notationLanguage: MathNotationLanguage;
  readonly sheetTitleRef: React.MutableRefObject<string>;
  readonly setSheetTitle: (t: string) => void;
  readonly setPane: (pane: StudioActivePane) => void;
}) {
  const { activeTabId, isClientHydrated, branchId, gradeId, notationLanguage, sheetTitleRef, setSheetTitle, setPane } = params;
  const [sheetQuestions, setSheetQuestions] = useState<readonly PrintableMathQuestionItem[] | undefined>(undefined);
  const [sheetForms, setSheetForms] = useState<readonly PrintableExamFormGroup[] | undefined>(undefined);
  const [hasSavedDraft, setHasSavedDraft] = useState<boolean>(false);

  useEffect(() => {
    if (!isClientHydrated) return;
    let cancelled = false;
    const savedSync = loadStudioEditedSheetDraft(activeTabId);
    const applyDraft = (draft: NonNullable<typeof savedSync>) => {
      const { draft: healed, healedCount } = rehealSavedDraftWithLatestEngine(draft, {
        branchId,
        gradeId,
        notationLanguage,
        numeralMode: loadPersistedPDFPrintSettingsSSOT().numeralMode,
      });
      if (healedCount > 0) saveStudioEditedSheetDraft(healed);
      setSheetQuestions(healed.questions);
      setSheetForms(healed.forms);
      if (healed.sheetTitle) setSheetTitle(healed.sheetTitle);
      setHasSavedDraft(true);
      const savedPane = loadStudioGlobalContextSSOT().activePane;
      if (savedPane === "inspect" || savedPane === "preview") setPane(savedPane);
    };
    if (savedSync) applyDraft(savedSync);
    else {
      setSheetQuestions(undefined);
      setSheetForms(undefined);
      setHasSavedDraft(false);
    }
    void loadStudioEditedSheetDraftAsync(activeTabId).then((savedAsync) => {
      if (cancelled || !savedAsync) return;
      if (!savedSync || Date.parse(savedAsync.savedAtIso || "") > Date.parse(savedSync.savedAtIso || "")) {
        applyDraft(savedAsync);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTabId, isClientHydrated]);

  const persistDraftForTab = useCallback(
    (nextQuestions?: readonly PrintableMathQuestionItem[], nextForms?: readonly PrintableExamFormGroup[], nextTitle?: string) => {
      saveStudioEditedSheetDraft({
        tabId: activeTabId,
        sheetTitle: nextTitle ?? sheetTitleRef.current,
        questions: nextQuestions,
        forms: nextForms,
        engineHealVersion: CURRENT_ENGINE_HEAL_VERSION,
        savedAtIso: new Date().toISOString(),
      });
      setHasSavedDraft(true);
    },
    [activeTabId, sheetTitleRef]
  );

  const replaceSheetContent = useCallback(
    (next: { readonly questions?: readonly PrintableMathQuestionItem[]; readonly forms?: readonly PrintableExamFormGroup[] }) => {
      setSheetQuestions(next.questions);
      setSheetForms(next.forms);
      persistDraftForTab(next.questions, next.forms);
    },
    [persistDraftForTab]
  );

  const clearCurrentDraft = useCallback(() => {
    clearStudioEditedSheetDraft(activeTabId);
    setSheetQuestions(undefined);
    setSheetForms(undefined);
    setHasSavedDraft(false);
    setPane("builder");
    saveStudioGlobalContextSSOT({ activePane: "builder" });
  }, [activeTabId, setPane]);

  return {
    sheetQuestions,
    setSheetQuestions,
    sheetForms,
    setSheetForms,
    hasSavedDraft,
    persistDraftForTab,
    replaceSheetContent,
    clearCurrentDraft,
  };
}
