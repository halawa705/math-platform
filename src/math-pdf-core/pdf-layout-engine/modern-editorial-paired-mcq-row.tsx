"use client";

/**
 * @file modern-editorial-paired-mcq-row.tsx
 * @description مصيّر صف أسئلة الاختيار من متعدد القصيرة المتجاورة في عمودين داخل القالب المدرسي الحديث،
 * لزيادة استغلال العرض الأفقي لصفحات المذكرة وتقليص الفراغات السفلية دون التأثير على القوالب الأخرى.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 90 سطراً).
 */

import React from "react";
import type { PrintableMathQuestionItem, PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { PDFPrintSettingsStateSSOT } from "../ssot/pdf-print-settings-ssot";
import { ModernEditorialMcqRow } from "./modern-editorial-mcq-row";

export const MODULE_ID_MODERN_EDITORIAL_PAIRED_MCQ_ROW =
  "modern_editorial_paired_mcq_row" as const;

export interface EditorialMcqSlot {
  readonly question: PrintableMathQuestionItem;
  readonly displayNumber: number;
  readonly isSolved: boolean;
  readonly isPracticeDrill?: boolean;
}

export interface ModernEditorialPairedMcqRowProps {
  readonly slots: readonly EditorialMcqSlot[];
  readonly settings: PDFPrintSettingsStateSSOT;
  readonly palette: PrintThemePaletteTokens;
}

export function ModernEditorialPairedMcqRow({
  slots,
  settings,
  palette,
}: ModernEditorialPairedMcqRowProps) {
  if (slots.length === 0) return null;
  const gridColsStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))`,
  };

  return (
    <div style={gridColsStyle} className="w-full items-stretch break-inside-avoid print:break-inside-avoid">
      {slots.map((slot, idx) => (
        <div
          key={slot.question.id || idx}
          style={{
            borderRight: idx > 0 ? `1.2px solid ${palette.borderHex}77` : undefined,
          }}
          className="min-w-0 px-1 flex flex-col"
        >
          <ModernEditorialMcqRow
            question={slot.question}
            displayQuestionNumber={slot.displayNumber}
            settings={settings}
            palette={palette}
            isSolvedMode={slot.isSolved}
            isInsideNarrowHalfColumn={slots.length >= 2}
            isPracticeDrill={slot.isPracticeDrill}
          />
        </div>
      ))}
    </div>
  );
}
