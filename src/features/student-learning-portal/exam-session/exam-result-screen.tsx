"use client";

/**
 * @file exam-result-screen.tsx
 * @description شاشة نتيجة الاختبار المتحركة للطالب بالهوية الموحدة: حلقة SVG دائرية متحركة، عدّاد متدرج، قصاصات الاحتفال، وشهادة التقدير.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 120 سطراً).
 */

import { useEffect, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { MIN_HONOR_ROLL_PERCENTAGE_SSOT } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import StudentHonorCertificateGenerator from "@/features/electronic-exams-hub/student-honor-certificate-generator";
import ExamConfettiBurst from "./exam-confetti-burst";
import ExamWhatsappParentShareButton from "./exam-whatsapp-parent-share-button";
import { playStudentCelebrationChime } from "@/core/audio/student-exam-sound-effects-engine";

export const MODULE_ID_EXAM_RESULT_SCREEN = "exam_result_screen" as const;

export interface ExamResultScreenProps {
  readonly studentNameAr: string;
  readonly examTitleAr: string;
  readonly percentageScore: number;
}

export default function ExamResultScreen({
  studentNameAr,
  examTitleAr,
  percentageScore,
}: ExamResultScreenProps) {
  const [animatedPct, setAnimatedPct] = useState(0);
  const isHonor = percentageScore >= MIN_HONOR_ROLL_PERCENTAGE_SSOT;

  useEffect(() => {
    playStudentCelebrationChime(isHonor ? "honor" : "complete");
    let frame = 0;
    const totalFrames = 36;
    const interval = window.setInterval(() => {
      frame += 1;
      if (frame >= totalFrames) {
        setAnimatedPct(percentageScore);
        window.clearInterval(interval);
      } else {
        setAnimatedPct(Math.round((percentageScore * frame) / totalFrames));
      }
    }, 32);
    return () => window.clearInterval(interval);
  }, [percentageScore]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentageScore / 100) * circumference;

  return (
    <div className="relative p-6 rounded-3xl platform-card text-center space-y-4 overflow-hidden">
      {isHonor && <ExamConfettiBurst />}

      <div className="relative mx-auto w-32 h-32 flex items-center justify-center">
        <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="var(--bg-surface-muted)"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={isHonor ? "var(--brand-gold)" : "#D97706"}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            style={
              {
                "--ring-total": `${circumference}`,
                "--ring-offset": `${offset}`,
                strokeDashoffset: offset,
              } as React.CSSProperties
            }
            className="exam-ring"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-[var(--text-primary)]">
            {animatedPct}٪
          </span>
          <span className="text-[10px] font-extrabold text-[var(--text-secondary)]">
            النتيجة
          </span>
        </div>
      </div>

      <div
        style={
          isHonor
            ? {
                backgroundColor: "var(--podium-first-bg)",
                borderColor: "var(--podium-first-border)",
              }
            : undefined
        }
        className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-black text-[var(--text-primary)] ${
          isHonor
            ? ""
            : "bg-[var(--bg-surface-muted)] border-[var(--border-hairline)]"
        }`}
      >
        {isHonor && (
          <PlatformVectorIcon
            name="sparkles"
            className="w-4 h-4 inline-block ml-1.5 text-[var(--brand-gold)]"
          />
        )}
        {isHonor
          ? `أحسنت يا ${studentNameAr || "بطل"}! درجتك ${percentageScore}٪ — دخلت قاعة المتميزين!`
          : `درجتك ${percentageScore}٪ — قاعة المتميزين تبدأ من ${MIN_HONOR_ROLL_PERCENTAGE_SSOT}٪، راجع الحلول بالأسفل وحاول في الاختبار القادم.`}
      </div>

      {isHonor && (
        <StudentHonorCertificateGenerator
          studentNameArabic={studentNameAr}
          examTitleArabic={examTitleAr}
          percentageScore={percentageScore}
        />
      )}

      <ExamWhatsappParentShareButton
        studentNameAr={studentNameAr}
        examTitleAr={examTitleAr}
        percentageScore={percentageScore}
        isHonor={isHonor}
      />
    </div>
  );
}
