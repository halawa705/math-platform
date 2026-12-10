"use client";

/**
 * @file global-academic-term-switcher.tsx
 * @description أداة ذرية مستقلة لتبديل الفصل الدراسي النشط للمعلم (الترم ١ / الترم ٢) مع حفظه في SSOT.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 80 سطراً).
 */

import { useEffect, useState } from "react";
import {
  IDENTITY_UPDATED_EVENT_NAME,
  loadTeacherIdentitySSOT,
  refreshTeacherIdentityFromSupabaseSSOT,
  setActiveTermNumberSSOT,
  type AcademicTermNumber,
} from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_GLOBAL_ACADEMIC_TERM_SWITCHER =
  "global_academic_term_switcher" as const;

export default function GlobalAcademicTermSwitcher() {
  const [termNumber, setTermNumber] = useState<AcademicTermNumber>(1);

  useEffect(() => {
    const sync = () => {
      setTermNumber(loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
    };
    sync();
    void refreshTeacherIdentityFromSupabaseSSOT().then((synced) => {
      setTermNumber(synced.activeTermNumber === 2 ? 2 : 1);
    });
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const handleSelect = (next: AcademicTermNumber) => {
    if (next === termNumber) return;
    setTermNumber(next);
    setActiveTermNumberSSOT(next);
  };

  return (
    <div
      role="group"
      aria-label="اختيار الفصل الدراسي"
      className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] shrink-0"
    >
      {([1, 2] as const).map((t) => {
        const isActive = termNumber === t;
        return (
          <button
            key={t}
            type="button"
            onClick={() => handleSelect(t)}
            aria-pressed={isActive}
            className={`min-h-[34px] px-2 sm:px-2.5 rounded-lg text-[11px] font-black cursor-pointer transition-all whitespace-nowrap ${
              isActive
                ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] shadow-2xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {t === 1 ? "ترم ١" : "ترم ٢"}
          </button>
        );
      })}
    </div>
  );
}
