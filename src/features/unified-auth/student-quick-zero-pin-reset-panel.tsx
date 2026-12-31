"use client";

/**
 * @file student-quick-zero-pin-reset-panel.tsx
 * @description إعادة تعيين كلمة السر مؤقتاً إلى (000000) بالتحقق من الاسم + هاتف ولي الأمر + الصف الدراسي،
 * مع زر دخول فوري لإجبار الطالب على اختيار رقم سري جديد قوي.
 *
 * TODO(SECURITY-HARDENING-FUTURE):
 * هذه الواجهة مناسبة لنطاق التطبيق الحالي (~10 مجموعات خاصة). يجب ترقيتها لاحقاً لرمز تحقق OTP
 * مرسل إلى ولي الأمر (WhatsApp/Telegram/SMS) قبل التوسع العام.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { useState } from "react";
import type { CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import type { ApprovedResetStudentInfo } from "./student-pin-reset-inline-panel";

export interface StudentQuickZeroPinResetPanelProps {
  readonly enabledGrades: readonly CurriculumGradeNode[];
  readonly initialFullName?: string;
  readonly initialParentPhone?: string;
  readonly initialGradeId?: string;
  readonly onTempZeroReady: (student: ApprovedResetStudentInfo) => void;
  readonly onCancel: () => void;
}

export default function StudentQuickZeroPinResetPanel({
  enabledGrades,
  initialFullName = "",
  initialParentPhone = "",
  initialGradeId = "prep-3",
  onTempZeroReady,
  onCancel,
}: StudentQuickZeroPinResetPanelProps) {
  const [fullNameAr, setFullNameAr] = useState(initialFullName);
  const [parentPhone, setParentPhone] = useState(initialParentPhone);
  const [gradeId, setGradeId] = useState(initialGradeId);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [readyStudent, setReadyStudent] = useState<ApprovedResetStudentInfo | null>(null);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (fullNameAr.trim().length < 2 || parentPhone.trim().length < 10) {
      setErrorMsg("أدخل الاسم ورقم هاتف ولي الأمر واختر الصف الدراسي.");
      return;
    }
    setIsBusy(true);
    try {
      const res = await fetch("/api/auth/student-quick-zero-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullNameAr: fullNameAr.trim(),
          parentPhone: parentPhone.trim(),
          gradeId,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        resetToken?: string;
        student?: ApprovedResetStudentInfo;
        error?: string;
      };
      if (res.ok && data.success && data.student) {
        setReadyStudent({
          ...data.student,
          ...(data.resetToken ? { resetToken: data.resetToken } : {}),
        });
        return;
      }
      setErrorMsg(data.error || "تعذر إعادة تعيين كلمة السر حالياً.");
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم حالياً، يرجى التحقق من الإنترنت.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/60 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
          <PlatformVectorIcon name="key" className="w-4 h-4 text-[var(--brand-gold)]" />
          <span>تصفير كلمة السر مؤقتاً (000000)</span>
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] font-black text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          رجوع
        </button>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {readyStudent ? (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1.5">
            <div className="font-black text-emerald-800 dark:text-emerald-200">
              تم التحقق من حسابك يا {readyStudent.fullNameAr} ✓
            </div>
            <div className="font-bold text-[var(--text-secondary)]">
              كودك السريع: <span className="font-mono font-black text-[var(--brand-primary)]">{readyStudent.altNumericCode}</span>
            </div>
            <div className="font-bold text-[var(--text-secondary)]">
              كلمة السر المؤقتة الآن: <span className="font-mono font-black text-[var(--brand-gold)]">000000</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onTempZeroReady(readyStudent)}
            className={`${PLATFORM_UI_SSOT.goldButton} w-full`}
          >
            <span>الدخول الآن وتعيين رقم سري جديد</span>
            <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <form onSubmit={handleReset} className="space-y-2.5">
          <p className="text-[11px] font-bold text-[var(--text-secondary)] leading-relaxed">
            أدخل بياناتك المطابقة للتسجيل السابق؛ سيتم تصفير كلمة السر إلى <span className="font-mono">000000</span> مؤقتاً ويُطلب منك اختيار كلمة سر جديدة فوراً عند الدخول.
          </p>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">اسم الطالب المسجل:</label>
            <input
              type="text"
              value={fullNameAr}
              onChange={(e) => setFullNameAr(e.target.value)}
              placeholder="الاسم بالعربية أو الإنجليزية"
              className={PLATFORM_UI_SSOT.input}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">رقم هاتف ولي الأمر:</label>
            <input
              type="tel"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              placeholder="010xxxxxxxx"
              className={PLATFORM_UI_SSOT.input}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الصف الدراسي:</label>
            <select
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
              className={PLATFORM_UI_SSOT.input}
            >
              {enabledGrades.map((g) => (
                <option key={g.id} value={g.id}>{g.nameArabic}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={isBusy}
            className={`${PLATFORM_UI_SSOT.primaryButton} w-full disabled:opacity-50`}
          >
            <span>{isBusy ? "جارٍ التحقق والتصفير..." : "إعادة تعيين كلمة السر إلى 000000"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
