"use client";

/**
 * @file studio-worksheet-publish-to-students-bar.tsx
 * @description شريط ذري لوسم ورقة العمل الحالية كـ «منشورة لطلاب الصف» لتظهر فوراً في بوابة الطالب للتحميل والحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import {
  publishRemedialWorksheetToStudentsSSOT,
  unpublishRemedialWorksheetSSOT,
} from "@/core/ssot/published-remedial-worksheets-ssot";

export const MODULE_ID_STUDIO_WORKSHEET_PUBLISH_TO_STUDENTS_BAR =
  "studio_worksheet_publish_to_students_bar" as const;

export interface StudioWorksheetPublishToStudentsBarProps {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly branchNameAr: string;
  readonly lessonsScopeAr: string;
  readonly parsedQuestions: readonly PrintableMathQuestionItem[];
}

export default function StudioWorksheetPublishToStudentsBar({
  gradeId,
  gradeNameAr,
  branchNameAr,
  lessonsScopeAr,
  parsedQuestions,
}: StudioWorksheetPublishToStudentsBarProps) {
  const [publishedId, setPublishedId] = useState<string | null>(null);

  if (parsedQuestions.length === 0) return null;

  const handlePublish = () => {
    const cleanScope = lessonsScopeAr.replace(/^مراجعة أخطاء\s*—\s*/, "").trim() || lessonsScopeAr;
    const record = publishRemedialWorksheetToStudentsSSOT({
      gradeId,
      gradeNameAr,
      branchNameAr,
      titleAr: `ورقة مراجعة وتدريب — ${cleanScope}`,
      lessonsScopeAr: cleanScope,
      questionsCount: parsedQuestions.length,
      questions: parsedQuestions.map((q) => ({
        displayOrder: q.questionNumber,
        promptAr: q.promptAr,
        choicesAr: q.mcqChoicesAr ? [...q.mcqChoicesAr] : undefined,
      })),
    });
    setPublishedId(record.id);
  };

  const handleUnpublish = () => {
    if (!publishedId) return;
    unpublishRemedialWorksheetSSOT(publishedId);
    setPublishedId(null);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)]/75 border border-[var(--brand-gold)]/45 flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0 flex items-center gap-2">
        <span className="w-8 h-8 rounded-xl bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] flex items-center justify-center shrink-0">
          <PlatformVectorIcon name="share" className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-black text-[var(--text-primary)] truncate">
            {publishedId
              ? `تم نشر الورقة في صفحة طلاب ${gradeNameAr}`
              : `نشر ورقة المراجعة (${parsedQuestions.length} سؤال) لطلاب ${gradeNameAr}`}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-secondary)] truncate">
            {publishedId
              ? "يستطيع الطلاب الآن فتحها وحلها أو طباعتها من بوابة الطالب."
              : "تظهر للطلاب كـ «ورقة مراجعة مخصصة» في صفحتهم بدون نموذج الإجابة."}
          </div>
        </div>
      </div>

      {publishedId ? (
        <button
          type="button"
          onClick={handleUnpublish}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-black text-rose-700 dark:text-rose-300 cursor-pointer shrink-0"
        >
          تراجع عن النشر
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePublish}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
        >
          <PlatformVectorIcon name="rocket" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
          <span>نشر للطلاب الآن</span>
        </button>
      )}
    </div>
  );
}
