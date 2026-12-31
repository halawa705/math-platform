"use client";

/**
 * @file student-exam-font-scale-control.tsx
 * @description أداة تكبير وتصغير خط الأسئلة للطالب أثناء الامتحان والمراجعة (أ- / أ / أ+).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import { useEffect, useState } from "react";

export const MODULE_ID_STUDENT_EXAM_FONT_SCALE_CONTROL =
  "student_exam_font_scale_control" as const;

export type StudentExamFontScale = "normal" | "large" | "xlarge";

const FONT_SCALE_KEY = "math_platform_student_exam_font_scale_v1" as const;
const FONT_SCALE_EVENT = "math-platform-student-font-scale-changed" as const;

export function loadStudentExamFontScaleSSOT(): StudentExamFontScale {
  if (typeof window === "undefined") return "normal";
  try {
    const v = window.localStorage.getItem(FONT_SCALE_KEY);
    return v === "large" || v === "xlarge" ? v : "normal";
  } catch {
    return "normal";
  }
}

export function useStudentExamFontScale(): StudentExamFontScale {
  const [scale, setScale] = useState<StudentExamFontScale>("normal");
  useEffect(() => {
    const sync = () => setScale(loadStudentExamFontScaleSSOT());
    sync();
    window.addEventListener(FONT_SCALE_EVENT, sync);
    return () => window.removeEventListener(FONT_SCALE_EVENT, sync);
  }, []);
  return scale;
}

export function resolveExamPromptFontClass(scale: StudentExamFontScale): string {
  if (scale === "xlarge") return "text-base sm:text-lg leading-loose";
  if (scale === "large") return "text-[15px] sm:text-base leading-relaxed";
  return "text-sm leading-relaxed";
}

const SCALE_OPTIONS: ReadonlyArray<{ readonly id: StudentExamFontScale; readonly label: string }> = [
  { id: "normal", label: "أ-" },
  { id: "large", label: "أ" },
  { id: "xlarge", label: "أ+" },
];

export default function StudentExamFontScaleControl() {
  const scale = useStudentExamFontScale();

  const updateScale = (next: StudentExamFontScale) => {
    try {
      window.localStorage.setItem(FONT_SCALE_KEY, next);
      window.dispatchEvent(new CustomEvent(FONT_SCALE_EVENT));
    } catch {
      // ignore storage error
    }
  };

  return (
    <div
      role="group"
      aria-label="حجم خط الأسئلة"
      className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] gap-0.5"
    >
      {SCALE_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => updateScale(opt.id)}
          className={`min-h-[36px] min-w-[36px] px-2.5 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
            scale === opt.id
              ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
