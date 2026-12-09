"use client";

/**
 * @file student-code-login-form.tsx
 * @description خاصية ذرية مستقلة: بوابة دخول وتسجيل الطلاب الذاتية مع خيار «تذكرني» بالهوية الكريمية والكحلية والذهبية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطر).
 */

import { useState, useEffect } from "react";
import {
  IDENTITY_UPDATED_EVENT_NAME,
  loadEnabledGradesSSOT,
  refreshTeacherIdentityFromSupabaseSSOT,
  type RegisteredStudentRecordSSOT,
} from "@/core/ssot/teacher-identity-ssot";
import type { CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import {
  attemptNewStudentRegistration,
  attemptStudentOrTeacherLogin,
} from "./student-auth-submission-helper";
import StudentSiblingConsentToggle from "./student-sibling-consent-toggle";
import StudentPinResetInlinePanel, {
  type ApprovedResetStudentInfo,
} from "./student-pin-reset-inline-panel";

interface StudentCodeLoginFormProps {
  readonly onStudentSubmit: (student: RegisteredStudentRecordSSOT) => void;
  readonly onStealthCodeDetected: () => void;
  readonly onDirectTeacherLogin?: () => void;
}

export default function StudentCodeLoginForm({
  onStudentSubmit,
  onStealthCodeDetected,
  onDirectTeacherLogin,
}: StudentCodeLoginFormProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [enabledGrades, setEnabledGrades] = useState<readonly CurriculumGradeNode[]>([]);
  const [codeOrPhone, setCodeOrPhone] = useState("");
  const [passwordPin, setPasswordPin] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fullNameAr, setFullNameAr] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPin, setRegPin] = useState("");
  const [regGradeId, setRegGradeId] = useState("prep-3");
  const [isSiblingAccount, setIsSiblingAccount] = useState(false);
  const [highlightSiblingToggle, setHighlightSiblingToggle] = useState(false);
  const [newlyCreatedStudent, setNewlyCreatedStudent] = useState<RegisteredStudentRecordSSOT | null>(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [approvedResetStudent, setApprovedResetStudent] = useState<ApprovedResetStudentInfo | null>(null);

  useEffect(() => {
    const syncGrades = () => {
      const grades = loadEnabledGradesSSOT();
      setEnabledGrades(grades);
      if (grades.length > 0) setRegGradeId((prev) => (grades.some((g) => g.id === prev) ? prev : grades[0].id));
    };
    syncGrades();
    void refreshTeacherIdentityFromSupabaseSSOT();
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncGrades);
    return () => window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncGrades);
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const out = await attemptStudentOrTeacherLogin({ codeOrPhone, passwordPin, rememberMe });
    if (out.kind === "teacher") {
      if (onDirectTeacherLogin) onDirectTeacherLogin();
      else onStealthCodeDetected();
      return;
    }
    if (out.kind === "requires_new_pin") {
      setApprovedResetStudent(out.student);
      setIsResetOpen(true);
      return;
    }
    if (out.kind === "error") {
      setErrorMsg(out.message);
      return;
    }
    onStudentSubmit(out.student);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setHighlightSiblingToggle(false);
    const out = await attemptNewStudentRegistration({
      fullNameAr,
      studentPhone: regPhone,
      passwordPin: regPin,
      gradeId: regGradeId,
      rememberMe,
      isSiblingAccount,
    });
    if (!out.ok) {
      setErrorMsg(out.message);
      if (out.needsSiblingFlag) setHighlightSiblingToggle(true);
      return;
    }
    setNewlyCreatedStudent(out.student);
  };

  if (newlyCreatedStudent) {
    return (
      <div className="p-5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/50 space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] flex items-center justify-center">
          <PlatformVectorIcon name="sparkles" className="w-6 h-6" />
        </div>
        <h3 className="text-base font-black text-[var(--text-primary)]">
          تم إنشاء حسابك بنجاح يا {newlyCreatedStudent.fullNameAr}!
        </h3>
        {newlyCreatedStudent.isSibling && (
          <span className="inline-block px-3 py-1 rounded-full bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] border border-[var(--brand-gold)]/40 text-[11px] font-black">
            تم وسم الحساب تلقائياً بشارة «إخوة»
          </span>
        )}
        <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)] font-bold">الرقم السريع للدخول:</span>
            <span className="font-mono font-black text-base text-[var(--brand-primary)]">{newlyCreatedStudent.altNumericCode}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)] font-bold">كود الطالب الرسمي:</span>
            <span className="font-mono font-black text-[var(--text-primary)]">{newlyCreatedStudent.studentCode}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)] font-bold">رقم الهاتف المسجل:</span>
            <span className="font-mono font-bold text-[var(--text-secondary)]">{newlyCreatedStudent.studentPhone}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onStudentSubmit(newlyCreatedStudent)}
          className={`${PLATFORM_UI_SSOT.primaryButton} w-full`}
        >
          <span>الدخول الآن إلى منصتي التعليمية</span>
          <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
        {([
          { id: "login", label: "دخول للمنصة", icon: "key" },
          { id: "register", label: "تسجيل طالب جديد", icon: "user-plus" },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => { setMode(tab.id); setErrorMsg(null); }}
            className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === tab.id
                ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] border border-[var(--border-hairline)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <PlatformVectorIcon name={tab.icon} className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {isResetOpen ? (
        <StudentPinResetInlinePanel
          initialApprovedStudent={approvedResetStudent}
          rememberMe={rememberMe}
          onResetCompleted={(student) => onStudentSubmit(student)}
          onCancel={() => {
            setIsResetOpen(false);
            setApprovedResetStudent(null);
            setErrorMsg(null);
          }}
        />
      ) : mode === "login" ? (
        <form onSubmit={handleLoginSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">رقم الهاتف أو الكود السريع للطالب:</label>
            <input type="text" value={codeOrPhone} onChange={(e) => setCodeOrPhone(e.target.value)} placeholder="مثال: 1001 أو رقم الهاتف 01012345678" className={PLATFORM_UI_SSOT.input} />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الرقم السري (اختياري للدخول السريع):</label>
            <input type="password" value={passwordPin} onChange={(e) => setPasswordPin(e.target.value)} placeholder="••••" className={PLATFORM_UI_SSOT.input} />
          </div>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] cursor-pointer select-none">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="w-4 h-4 rounded accent-[var(--brand-primary)]" />
              <span>تذكرني على هذا الجهاز</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setApprovedResetStudent(null);
                setIsResetOpen(true);
                setErrorMsg(null);
              }}
              className="text-xs font-black text-[var(--brand-gold)] hover:underline cursor-pointer"
            >
              نسيت الرقم السري أو الكود؟
            </button>
          </div>
          <button type="submit" className={`${PLATFORM_UI_SSOT.primaryButton} w-full`}>
            <span>دخول للمنصة التعليمية</span>
            <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">اسم الطالب الثلاثي:</label>
            <input type="text" value={fullNameAr} onChange={(e) => setFullNameAr(e.target.value)} placeholder="اكتب اسمك الثلاثي باللغة العربية..." className={PLATFORM_UI_SSOT.input} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">رقم الهاتف:</label>
              <input type="tel" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="010xxxxxxxx" className={PLATFORM_UI_SSOT.input} />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الرقم السري الخاص بك:</label>
              <input type="password" value={regPin} onChange={(e) => setRegPin(e.target.value)} placeholder="٤ أرقام أو أكثر" className={PLATFORM_UI_SSOT.input} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الصف الدراسي:</label>
            <select value={regGradeId} onChange={(e) => setRegGradeId(e.target.value)} className={PLATFORM_UI_SSOT.input}>
              {enabledGrades.map((g) => (<option key={g.id} value={g.id}>{g.nameArabic}</option>))}
            </select>
          </div>
          <StudentSiblingConsentToggle
            checked={isSiblingAccount}
            highlighted={highlightSiblingToggle}
            onChange={(val) => {
              setIsSiblingAccount(val);
              if (val) setHighlightSiblingToggle(false);
            }}
          />
          <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] cursor-pointer select-none">
            <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="w-4 h-4 rounded accent-[var(--brand-primary)]" />
            <span>تذكرني على هذا الجهاز دائماً</span>
          </label>
          <button type="submit" className={`${PLATFORM_UI_SSOT.goldButton} w-full`}>
            <PlatformVectorIcon name="sparkles" className="w-4 h-4" />
            <span>إنشاء حسابي واستلام كود الدخول</span>
          </button>
        </form>
      )}
    </div>
  );
}
