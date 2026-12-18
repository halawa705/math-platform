"use client";

/**
 * @file student-sound-effects-toggle-button.tsx
 * @description زر كتم أو تفعيل المؤثرات الصوتية الخفيفة أثناء حل الاختبار.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import {
  STUDENT_SOUND_PREF_EVENT,
  isStudentSoundEnabledSSOT,
  playStudentCelebrationChime,
  setStudentSoundEnabledSSOT,
} from "@/core/audio/student-exam-sound-effects-engine";

export const MODULE_ID_STUDENT_SOUND_EFFECTS_TOGGLE_BUTTON =
  "student_sound_effects_toggle_button" as const;

export default function StudentSoundEffectsToggleButton() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const sync = () => setEnabled(isStudentSoundEnabledSSOT());
    sync();
    window.addEventListener(STUDENT_SOUND_PREF_EVENT, sync);
    return () => window.removeEventListener(STUDENT_SOUND_PREF_EVENT, sync);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setStudentSoundEnabledSSOT(next);
    setEnabled(next);
    if (next) playStudentCelebrationChime("correct");
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={enabled ? "كتم الأصوات" : "تفعيل الأصوات"}
      title={enabled ? "الصوت مفعّل (اضغط للكتم)" : "صامت (اضغط لتفعيل الصوت)"}
      className="min-h-[30px] px-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[11px] font-black text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
    >
      {enabled ? (
        <Volume2 className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
      ) : (
        <VolumeX className="w-3.5 h-3.5" />
      )}
      <span>{enabled ? "صوت" : "صامت"}</span>
    </button>
  );
}
