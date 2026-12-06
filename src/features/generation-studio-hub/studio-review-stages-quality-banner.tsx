"use client";

/**
 * @file studio-review-stages-quality-banner.tsx
 * @description شارة فحص جودة ردود المراجعة النهائية (تطابق أعداد اختر/مقالي واكتمال حلول المرحلة ٣) قبل المعاينة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { ReviewStagesQualityReport } from "@math-pdf-core/ingestion/review-stages-quality-auditor";

export const MODULE_ID_STUDIO_REVIEW_STAGES_QUALITY_BANNER =
  "studio_review_stages_quality_banner" as const;

export interface StudioReviewStagesQualityBannerProps {
  readonly report: ReviewStagesQualityReport;
}

export default function StudioReviewStagesQualityBanner({
  report,
}: StudioReviewStagesQualityBannerProps) {
  if (!report.hasAnyReply) return null;

  const isOk = report.status === "ok";
  const boxCls = isOk
    ? "border-emerald-300/80 dark:border-emerald-700/60 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200"
    : "border-amber-300/90 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200";
  const pillCls = isOk
    ? "bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200"
    : "bg-amber-100/90 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200";

  return (
    <div dir="rtl" className={`rounded-2xl border p-3 space-y-2 ${boxCls}`}>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
        <span>{isOk ? "✅" : "⚠️"}</span>
        {(report.expectedMcqCount > 0 || report.extractedMcqCount > 0) && (
          <span className={`px-2 py-0.5 rounded-full ${pillCls}`}>
            اختر: {report.extractedMcqCount}/{report.expectedMcqCount}
          </span>
        )}
        {(report.expectedEssayCount > 0 || report.extractedEssayCount > 0) && (
          <span className={`px-2 py-0.5 rounded-full ${pillCls}`}>
            مقالي: {report.extractedEssayCount}/{report.expectedEssayCount}
          </span>
        )}
        {report.hasStage3 && report.extractedEssayCount > 0 && (
          <span className={`px-2 py-0.5 rounded-full ${pillCls}`}>
            حلول المقالي: {report.matchedEssaySolutionsCount}/{report.extractedEssayCount}
          </span>
        )}
        {report.autoSynthesizedSolutionGraphCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-sky-100/90 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200">
            📊 تمثيل بياني للحل: {report.autoSynthesizedSolutionGraphCount}
          </span>
        )}
      </div>

      {report.warningsAr.length > 0 && (
        <ul className="space-y-1 text-[11px] leading-relaxed list-disc pr-4">
          {report.warningsAr.map((w, idx) => (
            <li key={idx}>{w}</li>
          ))}
        </ul>
      )}

      {report.infoNoticesAr.length > 0 && (
        <ul className="space-y-1 text-[11px] leading-relaxed list-disc pr-4 text-sky-900 dark:text-sky-200">
          {report.infoNoticesAr.map((msg, idx) => (
            <li key={idx}>{msg}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
