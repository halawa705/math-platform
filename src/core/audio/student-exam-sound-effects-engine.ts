/**
 * @file student-exam-sound-effects-engine.ts
 * @description محرك المؤثرات الصوتية الخفيفة الاختيارية لطالب المنصة عبر Web Audio API (مع زر كتم محفوظ).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

export const MODULE_ID_STUDENT_EXAM_SOUND_EFFECTS_ENGINE =
  "student_exam_sound_effects_engine" as const;

const SOUND_PREF_KEY = "math_platform_student_sound_enabled_v1" as const;
export const STUDENT_SOUND_PREF_EVENT = "math-platform-student-sound-changed" as const;

export function isStudentSoundEnabledSSOT(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_PREF_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setStudentSoundEnabledSSOT(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
    window.dispatchEvent(new CustomEvent(STUDENT_SOUND_PREF_EVENT));
  } catch {
    // ignore storage errors
  }
}

type ChimeKind = "correct" | "honor" | "complete";

const CHIME_NOTES: Readonly<Record<ChimeKind, readonly number[]>> = {
  correct: [523.25, 659.25],
  complete: [440, 554.37],
  honor: [523.25, 659.25, 783.99, 1046.5],
};

export function playStudentCelebrationChime(kind: ChimeKind): void {
  if (typeof window === "undefined" || !isStudentSoundEnabledSSOT()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { readonly webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = CHIME_NOTES[kind];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.08;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    // Web Audio blocked or unavailable
  }
}
