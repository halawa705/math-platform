"use client";

/**
 * @file pdf-controls-grouped-tool-panel.tsx
 * @description لوحة أدوات تخصيص الورقة المنظمة في 3 تبويبات واضحة بلا تكرار أو حشو:
 * 🎨 التنسيق والورقة | 🏷️ الترويسة والتذييل | ✒️ العلامة المائية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 165 سطراً).
 */

import { useState, type ReactNode } from "react";
import type { PDFPrintSettingsStateSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import SegmentedWorkspaceTabsBar, {
  type SegmentedTabItem,
} from "@/components/global-ui/segmented-workspace-tabs-bar";
import PDFNumeralSystemSwitch from "./pdf-numeral-system-switch";
import PDFFontFamilySelector from "./pdf-font-family-selector";
import PDFColorThemeSelector from "./pdf-color-theme-selector";
import PDFColumnsLayoutToggle from "./pdf-columns-layout-toggle";
import PDFAnswerSpaceStyleSelector from "./pdf-answer-space-style-selector";
import PDFEssayAnswerLinesControl from "./pdf-essay-answer-lines-control";
import PDFNotationDirectionSwitch from "./pdf-notation-direction-switch";
import PDFHeaderBrandingEditor from "./pdf-header-branding-editor";
import PDFPaperTemplateSelector from "./pdf-paper-template-selector";
import PDFWatermarkControl from "./pdf-watermark-control";
import PDFWorksheetTableDrillToggle from "./pdf-worksheet-table-drill-toggle";
import PDFSolutionStepsStyleToggle from "./pdf-solution-steps-style-toggle";
import PDFExamEssayAutoFillToggle from "./pdf-exam-essay-autofill-toggle";

export const MODULE_ID_PDF_CONTROLS_GROUPED_TOOL_PANEL =
  "pdf_controls_grouped_tool_panel" as const;

export interface PDFControlsGroupedToolPanelProps {
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly orientationRecommendationAr?: string;
  readonly onChangeSettings: (next: PDFPrintSettingsStateSSOT) => void;
  readonly onApplyHeaderChanges?: () => void;
}

const GROUP_TABS: readonly SegmentedTabItem[] = [
  { id: "format", labelAr: "التنسيق والورقة", icon: "palette" },
  { id: "header", labelAr: "الترويسة والتذييل", icon: "tag" },
  { id: "watermark", labelAr: "العلامة المائية", icon: "pen" },
];

function ToolRow({ labelAr, children }: { readonly labelAr: string; readonly children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">{labelAr}</div>
      <div className="w-full overflow-x-auto pb-0.5">{children}</div>
    </div>
  );
}

export default function PDFControlsGroupedToolPanel({
  settings,
  onChangeSettings,
  onApplyHeaderChanges,
}: PDFControlsGroupedToolPanelProps) {
  const [activeGroup, setActiveGroup] = useState<string>("format");
  const set = (patch: Partial<PDFPrintSettingsStateSSOT>) =>
    onChangeSettings({ ...settings, ...patch });

  return (
    <div className="p-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-3">
      <SegmentedWorkspaceTabsBar tabs={GROUP_TABS} activeTabId={activeGroup} onSelectTab={setActiveGroup} />

      {activeGroup === "format" && (
        <div className="space-y-3">
          <ToolRow labelAr="قالب الورقة">
            <PDFPaperTemplateSelector
              selectedTemplateId={settings.paperTemplateId ?? "modern_editorial_handout"}
              onSelectTemplate={(paperTemplateId) => set({ paperTemplateId })}
            />
          </ToolRow>
          <ToolRow labelAr="السمة اللونية">
            <PDFColorThemeSelector
              currentThemeId={settings.colorThemeId}
              onChangeThemeId={(colorThemeId) => set({ colorThemeId })}
            />
          </ToolRow>
          <ToolRow labelAr="نوع الخط">
            <PDFFontFamilySelector
              selectedFontId={settings.fontFamilyId}
              onSelectFont={(fontFamilyId) => set({ fontFamilyId })}
            />
          </ToolRow>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ToolRow labelAr="الأرقام">
              <PDFNumeralSystemSwitch
                currentMode={settings.numeralMode}
                onChangeMode={(numeralMode) => set({ numeralMode })}
              />
            </ToolRow>
            <ToolRow labelAr="رموز الرياضيات">
              <PDFNotationDirectionSwitch
                currentNotation={settings.notationLanguage}
                onChangeNotation={(notationLanguage) => set({ notationLanguage })}
              />
            </ToolRow>
          </div>
          <ToolRow labelAr="شكل خطوات الحل">
            <PDFSolutionStepsStyleToggle
              currentStyle={settings.solutionStepsStyle ?? "numbered_badges"}
              onChangeStyle={(solutionStepsStyle) => set({ solutionStepsStyle })}
            />
          </ToolRow>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ToolRow labelAr="مساحة حل الطالب">
              <PDFAnswerSpaceStyleSelector
                currentStyle={settings.answerSpaceStyle}
                onChangeStyle={(answerSpaceStyle) => set({ answerSpaceStyle })}
              />
            </ToolRow>
            {settings.answerSpaceStyle !== "hidden" && (
              <ToolRow labelAr="عدد السطور الفارغة للمقالي">
                <PDFEssayAnswerLinesControl
                  currentCount={settings.essayAnswerLinesCount ?? 3}
                  onChangeCount={(essayAnswerLinesCount) =>
                    set({ essayAnswerLinesCount, hasManualEssayLinesLock: true })
                  }
                />
              </ToolRow>
            )}
          </div>
          {settings.answerSpaceStyle !== "hidden" && (
            <PDFExamEssayAutoFillToggle
              enabled={settings.autoFillExamEssaySpace !== false}
              onToggle={(autoFillExamEssaySpace) => set({ autoFillExamEssaySpace })}
            />
          )}
          {settings.paperTemplateId === "classic_sovereign" && (
            <ToolRow labelAr="الأعمدة (خاص بالقالب السيادي)">
              <PDFColumnsLayoutToggle
                columnsCount={settings.columnsCount}
                showDivider={settings.showColumnDivider}
                onChangeColumns={(columnsCount) => set({ columnsCount })}
                onToggleDivider={(showColumnDivider) => set({ showColumnDivider })}
              />
            </ToolRow>
          )}
          <ToolRow labelAr="جدول قوانين ورقة العمل">
            <PDFWorksheetTableDrillToggle
              enabled={Boolean(settings.maskWorksheetLawsForStudent)}
              onToggle={(maskWorksheetLawsForStudent) => set({ maskWorksheetLawsForStudent })}
            />
          </ToolRow>
        </div>
      )}

      {activeGroup === "header" && (
        <PDFHeaderBrandingEditor settings={settings} onChange={set} onApplyAndSave={onApplyHeaderChanges} />
      )}

      {activeGroup === "watermark" && (
        <PDFWatermarkControl settings={settings} onChange={set} />
      )}
    </div>
  );
}
