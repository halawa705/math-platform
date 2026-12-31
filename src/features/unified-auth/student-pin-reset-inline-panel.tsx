"use client";

/**
 * @file student-pin-reset-inline-panel.tsx
 * @description خاصية ذرية مستقلة: طلب استعادة كود الطالب أو الرقم السري، وتعيين رقم سري جديد بعد موافقة المعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطر).
 */

import { useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import {
  saveRememberedSessionSSOT,
  type RegisteredStudentRecordSSOT,
} from "@/core/ssot/teacher-identity-ssot";

export interface ApprovedResetStudentInfo {
  readonly studentCode: string;
  readonly altNumericCode: string;
  readonly fullNameAr: string;
  readonly gradeId: string;
  readonly resetToken?: string;
}

export interface StudentPinResetInlinePanelProps {
  readonly initialApprovedStudent?: ApprovedResetStudentInfo | null;
  readonly rememberMe: boolean;
  readonly onResetCompleted: (student: RegisteredStudentRecordSSOT) => void;
  readonly onCancel: () => void;
}

export default function StudentPinResetInlinePanel({
  initialApprovedStudent = null,
  rememberMe,
  onResetCompleted,
  onCancel,
}: StudentPinResetInlinePanelProps) {
  const [approvedStudent, setApprovedStudent] = useState<ApprovedResetStudentInfo | null>(
    initialApprovedStudent
  );
  const [phoneOrCode, setPhoneOrCode] = useState("");
  const [nameHint, setNameHint] = useState("");
  const [needsNameHint, setNeedsNameHint] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      const res = await fetch("/api/auth/student-reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneOrCode, studentNameHint: nameHint }),
      });
      const data = (await res.json()) as {
        success: boolean;
        alreadyApproved?: boolean;
        needsNameHint?: boolean;
        resetToken?: string;
        student?: ApprovedResetStudentInfo;
        message?: string;
        error?: string;
      };
      if (data.alreadyApproved && data.student) {
        setApprovedStudent({
          ...data.student,
          ...(data.resetToken ? { resetToken: data.resetToken } : {}),
        });
        setStatusMsg(data.message || null);
        return;
      }
      if (res.ok && data.success) {
        setStatusMsg(data.message || "تم إرسال الطلب للمعلم.");
        return;
      }
      if (data.needsNameHint) setNeedsNameHint(true);
      setErrorMsg(data.error || "تعذر إرسال الطلب.");
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم حالياً.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvedStudent) return;
    setErrorMsg(null);
    if (newPin.trim().length < 4) {
      setErrorMsg("يرجى إدخال رقم سري جديد من ٤ أرقام على الأقل.");
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setErrorMsg("الرقم السري غير متطابق في الخانتين.");
      return;
    }
    setIsBusy(true);
    try {
      const res = await fetch("/api/auth/student-complete-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentCode: approvedStudent.studentCode,
          newPin,
          ...(approvedStudent.resetToken ? { resetToken: approvedStudent.resetToken } : {}),
        }),
      });
      const data = (await res.json()) as {
        success: boolean;
        student?: RegisteredStudentRecordSSOT;
        error?: string;
      };
      if (res.ok && data.success && data.student) {
        saveRememberedSessionSSOT(
          {
            role: "student",
            studentCode: data.student.studentCode,
            studentNameAr: data.student.fullNameAr,
            gradeId: data.student.gradeId,
            isSibling: Boolean(data.student.isSibling),
            savedAtIso: new Date().toISOString(),
          },
          rememberMe
        );
        onResetCompleted(data.student);
        return;
      }
      setErrorMsg(data.error || "تعذر حفظ الرقم السري الجديد.");
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم حالياً.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/55 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
          <PlatformVectorIcon name="key" className="w-4 h-4 text-[var(--brand-gold)]" />
          <span>{approvedStudent ? "تعيين رقم سري جديد" : "استعادة الكود أو الرقم السري"}</span>
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] font-black text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          رجوع للدخول
        </button>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-xl bg-[var(--podium-first-bg)] border border-[var(--podium-first-border)]/60 text-xs font-bold text-[var(--text-primary)]">
          {statusMsg}
        </div>
      )}

      {approvedStudent ? (
        <form onSubmit={handleCompleteReset} className="space-y-3">
          <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs space-y-1">
            <div className="font-black text-[var(--text-primary)]">أهلاً يا {approvedStudent.fullNameAr}</div>
            <div className="flex items-center justify-between text-[var(--text-secondary)] font-bold">
              <span>كودك السريع للدخول:</span>
              <span className="font-mono font-black text-[var(--brand-primary)]">{approvedStudent.altNumericCode}</span>
            </div>
            <div className="flex items-center justify-between text-[var(--text-secondary)] font-bold">
              <span>الكود الرسمي:</span>
              <span className="font-mono font-black text-[var(--text-primary)]">{approvedStudent.studentCode}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الرقم السري الجديد:</label>
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="٤ أرقام أو أكثر"
              autoFocus
              className={PLATFORM_UI_SSOT.input}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">تأكيد الرقم السري الجديد:</label>
            <input
              type="password"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="أعد كتابة الرقم السري"
              className={PLATFORM_UI_SSOT.input}
            />
          </div>
          <button type="submit" disabled={isBusy} className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-50`}>
            <span>{isBusy ? "جاري الحفظ والدخول..." : "حفظ الرقم السري الجديد والدخول"}</span>
            <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <form onSubmit={handleRequestSubmit} className="space-y-3">
          <p className="text-[11px] font-bold text-[var(--text-secondary)] leading-relaxed">
            أدخل رقم هاتفك المسجل لإرسال طلب للمعلم. فور موافقة المعلم، يمكنك كتابة رقم سري جديد واسترجاع كودك هنا أو من صفحة الدخول.
          </p>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">رقم الهاتف أو الكود:</label>
            <input
              type="text"
              value={phoneOrCode}
              onChange={(e) => setPhoneOrCode(e.target.value)}
              placeholder="مثال: 01012345678"
              className={PLATFORM_UI_SSOT.input}
            />
          </div>
          {needsNameHint && (
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">اسمك الأول (لتمييز حسابك عن إخوتك):</label>
              <input
                type="text"
                value={nameHint}
                onChange={(e) => setNameHint(e.target.value)}
                placeholder="اكتب اسمك الأول..."
                className={PLATFORM_UI_SSOT.input}
              />
            </div>
          )}
          <button type="submit" disabled={isBusy} className={`${PLATFORM_UI_SSOT.primaryButton} w-full disabled:opacity-50`}>
            <span>{isBusy ? "جاري إرسال الطلب..." : "إرسال طلب الاستعادة للمعلم"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
