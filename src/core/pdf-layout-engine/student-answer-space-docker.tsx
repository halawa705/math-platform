"use client";

/**
 * @file student-answer-space-docker.tsx
 * @description مصير مساحات إجابة الطالب (الأسطر المنقطة أو المسطرة) لتدريبات حاول بنفسك وتمارين الواجب.
 * يضمن بقاء أسطر الإجابة مدمجة ورشيقة وبارتفاع محدد دون تمدد رأسي يلتهم مساحة الورقة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 70 سطراً).
 */

import type { AnswerSpaceStyleMode } from "../ssot/pdf-print-settings-ssot";

export const MODULE_ID_STUDENT_ANSWER_SPACE_DOCKER = "student_answer_space_docker" as const;

export interface StudentAnswerSpaceDockerProps {
  readonly isBookletDrill: boolean;
  readonly isBookletHomework: boolean;
  readonly primaryHex: string;
  readonly answerSpaceStyle: AnswerSpaceStyleMode;
  readonly isMcq?: boolean;
  readonly lineCount?: number;
  readonly blankStudentAxisSvgMarkup?: string;
  readonly solutionStripBgHex?: string;
  readonly solutionStripGradientCss?: string;
  readonly solutionStripBorderHex?: string;
  readonly solutionStripTextHex?: string;
}

export function StudentAnswerSpaceDocker({
  isBookletDrill,
  isBookletHomework,
  primaryHex,
  answerSpaceStyle,
  isMcq = false,
  lineCount = 2,
  blankStudentAxisSvgMarkup,
  solutionStripBgHex,
  solutionStripGradientCss,
  solutionStripBorderHex,
  solutionStripTextHex,
}: StudentAnswerSpaceDockerProps) {
  if (answerSpaceStyle === "hidden" || isMcq || ((!lineCount || lineCount <= 0) && !blankStudentAxisSvgMarkup)) return null;

  const hasRichStrip = Boolean(solutionStripGradientCss || solutionStripBgHex);
  const labelColor = solutionStripTextHex ?? (isBookletDrill ? "#4338CA" : isBookletHomework ? "#9D174D" : primaryHex);
  const labelText = hasRichStrip ? "الحـــــــــل" : "الإجابة:";

  const gapClass = lineCount <= 3 ? "gap-1.5" : lineCount <= 6 ? "gap-1" : "gap-0.5";
  const itemHeightClass = lineCount <= 3 ? "h-[22px]" : lineCount <= 5 ? "h-[19px]" : "h-[16px]";

  const renderLine = (lineIdx: number) =>
    answerSpaceStyle === "dotted" ? (
      <div
        key={lineIdx}
        className="flex-1 min-w-0 h-full border-b-[1.5px] border-dotted border-slate-400"
      />
    ) : (
      <div
        key={lineIdx}
        className={`flex-1 min-w-0 h-full ${
          answerSpaceStyle === "lined" ? "border-b border-solid border-slate-300" : "bg-white border border-slate-200"
        }`}
      />
    );

  /* التسمية تشغل نفس صف السطر الأول (توفير صف كامل لكل بطاقة دون تقليل أسطر الكتابة). */
  const isPhotocopy = primaryHex === "#000000";
  return (
    <div
      className={`mt-auto ${
        hasRichStrip ? "" : "px-2 pt-1"
      } pb-1.5 ${
        isPhotocopy ? "bg-white" : "bg-slate-50/70"
      } border-t border-slate-200 flex flex-col ${gapClass}`}
    >
      {hasRichStrip && (
        <div
          style={{
            background: solutionStripGradientCss ?? solutionStripBgHex,
            backgroundColor: solutionStripBgHex,
            borderBottom: `1px solid ${solutionStripBorderHex ?? "#CBD5E1"}`,
            color: labelColor,
            WebkitPrintColorAdjust: "exact",
            printColorAdjust: "exact",
          }}
          className="w-full px-2 py-0.5 flex items-center justify-center text-[0.76em] font-black leading-none select-none"
        >
          {labelText.replace(":", "")}
        </div>
      )}
      <div className={`${hasRichStrip ? "px-2 pt-0.5" : ""} flex flex-col ${gapClass}`}>
        {blankStudentAxisSvgMarkup && (
          <div className="mx-auto max-w-[260px] rounded border border-slate-200 bg-white p-1" dangerouslySetInnerHTML={{ __html: blankStudentAxisSvgMarkup }} />
        )}
        {Array.from({ length: lineCount }, (_, i) => i + 1).map((lineIdx) => (
          <div key={lineIdx} className={`${itemHeightClass} w-full flex items-end gap-2`} style={lineIdx === 1 ? { minHeight: "1.1em" } : undefined}>
            {!hasRichStrip && lineIdx === 1 && (
              <span style={{ color: labelColor }} className="text-[0.74em] font-black leading-none shrink-0 select-none self-center">
                {labelText}
              </span>
            )}
            {renderLine(lineIdx)}
          </div>
        ))}
      </div>
    </div>
  );
}