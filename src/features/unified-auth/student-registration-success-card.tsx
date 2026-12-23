"use client";

/**
 * @file student-registration-success-card.tsx
 * @description بطاقة عرض كود الطالب الجديد بعد التسجيل مع زر نسخ الكود السريع وتنبيه حفظ البيانات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { RegisteredStudentRecordSSOT } from "@/core/ssot/teacher-identity-ssot";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_STUDENT_REGISTRATION_SUCCESS_CARD =
  "student_registration_success_card" as const;

export default function StudentRegistrationSuccessCard({
  student,
  pendingApproval = false,
  onEnterPortal,
  onBackToLogin,
}: {
  readonly student: RegisteredStudentRecordSSOT;
  readonly pendingApproval?: boolean;
  readonly onEnterPortal: () => void;
  readonly onBackToLogin?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(student.altNumericCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/50 space-y-4 text-center">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] flex items-center justify-center">
        <PlatformVectorIcon name={pendingApproval ? "clock" : "sparkles"} className="w-6 h-6" />
      </div>
      <h3 className="text-base font-black text-[var(--text-primary)]">
        {pendingApproval
          ? `تم استلام طلب تسجيلك يا ${student.fullNameAr}`
          : `تم إنشاء حسابك بنجاح يا ${student.fullNameAr}!`}
      </h3>
      {pendingApproval && (
        <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl px-3 py-2.5">
          حسابك الآن قيد المراجعة من أ/ إسلام حلاوة. فور الموافقة سيُفتح لك الموقع وتطبيق الطالب معاً بنفس الكود والرقم السري.
        </p>
      )}
      {student.isSibling && (
        <span className="inline-block px-3 py-1 rounded-full bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] border border-[var(--brand-gold)]/40 text-[11px] font-black">
          تم وسم الحساب تلقائياً بشارة «إخوة»
        </span>
      )}
      <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--text-secondary)] font-bold">الرقم السريع للدخول:</span>
          <div className="flex items-center gap-2">
            <span className="font-mono font-black text-base text-[var(--brand-primary)]">
              {student.altNumericCode}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="min-h-[32px] px-2.5 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] hover:border-[var(--brand-gold)]/60 text-[11px] font-black text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[var(--brand-gold)]" />}
              <span>{copied ? "تم النسخ ✓" : "نسخ الكود"}</span>
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-secondary)] font-bold">كود الطالب الرسمي:</span>
          <span className="font-mono font-black text-[var(--text-primary)]">{student.studentCode}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-secondary)] font-bold">رقم الهاتف المسجل:</span>
          <span className="font-mono font-bold text-[var(--text-secondary)]">{student.studentPhone}</span>
        </div>
      </div>
      <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 rounded-xl px-3 py-2">
        📸 التقط لقطة شاشة (Screenshot) لهذه البطاقة واحفظ الكود والرقم السري للدخول من أي جهاز آخر.
      </p>
      {pendingApproval ? (
        <button
          type="button"
          onClick={onBackToLogin}
          className={`${PLATFORM_UI_SSOT.primaryButton} w-full`}
        >
          <span>العودة لشاشة تسجيل الدخول</span>
        </button>
      ) : (
        <button type="button" onClick={onEnterPortal} className={`${PLATFORM_UI_SSOT.primaryButton} w-full`}>
          <span>الدخول الآن إلى منصتي التعليمية</span>
          <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
