"use client";

/**
 * @file studio-worksheet-publish-to-students-bar.tsx
 * @description شريط ذري لوسم ورقة العمل الحالية كـ «منشورة لطلاب الصف» مع تضمين الرسوم الهندسية والبيانية
 * والتحقق الفعلي من نجاح الحفظ السحابي قبل إظهار رسالة النجاح.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import { useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import {
  publishRemedialWorksheetToStudentsAsyncSSOT,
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
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (parsedQuestions.length === 0) return null;

  const handlePublish = async () => {
    setIsPublishing(true);
    setErrorMsg(null);
    try {
      const cleanScope =
        lessonsScopeAr.replace(/^مراجعة أخطاء\s*—\s*/, "").trim() || lessonsScopeAr;
      const { record, cloudSynced } = await publishRemedialWorksheetToStudentsAsyncSSOT({
        gradeId,
        gradeNameAr,
        branchNameAr,
        titleAr: `ورقة مراجعة وتدريب — ${cleanScope}`,
        lessonsScopeAr: cleanScope,
        questionsCount: parsedQuestions.length,
        questions: parsedQuestions.map((q) => {
          const figSvg =
            q.geometryFigure || q.graphSpec || q.rawSvgMarkup
              ? renderQuestionFigureSvg(q, {
                  widthPx: 260,
                  heightPx: 175,
                  backgroundColorHex: "#FFFFFF",
                  strokeColorHex: "#0F172A",
                  accentColorHex: "#0D9488",
                }) || undefined
              : undefined;
          return {
            displayOrder: q.questionNumber,
            promptAr: q.promptAr,
            choicesAr: q.mcqChoicesAr ? [...q.mcqChoicesAr] : undefined,
            ...(figSvg ? { figureSvgMarkup: figSvg } : {}),
          };
        }),
      });
      if (!cloudSynced) {
        setErrorMsg("تعذر حفظ الورقة على السحابة — تأكد من الاتصال وحاول مجدداً.");
        return;
      }
      setPublishedId(record.id);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = () => {
    if (!publishedId) return;
    unpublishRemedialWorksheetSSOT(publishedId);
    setPublishedId(null);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)]/75 border border-[var(--brand-gold)]/45 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                ? "يستطيع الطلاب الآن فتحها وحلها أو طباعتها بالرسوم من بوابة الطالب."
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
            disabled={isPublishing}
            onClick={() => void handlePublish()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs disabled:opacity-60"
          >
            <PlatformVectorIcon name="rocket" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
            <span>{isPublishing ? "جارٍ النشر..." : "نشر للطلاب الآن"}</span>
          </button>
        )}
      </div>
      {errorMsg && (
        <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">{errorMsg}</p>
      )}
    </div>
  );
}
