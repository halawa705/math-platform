"use client";

/**
 * @file exam-number-line-answer-drawer.tsx
 * @description درج تفاعلي يفتح تلقائياً لخط الأعداد أمام الطالب في الاختبار الإلكتروني والواجب عند وجود سؤال رسم على خط الأعداد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { useState } from "react";
import InteractiveNumberLineAnswerPad from "@/features/electronic-exams-hub/interactive-number-line-answer-pad";
import type { NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_EXAM_NUMBER_LINE_ANSWER_DRAWER =
  "exam_number_line_answer_drawer" as const;

export interface ExamNumberLineAnswerDrawerProps {
  readonly promptArabic?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly defaultOpen?: boolean;
  readonly onInsertAnswerText: (formattedAnswer: string) => void;
}

export default function ExamNumberLineAnswerDrawer({
  promptArabic = "",
  numeralMode = "western",
  defaultOpen = true,
  onInsertAnswerText,
}: ExamNumberLineAnswerDrawerProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl border border-[var(--brand-gold)]/45 bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] text-xs font-black text-[var(--brand-primary)] cursor-pointer flex items-center justify-between"
      >
        <span>📏 خط الأعداد التفاعلي الجاهز للرسم</span>
        <span>{open ? "إخفاء ▲" : "فتح خط الأعداد ▼"}</span>
      </button>
      {open && (
        <InteractiveNumberLineAnswerPad
          promptArabic={promptArabic}
          numeralMode={numeralMode}
          onInsertAnswerText={onInsertAnswerText}
        />
      )}
    </div>
  );
}
