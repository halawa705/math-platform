"use client";

/**
 * @file pdf-template-isolated-router.tsx
 * @description موجّه العزل التام لقوالب الطباعة الثلاثة:
 * يفصل تشغيل القالب المدرسي الحديث (`ModernEditorialTemplatePacker`) عن القالب السيادي المعاصر
 * وقالب ورقة الامتحان الرسمي (`TwoColumnNewspaperPacker` و`MultiFormNewspaperPacker`)
 * بحيث لا تقيّد قوانين قالبٍ ما القوالب الأخرى.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import React from "react";
import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import ModernEditorialTemplatePacker from "@math-pdf-core/pdf-layout-engine/modern-editorial-template-packer";
import TwoColumnNewspaperPacker from "@math-pdf-core/pdf-layout-engine/two-column-newspaper-packer";
import MultiFormNewspaperPacker from "@math-pdf-core/pdf-layout-engine/multi-form-newspaper-packer";

export const MODULE_ID_PDF_TEMPLATE_ISOLATED_ROUTER =
  "pdf_template_isolated_router" as const;

export interface PDFTemplateIsolatedRouterProps {
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly customForms?: readonly PrintableExamFormGroup[];
  readonly selectedFormId: string;
  readonly gradeNameAr: string;
  readonly sheetContainerRef: React.RefObject<HTMLDivElement | null>;
  readonly onPagesCountChange: (n: number) => void;
  readonly onAutoFitResolvedLines: (lines: number) => void;
  readonly onAutoFitResolvedFontPt: (fontPt: number) => void;
  readonly onSweepingChange?: (isSweeping: boolean) => void;
  readonly hideTeacherDiagnostics?: boolean;
  readonly children?: React.ReactNode;
}

export default function PDFTemplateIsolatedRouter({
  settings,
  questions,
  customForms,
  selectedFormId,
  gradeNameAr,
  sheetContainerRef,
  onPagesCountChange,
  onAutoFitResolvedLines,
  onAutoFitResolvedFontPt,
  onSweepingChange,
  hideTeacherDiagnostics = false,
  children,
}: PDFTemplateIsolatedRouterProps) {
  if (customForms && customForms.length > 0) {
    if (selectedFormId === "all") {
      return (
        <MultiFormNewspaperPacker
          forms={customForms}
          settings={settings}
          subtitleAr={gradeNameAr}
          sheetContainerRef={sheetContainerRef}
          onPagesCountChange={onPagesCountChange}
          onAutoFitResolvedLines={onAutoFitResolvedLines}
          onAutoFitResolvedFontPt={onAutoFitResolvedFontPt}
          onSweepingChange={onSweepingChange}
          hideTeacherDiagnostics={hideTeacherDiagnostics}
        >
          {children}
        </MultiFormNewspaperPacker>
      );
    }
    const activeForm = customForms.find((f) => f.formId === selectedFormId) || customForms[0];
    const formSettings: PDFPrintSettingsStateSSOT = {
      ...settings,
      customDocumentTitle: activeForm.fullDocumentTitleAr,
    };
    if ((formSettings.paperTemplateId ?? "modern_editorial_handout") === "modern_editorial_handout") {
      return (
        <ModernEditorialTemplatePacker
          settings={formSettings}
          questions={activeForm.questions}
          subtitleAr={gradeNameAr}
          sheetContainerRef={sheetContainerRef}
          onPagesCountChange={onPagesCountChange}
          onAutoFitResolvedLines={onAutoFitResolvedLines}
          onAutoFitResolvedFontPt={onAutoFitResolvedFontPt}
          onSweepingChange={onSweepingChange}
          hideTeacherDiagnostics={hideTeacherDiagnostics}
        >
          {children}
        </ModernEditorialTemplatePacker>
      );
    }
    return (
      <TwoColumnNewspaperPacker
        settings={formSettings}
        questions={activeForm.questions}
        subtitleAr={gradeNameAr}
        sheetContainerRef={sheetContainerRef}
        onPagesCountChange={onPagesCountChange}
        onAutoFitResolvedLines={onAutoFitResolvedLines}
        onAutoFitResolvedFontPt={onAutoFitResolvedFontPt}
        onSweepingChange={onSweepingChange}
        hideTeacherDiagnostics={hideTeacherDiagnostics}
      >
        {children}
      </TwoColumnNewspaperPacker>
    );
  }

  if ((settings.paperTemplateId ?? "modern_editorial_handout") === "modern_editorial_handout") {
    return (
      <ModernEditorialTemplatePacker
        settings={settings}
        questions={questions}
        subtitleAr={gradeNameAr}
        sheetContainerRef={sheetContainerRef}
        onPagesCountChange={onPagesCountChange}
        onAutoFitResolvedLines={onAutoFitResolvedLines}
        onAutoFitResolvedFontPt={onAutoFitResolvedFontPt}
        onSweepingChange={onSweepingChange}
        hideTeacherDiagnostics={hideTeacherDiagnostics}
      >
        {children}
      </ModernEditorialTemplatePacker>
    );
  }

  return (
    <TwoColumnNewspaperPacker
      settings={settings}
      questions={questions}
      subtitleAr={gradeNameAr}
      sheetContainerRef={sheetContainerRef}
      onPagesCountChange={onPagesCountChange}
      onAutoFitResolvedLines={onAutoFitResolvedLines}
      onAutoFitResolvedFontPt={onAutoFitResolvedFontPt}
      onSweepingChange={onSweepingChange}
      hideTeacherDiagnostics={hideTeacherDiagnostics}
    >
      {children}
    </TwoColumnNewspaperPacker>
  );
}
