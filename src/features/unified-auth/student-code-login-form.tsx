"use client";

/**
 * @file student-code-login-form.tsx
 * @description خاصية ذرية مستقلة: بوابة دخول وتسجيل الطلاب الذاتية مع خيار «تذكرني» بالهوية الكريمية والكحلية والذهبية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطر).
 */

import { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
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
import StudentRegistrationSuccessCard from "./student-registration-success-card";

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
  const [regInviteCode, setRegInviteCode] = useState("");
  const [isSiblingAccount, setIsSiblingAccount] = useState(false);
  const [highlightSiblingToggle, setHighlightSiblingToggle] = useState(false);
  const [newlyCreatedStudent, setNewlyCreatedStudent] = useState<RegisteredStudentRecordSSOT | null>(null);
  const [isPendingApproval, setIsPendingApproval] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [approvedResetStudent, setApprovedResetStudent] = useState<ApprovedResetStudentInfo | null>(null);
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [showRegPin, setShowRegPin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    if (isSubmitting) return;
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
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
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setHighlightSiblingToggle(false);
    setIsSubmitting(true);
    try {
      const out = await attemptNewStudentRegistration({
        fullNameAr,
        studentPhone: regPhone,
        passwordPin: regPin,
        gradeId: regGradeId,
        inviteCode: regInviteCode,
        rememberMe,
        isSiblingAccount,
      });
      if (!out.ok) {
        setErrorMsg(out.message);
        if (out.needsSiblingFlag) setHighlightSiblingToggle(true);
        return;
      }
      setIsPendingApproval(Boolean(out.pendingApproval));
      setNewlyCreatedStudent(out.student);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (newlyCreatedStudent) {
    return (
      <StudentRegistrationSuccessCard
        student={newlyCreatedStudent}
        pendingApproval={isPendingApproval}
        onEnterPortal={() => onStudentSubmit(newlyCreatedStudent)}
        onBackToLogin={() => {
          setNewlyCreatedStudent(null);
          setIsPendingApproval(false);
          setMode("login");
        }}
      />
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
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الرقم السري:</label>
            <div className="relative">
              <input
                type={showLoginPin ? "text" : "password"}
                value={passwordPin}
                onChange={(e) => setPasswordPin(e.target.value)}
                placeholder="••••"
                className={`${PLATFORM_UI_SSOT.input} pl-11`}
              />
              <button
                type="button"
                aria-label={showLoginPin ? "إخفاء الرقم السري" : "إظهار الرقم السري"}
                onClick={() => setShowLoginPin((v) => !v)}
                className="absolute inset-y-0 left-0 px-3 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showLoginPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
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
          <button type="submit" disabled={isSubmitting} className={`${PLATFORM_UI_SSOT.primaryButton} w-full disabled:opacity-65`}>
            <span>{isSubmitting ? "جارٍ الدخول..." : "دخول للمنصة التعليمية"}</span>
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
              <div className="relative">
                <input
                  type={showRegPin ? "text" : "password"}
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value)}
                  placeholder="٤ أرقام أو أكثر"
                  className={`${PLATFORM_UI_SSOT.input} pl-11`}
                />
                <button
                  type="button"
                  aria-label={showRegPin ? "إخفاء الرقم السري" : "إظهار الرقم السري"}
                  onClick={() => setShowRegPin((v) => !v)}
                  className="absolute inset-y-0 left-0 px-3 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showRegPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">الصف الدراسي:</label>
            <select value={regGradeId} onChange={(e) => setRegGradeId(e.target.value)} className={PLATFORM_UI_SSOT.input}>
              {enabledGrades.map((g) => (<option key={g.id} value={g.id}>{g.nameArabic}</option>))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
              كود الدعوة السري (اختياري للتفعيل الفوري):
            </label>
            <input
              type="text"
              dir="ltr"
              value={regInviteCode}
              onChange={(e) => setRegInviteCode(e.target.value.toUpperCase())}
              placeholder="اتركه فارغاً لطلب موافقة المعلم"
              className={`${PLATFORM_UI_SSOT.input} font-mono uppercase`}
            />
            <p className="mt-1 text-[11px] font-bold text-[var(--text-secondary)]">
              التسجيل مخصص لطلاب أ/ إسلام حلاوة فقط — يُفعَّل الحساب في الموقع والتطبيق معاً بعد الموافقة أو كود الدعوة.
            </p>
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
          <button type="submit" disabled={isSubmitting} className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-65`}>
            <PlatformVectorIcon name="sparkles" className="w-4 h-4" />
            <span>{isSubmitting ? "جارٍ إنشاء الحساب..." : "إنشاء حسابي واستلام كود الدخول"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
