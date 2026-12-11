"use client";

/**
 * @file studio-meter-tape-quick-upgrade-button.tsx
 * @description زر ترقية سريعة بنقرة واحدة داخل محرر الأسئلة لتحويل أسئلة شريط القياس النصية القديمة
 * إلى رسم متجهي دقيق لمقياس المتر بالسهم (`meter_tape_measure`) دون الحاجة لإعادة الاستيراد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 55 سطراً).
 */

import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import {
  buildUpgradedMeterTapeQuestionPatch,
  detectMeterTapeReadingFromQuestionText,
  formatMeterTapeDetectionArabic,
} from "@math-pdf-core/geometry-engine/elementary-visuals/meter-tape-prose-quick-upgrader";

export const MODULE_ID_STUDIO_METER_TAPE_QUICK_UPGRADE_BUTTON =
  "studio_meter_tape_quick_upgrade_button" as const;

export interface StudioMeterTapeQuickUpgradeButtonProps {
  readonly question: PrintableMathQuestionItem;
  readonly numeralMode: NumeralDisplayMode;
  readonly onUpgrade: (updated: PrintableMathQuestionItem) => void;
}

export default function StudioMeterTapeQuickUpgradeButton({
  question,
  numeralMode,
  onUpgrade,
}: StudioMeterTapeQuickUpgradeButtonProps) {
  const hasVisibleFigure = Boolean(
    question.geometryFigure || question.graphSpec || question.rawSvgMarkup
  );
  if (hasVisibleFigure) return null;

  const detected = detectMeterTapeReadingFromQuestionText(question.promptAr);
  if (!detected) return null;

  const label = formatMeterTapeDetectionArabic(detected, numeralMode);

  return (
    <div dir="rtl" className="pt-1">
      <button
        type="button"
        onClick={() => onUpgrade(buildUpgradedMeterTapeQuestionPatch(question, numeralMode))}
        className="w-full sm:w-auto min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 border border-sky-300 dark:border-sky-700 text-sky-900 dark:text-sky-100 text-xs font-black cursor-pointer transition flex items-center justify-center gap-1.5"
      >
        <span>📏 ترقية سريعة: إضافة رسم مقياس المتر ({label})</span>
      </button>
    </div>
  );
}
