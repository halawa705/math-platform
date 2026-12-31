"use client";

/**
 * @file student-code-login-form.tsx
 * @description خاصية ذرية مستقلة: بوابة دخول وتسجيل الطلاب الموحدة مع منع التكرار وتصفير كلمة السر المؤقت (000000).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 295 سطراً).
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
import StudentPinResetInlinePanel, {
  type ApprovedResetStudentInfo,
} from "./student-pin-reset-inline-panel";
import StudentQuickZeroPinResetPanel from "./student-quick-zero-pin-reset-panel";
import StudentRegistrationSuccessCard from "./student-registration-success-card";
import StudentUnifiedRegistrationFields from "./student-unified-registration-fields";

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
  const [duplicateDetected, setDuplicateDetected] = useState(false);

  // Unified registration state matching academy_nexus
  const [fullNameAr, setFullNameAr] = useState("");
  const [isFemale, setIsFemale] = useState(false);
  const [regParentPhone, setRegParentPhone] = useState("");
  const [regSecParentPhone, setRegSecParentPhone] = useState("");
  const [regStudentPhone, setRegStudentPhone] = useState("");
  const [regGroupId, setRegGroupId] = useState("");
  const [regGroupNameAr, setRegGroupNameAr] = useState("");
  const [regPin, setRegPin] = useState("");
  const [regGradeId, setRegGradeId] = useState("prep-3");
  const [regInviteCode, setRegInviteCode] = useState("");
  const [isSiblingAccount, setIsSiblingAccount] = useState(false);
  const [highlightSiblingToggle, setHighlightSiblingToggle] = useState(false);

  const [newlyCreatedStudent, setNewlyCreatedStudent] = useState<RegisteredStudentRecordSSOT | null>(null);
  const [isPendingApproval, setIsPendingApproval] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isQuickZeroOpen, setIsQuickZeroOpen] = useState(false);
  const [approvedResetStudent, setApprovedResetStudent] = useState<ApprovedResetStudentInfo | null>(null);
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const syncGrades = () => {
      const grades = loadEnabledGradesSSOT();
      setEnabledGrades(grades);
      if (grades.length > 0) {
        setRegGradeId((prev) => (grades.some((g) => g.id === prev) ? prev : grades[0].id));
      }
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
    setDuplicateDetected(false);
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
    setDuplicateDetected(false);
    setHighlightSiblingToggle(false);
    setIsSubmitting(true);
    try {
      const out = await attemptNewStudentRegistration({
        fullNameAr,
        isFemale,
        parentPhone: regParentPhone,
        secondaryParentPhone: regSecParentPhone,
        studentPhone: regStudentPhone,
        preferredGroupId: regGroupId,
        preferredGroupNameAr: regGroupNameAr,
        passwordPin: regPin,
        gradeId: regGradeId,
        inviteCode: regInviteCode,
        rememberMe,
        isSiblingAccount,
      });
      if (!out.ok) {
        setErrorMsg(out.message);
        if (out.needsSiblingFlag) setHighlightSiblingToggle(true);
        if (out.duplicateDetected) setDuplicateDetected(true);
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
            onClick={() => {
              setMode(tab.id);
              setErrorMsg(null);
              setDuplicateDetected(false);
              setIsQuickZeroOpen(false);
              setIsResetOpen(false);
            }}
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
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 space-y-2.5">
          <div>{errorMsg}</div>
          {duplicateDetected && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setCodeOrPhone(regParentPhone || regStudentPhone);
                  setMode("login");
                  setErrorMsg(null);
                  setDuplicateDetected(false);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--brand-primary)] text-[11px] font-black cursor-pointer"
              >
                تسجيل الدخول بحسابي
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsQuickZeroOpen(true);
                  setIsResetOpen(false);
                  setErrorMsg(null);
                  setDuplicateDetected(false);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] text-[11px] font-black cursor-pointer"
              >
                إعادة تعيين كلمة السر إلى 000000
              </button>
            </div>
          )}
        </div>
      )}

      {isQuickZeroOpen ? (
        <StudentQuickZeroPinResetPanel
          enabledGrades={enabledGrades}
          initialFullName={fullNameAr}
          initialParentPhone={regParentPhone || codeOrPhone}
          initialGradeId={regGradeId}
          onTempZeroReady={(student) => {
            setIsQuickZeroOpen(false);
            setApprovedResetStudent(student);
            setIsResetOpen(true);
            setErrorMsg(null);
          }}
          onCancel={() => setIsQuickZeroOpen(false)}
        />
      ) : isResetOpen ? (
        <div className="space-y-2.5">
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
          {!approvedResetStudent && (
            <button
              type="button"
              onClick={() => {
                setIsResetOpen(false);
                setIsQuickZeroOpen(true);
              }}
              className="w-full py-2 text-xs font-black text-[var(--brand-gold)] hover:underline cursor-pointer"
            >
              أو صفّر كلمة السر مؤقتاً إلى (000000) فوراً بنفسك
            </button>
          )}
        </div>
      ) : mode === "login" ? (
        <form onSubmit={handleLoginSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
              رقم الهاتف أو الكود السريع للطالب:
            </label>
            <input
              type="text"
              value={codeOrPhone}
              onChange={(e) => setCodeOrPhone(e.target.value)}
              placeholder="مثال: 1001 أو رقم الهاتف 01012345678"
              className={PLATFORM_UI_SSOT.input}
            />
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
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--brand-primary)]"
              />
              <span>تذكرني على هذا الجهاز</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setApprovedResetStudent(null);
                setIsResetOpen(true);
                setErrorMsg(null);
              }}
              className="min-h-[40px] inline-flex items-center text-xs font-black text-[var(--brand-gold)] hover:underline cursor-pointer"
            >
              نسيت الرقم السري أو الكود؟
            </button>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className={`${PLATFORM_UI_SSOT.primaryButton} w-full disabled:opacity-65`}
          >
            <span>{isSubmitting ? "جارٍ الدخول..." : "دخول للمنصة التعليمية"}</span>
            <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <StudentUnifiedRegistrationFields
          enabledGrades={enabledGrades}
          fullNameAr={fullNameAr}
          onFullNameChange={setFullNameAr}
          isFemale={isFemale}
          onIsFemaleChange={setIsFemale}
          gradeId={regGradeId}
          onGradeIdChange={setRegGradeId}
          preferredGroupId={regGroupId}
          onGroupChange={(id, nameAr) => {
            setRegGroupId(id);
            setRegGroupNameAr(nameAr);
          }}
          parentPhone={regParentPhone}
          onParentPhoneChange={setRegParentPhone}
          secondaryParentPhone={regSecParentPhone}
          onSecondaryParentPhoneChange={setRegSecParentPhone}
          studentPhone={regStudentPhone}
          onStudentPhoneChange={setRegStudentPhone}
          passwordPin={regPin}
          onPasswordPinChange={setRegPin}
          inviteCode={regInviteCode}
          onInviteCodeChange={setRegInviteCode}
          isSiblingAccount={isSiblingAccount}
          highlightSiblingToggle={highlightSiblingToggle}
          onSiblingChange={(val) => {
            setIsSiblingAccount(val);
            if (val) setHighlightSiblingToggle(false);
          }}
          rememberMe={rememberMe}
          onRememberMeChange={setRememberMe}
          isSubmitting={isSubmitting}
          onSubmit={handleRegisterSubmit}
        />
      )}
    </div>
  );
}
