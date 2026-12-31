"use client";

/**
 * @file studio-quality-gate-summary-card.tsx
 * @description بطاقة تقرير الجودة الرياضية الفوري قبل الطباعة (أخضر / أصفر / أحمر)
 * تعرض عدد الأسئلة السليمة والمنبه عليها مع زر انتقال مباشر لتعديل أي سؤال معيب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { useState } from "react";
import type {
  QualityGateIssueCategory,
  SheetQualityGateReport,
} from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import StudioQualityGateRepairPanel, {
  type QualityGateRepairContext,
} from "./studio-quality-gate-repair-panel";
import StudioQualityGateAnswerFixRow from "./studio-quality-gate-answer-fix-row";

const CATEGORY_BADGES: Readonly<Record<QualityGateIssueCategory, string>> = {
  missing_figure: "📐 شكل مفقود أو ناقص",
  figure_warning: "⚠️ مراجعة رسم",
  mcq_or_text: "📝 نص أو اختيارات",
  math_integrity: "🧮 تدقيق رياضي",
  duplicate_question: "🔁 سؤال مكرر",
};

export const MODULE_ID_STUDIO_QUALITY_GATE_SUMMARY_CARD =
  "studio_quality_gate_summary_card" as const;

export interface StudioQualityGateSummaryCardProps {
  readonly report: SheetQualityGateReport;
  readonly onJumpToQuestion?: (questionId: string, formIdx?: number) => void;
  readonly onOpenEditorFromPreview?: () => void;
  readonly onBoostFigureScale?: (questionId: string, formIdx?: number) => void;
  readonly onApplyAnswerFix?: (questionId: string, suggestedAnswerAr: string, formIdx?: number) => void;
  readonly onApplyAllAnswerFixes?: (
    fixes: ReadonlyArray<{
      readonly questionId: string;
      readonly suggestedAnswerAr: string;
      readonly formIdx?: number;
    }>
  ) => void;
  readonly repairContext?: QualityGateRepairContext;
}

export default function StudioQualityGateSummaryCard({
  report,
  onJumpToQuestion,
  onOpenEditorFromPreview,
  onBoostFigureScale,
  onApplyAnswerFix,
  onApplyAllAnswerFixes,
  repairContext,
}: StudioQualityGateSummaryCardProps) {
  const [expanded, setExpanded] = useState<boolean>(report.redCount > 0);

  if (report.totalQuestions === 0) return null;
  const answerFixItems = report.flaggedItems.filter((item) => Boolean(item.answerFixSuggestion));

  const topicStrip = report.topicCoverage.length > 0 && (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pt-1 w-full">
      <span className="text-[10px] font-black opacity-80 shrink-0">📊 تغطية الدروس:</span>
      {report.topicCoverage.map((t) => (
        <span
          key={t.topicAr}
          className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/75 border border-current/15 text-[10px] font-black shrink-0"
        >
          {t.topicAr}: {t.count}
          {t.withFigureCount > 0 ? ` (📐${t.withFigureCount})` : ""}
        </span>
      ))}
    </div>
  );

  if (report.overallStatus === "green") {
    return (
      <div className="print:hidden px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
        <span>🟢 فحص الجودة الرياضي: جميع الأسئلة ({report.totalQuestions}) جاهزة وسليمة للطباعة</span>
        {(report.protectedTheoryCount ?? 0) > 0 && (
          <span title="أسئلة نظرية أو تطلب من الطالب الرسم بيده بدون تسريب الحل" className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/70 text-[var(--brand-gold)] text-[11px]">
            🛡️ محمي بلا رسم (نظري/يدوي): {report.protectedTheoryCount}
          </span>
        )}
        {topicStrip}
      </div>
    );
  }

  const isRed = report.redCount > 0;
  const containerStyle = isRed
    ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100"
    : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100";

  return (
    <div className={`print:hidden p-3 rounded-2xl border space-y-2 ${containerStyle}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-black">
          <span>{isRed ? "🔴" : "🟡"} فحص الجودة قبل الطباعة:</span>
          <span className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/70 text-emerald-700 dark:text-emerald-300">
            🟢 سليم: {report.greenCount}
          </span>
          {report.yellowCount > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/70 text-amber-700 dark:text-amber-300">
              🟡 مراجعة: {report.yellowCount}
            </span>
          )}
          {report.redCount > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/70 text-rose-700 dark:text-rose-300">
              🔴 أخطاء: {report.redCount}
            </span>
          )}
          {(report.protectedTheoryCount ?? 0) > 0 && (
            <span title="أسئلة نظرية أو رسم يدوي محمية عمداً من تسريب الحل" className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/70 text-[var(--brand-gold)]">
              🛡️ محمي بلا رسم: {report.protectedTheoryCount}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {answerFixItems.length >= 2 && onApplyAllAnswerFixes && (
            <button
              type="button"
              onClick={() =>
                onApplyAllAnswerFixes(
                  answerFixItems.map((i) => ({
                    questionId: i.questionId,
                    suggestedAnswerAr: i.answerFixSuggestion!.suggestedAnswerAr,
                    formIdx: i.formIdx,
                  }))
                )
              }
              className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer shadow-xs"
            >
              ✨ تصحيح الكل بعد المراجعة ({answerFixItems.length})
            </button>
          )}
          {onOpenEditorFromPreview && (
            <button
              type="button"
              onClick={onOpenEditorFromPreview}
              className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-current/20 text-[11px] font-black cursor-pointer"
            >
              ✏️ فتح المحرر لإصلاحها
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="min-h-[38px] px-3 rounded-xl bg-white/70 dark:bg-slate-900/60 text-[11px] font-black cursor-pointer"
          >
            {expanded ? "إخفاء التفاصيل" : `عرض التفاصيل (${report.flaggedItems.length})`}
          </button>
        </div>
      </div>

      {topicStrip}

      {repairContext && (
        <StudioQualityGateRepairPanel report={report} repairContext={repairContext} />
      )}

      {expanded && (
        <div className="space-y-1.5 pt-1">
          {report.flaggedItems.map((item) => (
            <div
              key={`${item.formIdx ?? 0}_${item.questionId}`}
              className="p-2 rounded-xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 font-black">
                  <span>
                    {item.status === "red" ? "🔴" : "🟡"}{" "}
                    {item.formTitleAr ? `${item.formTitleAr} — ` : ""}
                    {item.sectionLabelAr ? `${item.sectionLabelAr} ` : ""}
                    سؤال {item.questionNumber}
                  </span>
                  {item.category && (
                    <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-muted)] text-[10px] font-black text-slate-700 dark:text-slate-300">
                      {CATEGORY_BADGES[item.category]}
                    </span>
                  )}
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  {item.reasonsAr.join(" • ")}
                </div>
                {item.answerFixSuggestion && onApplyAnswerFix && (
                  <StudioQualityGateAnswerFixRow
                    suggestion={item.answerFixSuggestion}
                    numeralMode={repairContext?.numeralMode}
                    notationLanguage={repairContext?.notationLanguage}
                    onApplyFix={() =>
                      onApplyAnswerFix(item.questionId, item.answerFixSuggestion!.suggestedAnswerAr, item.formIdx)
                    }
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {item.canAutoZoomFigure && onBoostFigureScale && (
                  <button
                    type="button"
                    onClick={() => onBoostFigureScale(item.questionId, item.formIdx)}
                    className="min-h-[44px] sm:min-h-[40px] px-3 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-fg)] text-[11px] font-black shrink-0 cursor-pointer"
                  >
                    🔍 تكبير الشكل +15%
                  </button>
                )}
                {onJumpToQuestion && (
                  <button
                    type="button"
                    onClick={() => onJumpToQuestion(item.questionId, item.formIdx)}
                    className="min-h-[44px] sm:min-h-[40px] px-3 rounded-xl bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-[11px] font-black shrink-0 cursor-pointer"
                  >
                    ✏️ عدّل السؤال
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
