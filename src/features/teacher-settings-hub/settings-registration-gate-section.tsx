"use client";

/**
 * @file settings-registration-gate-section.tsx
 * @description إعداد كود الدعوة السري الاختياري للقبول الفوري للطلاب في موقع الرياضيات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 85 سطراً).
 */

import type { OwnerTeacherIdentity } from "@/core/ssot/teacher-identity-ssot";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_SETTINGS_REGISTRATION_GATE_SECTION =
  "settings_registration_gate_section" as const;

export default function SettingsRegistrationGateSection({
  identity,
  onChange,
}: {
  readonly identity: OwnerTeacherIdentity;
  readonly onChange: (next: OwnerTeacherIdentity) => void;
}) {
  return (
    <div className="space-y-3 pt-1">
      <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
        لا يستطيع أي غريب الدخول للموقع تلقائياً. أي طالب يسجل بدون كود دعوة يدخل قائمة انتظار
        موافقتك في الصفحة الرئيسية. ويمكنك وضع كود دعوة سري لتوزيعه على طلابك للتفعيل الفوري.
      </p>
      <div className="space-y-1.5">
        <label className="block text-xs font-black text-[var(--text-primary)]">
          كود الدعوة السري (اختياري للتفعيل التلقائي):
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            dir="ltr"
            value={identity.registrationInviteCode ?? ""}
            onChange={(e) =>
              onChange({
                ...identity,
                registrationInviteCode: e.target.value.trim().toUpperCase(),
                requireApprovalWithoutInviteCode: true,
              })
            }
            placeholder="مثال: HALAWA2026"
            className={`${PLATFORM_UI_SSOT.input} flex-1 font-mono uppercase`}
          />
          {identity.registrationInviteCode ? (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...identity,
                  registrationInviteCode: "",
                  requireApprovalWithoutInviteCode: true,
                })
              }
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black text-[var(--text-secondary)] cursor-pointer"
            >
              مسح الكود
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
