"use client";

/**
 * @file student-unified-registration-fields.tsx
 * @description حقول تسجيل الطالب الموحدة المطابقة 100% لبيانات تطبيق `academy_nexus`:
 * الاسم ثلاثياً، النوع، الصف الدراسي، المجموعة (من الخادم)، هاتف ولي الأمر، هاتف إضافي، هاتف الطالب، الرقم السري، وكود الدعوة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { CurriculumGradeNode } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import StudentSiblingConsentToggle from "./student-sibling-consent-toggle";

export interface PublicGroupOption {
  readonly id: string;
  readonly nameAr: string;
  readonly gradeId: string;
  readonly maxCapacity: number;
  readonly enrolledCount: number;
  readonly isFull: boolean;
  readonly sessionPriceEgp: number;
}

export interface StudentUnifiedRegistrationFieldsProps {
  readonly enabledGrades: readonly CurriculumGradeNode[];
  readonly fullNameAr: string;
  readonly onFullNameChange: (v: string) => void;
  readonly isFemale: boolean;
  readonly onIsFemaleChange: (v: boolean) => void;
  readonly gradeId: string;
  readonly onGradeIdChange: (v: string) => void;
  readonly preferredGroupId: string;
  readonly onGroupChange: (groupId: string, groupNameAr: string) => void;
  readonly parentPhone: string;
  readonly onParentPhoneChange: (v: string) => void;
  readonly secondaryParentPhone: string;
  readonly onSecondaryParentPhoneChange: (v: string) => void;
  readonly studentPhone: string;
  readonly onStudentPhoneChange: (v: string) => void;
  readonly passwordPin: string;
  readonly onPasswordPinChange: (v: string) => void;
  readonly inviteCode: string;
  readonly onInviteCodeChange: (v: string) => void;
  readonly isSiblingAccount: boolean;
  readonly highlightSiblingToggle: boolean;
  readonly onSiblingChange: (v: boolean) => void;
  readonly rememberMe: boolean;
  readonly onRememberMeChange: (v: boolean) => void;
  readonly isSubmitting: boolean;
  readonly onSubmit: (e: React.FormEvent) => void;
}

export default function StudentUnifiedRegistrationFields(
  props: StudentUnifiedRegistrationFieldsProps
) {
  const [showRegPin, setShowRegPin] = useState(false);
  const [groups, setGroups] = useState<readonly PublicGroupOption[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingGroups(true);
    fetch(
      `/api/public/registration-groups?gradeId=${encodeURIComponent(props.gradeId)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { groups?: PublicGroupOption[] } | null) => {
        if (!active) return;
        const list = Array.isArray(data?.groups) ? data.groups : [];
        setGroups(list);
        if (
          props.preferredGroupId &&
          !list.some((g) => g.id === props.preferredGroupId)
        ) {
          props.onGroupChange("", "");
        }
      })
      .catch(() => {
        if (active) setGroups([]);
      })
      .finally(() => {
        if (active) setLoadingGroups(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.gradeId]);

  return (
    <form onSubmit={props.onSubmit} className="space-y-2.5">
      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
          اسم الطالب ثلاثياً *
        </label>
        <input
          type="text"
          value={props.fullNameAr}
          onChange={(e) => props.onFullNameChange(e.target.value)}
          placeholder="اكتب اسمك الثلاثي بوضوح..."
          className={PLATFORM_UI_SSOT.input}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => props.onIsFemaleChange(false)}
          className={`min-h-[44px] rounded-xl text-xs font-black border transition-all cursor-pointer ${
            !props.isFemale
              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] border-[var(--brand-primary)]"
              : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-hairline)]"
          }`}
        >
          طالب
        </button>
        <button
          type="button"
          onClick={() => props.onIsFemaleChange(true)}
          className={`min-h-[44px] rounded-xl text-xs font-black border transition-all cursor-pointer ${
            props.isFemale
              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] border-[var(--brand-primary)]"
              : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-hairline)]"
          }`}
        >
          طالبة
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            الصف الدراسي *
          </label>
          <select
            value={props.gradeId}
            onChange={(e) => props.onGradeIdChange(e.target.value)}
            className={PLATFORM_UI_SSOT.input}
          >
            {props.enabledGrades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nameArabic}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            المجموعة {groups.length > 0 ? "(اختر مجموعتك)" : "(اختياري)"}
          </label>
          <select
            value={props.preferredGroupId}
            disabled={loadingGroups || groups.length === 0}
            onChange={(e) => {
              const id = e.target.value;
              const hit = groups.find((g) => g.id === id);
              props.onGroupChange(id, hit?.nameAr ?? "");
            }}
            className={`${PLATFORM_UI_SSOT.input} disabled:opacity-65`}
          >
            <option value="">
              {loadingGroups
                ? "جارٍ تحميل المجموعات..."
                : groups.length === 0
                  ? "سيحددها المعلم عند القبول"
                  : "اختر المجموعة المناسبة..."}
            </option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nameAr} ({g.enrolledCount}/{g.maxCapacity}){g.isFull ? " - مكتملة" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            هاتف ولي الأمر (11 رقم) *
          </label>
          <input
            type="tel"
            value={props.parentPhone}
            onChange={(e) => props.onParentPhoneChange(e.target.value)}
            placeholder="010xxxxxxxx"
            className={PLATFORM_UI_SSOT.input}
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            هاتف ولي أمر إضافي (اختياري)
          </label>
          <input
            type="tel"
            value={props.secondaryParentPhone}
            onChange={(e) => props.onSecondaryParentPhoneChange(e.target.value)}
            placeholder="011xxxxxxxx"
            className={PLATFORM_UI_SSOT.input}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            هاتف الطالب (اختياري)
          </label>
          <input
            type="tel"
            value={props.studentPhone}
            onChange={(e) => props.onStudentPhoneChange(e.target.value)}
            placeholder="012xxxxxxxx"
            className={PLATFORM_UI_SSOT.input}
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            الرقم السري (4–6 أرقام) *
          </label>
          <div className="relative">
            <input
              type={showRegPin ? "text" : "password"}
              inputMode="numeric"
              value={props.passwordPin}
              onChange={(e) => props.onPasswordPinChange(e.target.value)}
              placeholder="مثال: 4829"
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
        <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
          كود الدعوة السري (اختياري للتفعيل الفوري):
        </label>
        <input
          type="text"
          dir="ltr"
          value={props.inviteCode}
          onChange={(e) => props.onInviteCodeChange(e.target.value.toUpperCase())}
          placeholder="اتركه فارغاً لطلب موافقة المعلم"
          className={`${PLATFORM_UI_SSOT.input} font-mono uppercase`}
        />
        <p className="mt-1 text-[11px] font-bold text-[var(--text-secondary)]">
          نفس بيانات التسجيل تُستخدم في الموقع وتطبيق الطالب مباشرة — يمنع النظام تكرار نفس الطالب بأي صيغة اسم.
        </p>
      </div>

      <StudentSiblingConsentToggle
        checked={props.isSiblingAccount}
        highlighted={props.highlightSiblingToggle}
        onChange={props.onSiblingChange}
      />

      <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={props.rememberMe}
          onChange={(e) => props.onRememberMeChange(e.target.checked)}
          className="w-4 h-4 rounded accent-[var(--brand-primary)]"
        />
        <span>تذكرني على هذا الجهاز دائماً</span>
      </label>

      <button
        type="submit"
        disabled={props.isSubmitting}
        className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-65`}
      >
        <PlatformVectorIcon name="sparkles" className="w-4 h-4" />
        <span>
          {props.isSubmitting
            ? "جارٍ إنشاء الحساب..."
            : "إنشاء حسابي واستلام كود الدخول"}
        </span>
      </button>
    </form>
  );
}
