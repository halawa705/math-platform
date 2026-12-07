"use client";

/**
 * @file exam-mode-selection-gate.tsx
 * @description شاشة اختيار وضع أداء الاختبار قبل البدء بالهوية الموحدة («وضع الاختبار الرسمي» أو «وضع التدريب الفوري»).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 120 سطراً).
 */

import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { OnlineExamSessionMode } from "@/core/auth/exam-attempt-state-server-store";
import ExamExpiryCountdownPill from "@/features/electronic-exams-hub/exam-expiry-countdown-pill";

export const MODULE_ID_EXAM_MODE_SELECTION_GATE =
  "exam_mode_selection_gate" as const;

export interface ExamModeSelectionGateProps {
  readonly examTitleAr: string;
  readonly questionsCount: number;
  readonly durationMinutes: number;
  readonly expiresAtIso: string;
  readonly startingMode: OnlineExamSessionMode | null;
  readonly onSelectMode: (mode: OnlineExamSessionMode) => void;
}

export default function ExamModeSelectionGate({
  examTitleAr,
  questionsCount,
  durationMinutes,
  expiresAtIso,
  startingMode,
  onSelectMode,
}: ExamModeSelectionGateProps) {
  return (
    <div className="p-5 sm:p-6 rounded-3xl platform-card space-y-5">
      <div className="space-y-2 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[var(--brand-primary)] text-xs font-black">
          <PlatformVectorIcon name="target" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
          <span>اختر نظام الحل المناسب لك لهذا الاختبار</span>
        </div>
        <h2 className="text-base sm:text-lg font-black text-[var(--text-primary)]">
          {examTitleAr} ({questionsCount} أسئلة)
        </h2>
        <div className="flex justify-center">
          <ExamExpiryCountdownPill
            durationMinutes={durationMinutes}
            expiresAtIso={expiresAtIso}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <button
          type="button"
          disabled={startingMode !== null}
          onClick={() => onSelectMode("exam")}
          className="text-right p-4 sm:p-5 rounded-3xl border-2 border-[var(--border-hairline)] bg-[var(--bg-surface-muted)]/55 hover:border-[var(--brand-primary)] transition-all space-y-2.5 cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm sm:text-base font-black text-[var(--text-primary)] flex items-center gap-1.5">
              <PlatformVectorIcon name="pen" className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>وضع الاختبار الرسمي</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--hero-bg)] text-[var(--hero-fg)] text-[10px] font-black">
              مرن بالمراجعة
            </span>
          </div>
          <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
            يمكنك التنقل بحرية بين أرقام الأسئلة وتعديل إجاباتك في أي وقت قبل التسليم النهائي (تظهر الأسئلة المحلولة باللون الأخضر وغير المحلولة باهتة)، وتظهر الإجابات الصحيحة وخطوات الحل كاملة بعد انتهاء الاختبار.
          </p>
          <div className="pt-1 text-xs font-black text-[var(--brand-primary)] flex items-center gap-1">
            <span>{startingMode === "exam" ? "جارٍ بدء وضع الاختبار..." : "ابدأ الآن بوضع الاختبار"}</span>
            {startingMode !== "exam" && <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />}
          </div>
        </button>

        <button
          type="button"
          disabled={startingMode !== null}
          onClick={() => onSelectMode("training")}
          className="text-right p-4 sm:p-5 rounded-3xl border-2 border-[var(--border-hairline)] bg-[var(--bg-surface-muted)]/55 hover:border-[var(--brand-gold)] transition-all space-y-2.5 cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm sm:text-base font-black text-[var(--text-primary)] flex items-center gap-1.5">
              <PlatformVectorIcon name="zap" className="w-4 h-4 text-[var(--brand-gold)]" />
              <span>وضع التدريب الفوري</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] text-[10px] font-black">
              اتجاه واحد
            </span>
          </div>
          <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
            تظهر لك الإجابة الصحيحة وخطوات الحل فور تأكيد إجابة كل سؤال (حدود خضراء للصح وحمراء للخطأ)، ولا يمكن الرجوع لتعديل أي سؤال سابق تم تأكيده.
          </p>
          <div className="pt-1 text-xs font-black text-[var(--brand-gold)] flex items-center gap-1">
            <span>{startingMode === "training" ? "جارٍ بدء وضع التدريب..." : "ابدأ الآن بوضع التدريب"}</span>
            {startingMode !== "training" && <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />}
          </div>
        </button>
      </div>

      <div className="p-3.5 rounded-2xl bg-[var(--podium-first-bg)] border border-[var(--podium-first-border)]/55 text-[11px] sm:text-xs font-bold text-[var(--text-primary)] leading-relaxed flex items-start gap-2">
        <PlatformVectorIcon name="pin" className="w-4 h-4 text-[var(--brand-gold)] shrink-0 mt-0.5" />
        <span>
          <strong>قواعد المحاولة:</strong> يُثبَّت اختيارك في هذا الاختبار فقط ولا يمكن تغييره بعد البدء، وتظهر لك هذه الشاشة مجدداً في كل اختبار قادم لتجربة ما يناسبك. كما تُحتسب الدرجة الرسمية من <strong>المحاولة الأولى فقط</strong> ويمكنك بعدها إعادة التدرب بأي عدد من المرات دون تغيير درجتك.
        </span>
      </div>
    </div>
  );
}
