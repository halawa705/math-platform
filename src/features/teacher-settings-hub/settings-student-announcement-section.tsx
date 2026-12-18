"use client";

/**
 * @file settings-student-announcement-section.tsx
 * @description قسم كتابة رسالة المعلم اليومية أو التنبيه العاجل الظاهر أعلى بوابة الطلاب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { OwnerTeacherIdentity } from "@/core/ssot/teacher-identity-ssot";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_SETTINGS_STUDENT_ANNOUNCEMENT_SECTION =
  "settings_student_announcement_section" as const;

const MAX_LEN = 220;

export default function SettingsStudentAnnouncementSection({
  identity,
  onChange,
}: {
  readonly identity: OwnerTeacherIdentity;
  readonly onChange: (next: OwnerTeacherIdentity) => void;
}) {
  const value = identity.studentAnnouncementText || "";

  const updateText = (raw: string) => {
    const trimmed = raw.slice(0, MAX_LEN);
    onChange({
      ...identity,
      studentAnnouncementText: trimmed,
      studentAnnouncementUpdatedAt: trimmed.trim() ? new Date().toISOString() : undefined,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label className="font-bold text-[var(--text-secondary)]">
          اكتب تنبيهاً أو رسالة تهنئة تُزامَن تلقائياً لتطبيق الطالب (Academy Nexus):
        </label>
        <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] shrink-0">
          {value.length}/{MAX_LEN}
        </span>
      </div>
      <textarea
        rows={3}
        value={value}
        maxLength={MAX_LEN}
        onChange={(e) => updateText(e.target.value)}
        placeholder="مثال: يا أبطال، اختبار الشهر متاح حتى مساء الخميس — راجعوا ملخص القوانين قبل البدء!"
        className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs sm:text-sm font-bold text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)]"
      />
      {value.trim() && (
        <div className="p-3 rounded-xl bg-[var(--podium-first-bg)] border border-[var(--podium-first-border)]/45 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black text-[var(--brand-gold)]">
              معاينة ما يراه الطالب الآن:
            </span>
            <button
              type="button"
              onClick={() => updateText("")}
              className={`${PLATFORM_UI_SSOT.ghostButton} min-h-[30px] px-2.5 text-[11px] text-rose-600`}
            >
              مسح الرسالة
            </button>
          </div>
          <p className="text-xs font-bold text-[var(--text-primary)] leading-relaxed">{value}</p>
        </div>
      )}
    </div>
  );
}
