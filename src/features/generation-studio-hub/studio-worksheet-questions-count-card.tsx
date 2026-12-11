"use client";

/**
 * @file studio-worksheet-questions-count-card.tsx
 * @description بطاقة التحكم الذرية في أعداد أسئلة ورقة العمل (اختر ومقالي) وزمن الحل ومساحات الإجابة المنقطة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 120 سطراً).
 */

import {
  getMathDifficultyLabelArSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioEssayAnswerLinesStepper from "./studio-essay-answer-lines-stepper";
import StudioDifficultyLevelScaleSelector from "./studio-difficulty-level-scale-selector";

export const MODULE_ID_STUDIO_WORKSHEET_QUESTIONS_COUNT_CARD =
  "studio_worksheet_questions_count_card" as const;

export interface StudioWorksheetQuestionsCountCardProps {
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly essayCount: number;
  readonly essayEnabled: boolean;
  readonly durationMinutes: number;
  readonly includeAnswerLines: boolean;
  readonly essayAnswerLinesCount?: number;
  readonly difficulty: MathDifficultyLevel;
  readonly onChangeDifficulty: (difficulty: MathDifficultyLevel) => void;
  readonly onToggleMcq: (enabled: boolean) => void;
  readonly onChangeMcqCount: (count: number) => void;
  readonly onToggleEssay: (enabled: boolean) => void;
  readonly onChangeEssayCount: (count: number) => void;
  readonly onChangeDuration: (duration: number) => void;
  readonly onToggleAnswerLines: (include: boolean) => void;
  readonly onChangeEssayAnswerLinesCount?: (count: number) => void;
}

export default function StudioWorksheetQuestionsCountCard({
  mcqCount,
  mcqEnabled,
  essayCount,
  essayEnabled,
  durationMinutes,
  includeAnswerLines,
  essayAnswerLinesCount = 3,
  difficulty,
  onChangeDifficulty,
  onToggleMcq,
  onChangeMcqCount,
  onToggleEssay,
  onChangeEssayCount,
  onChangeDuration,
  onToggleAnswerLines,
  onChangeEssayAnswerLinesCount,
}: StudioWorksheetQuestionsCountCardProps) {
  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveEssay = essayEnabled ? essayCount : 0;
  const summaryAr = `${effectiveMcq} اختر • ${effectiveEssay} مقالي • ${durationMinutes} دقيقة • ${getMathDifficultyLabelArSSOT(difficulty)}`;

  return (
    <StudioCollapsibleSectionCard icon="hash" titleAr="أعداد الأسئلة والصعوبة ومساحات الحل" summaryAr={summaryAr}>
      <div className="space-y-3 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5">
            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-black text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={mcqEnabled}
                onChange={(e) => onToggleMcq(e.target.checked)}
                className="rounded text-[var(--brand-primary)]"
              />
              <span>اختر من متعدد (MCQ)</span>
            </label>
            <input
              type="number"
              min={0}
              disabled={!mcqEnabled}
              value={mcqCount}
              onChange={(e) => onChangeMcqCount(Math.max(0, parseInt(e.target.value || "0", 10)))}
              className="w-full min-h-[40px] px-3 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-sm font-black text-center disabled:opacity-40"
            />
          </div>

          <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5">
            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-black text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={essayEnabled}
                onChange={(e) => onToggleEssay(e.target.checked)}
                className="rounded text-[var(--brand-primary)]"
              />
              <span>أسئلة مقالية وبرهان</span>
            </label>
            <input
              type="number"
              min={0}
              disabled={!essayEnabled}
              value={essayCount}
              onChange={(e) => onChangeEssayCount(Math.max(0, parseInt(e.target.value || "0", 10)))}
              className="w-full min-h-[40px] px-3 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-sm font-black text-center disabled:opacity-40"
            />
          </div>

          <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5">
            <div className="text-xs font-black text-slate-700 dark:text-slate-300">
              <span>الزمن المقترح للحل (د)</span>
            </div>
            <input
              type="number"
              min={5}
              value={durationMinutes}
              onChange={(e) => onChangeDuration(Math.max(5, parseInt(e.target.value || "25", 10)))}
              className="w-full min-h-[40px] px-3 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-sm font-black text-center"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-extrabold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeAnswerLines}
              onChange={(e) => onToggleAnswerLines(e.target.checked)}
              className="w-4 h-4 rounded text-[var(--brand-primary)] focus:ring-[var(--brand-gold)]/40"
            />
            <span>✍️ تضمين مساحات أسطر منقطة للحل داخل الورقة المطبوعة (Answer Lines)</span>
          </label>

          {includeAnswerLines && (
            <StudioEssayAnswerLinesStepper
              value={essayAnswerLinesCount}
              onChange={(cnt) => onChangeEssayAnswerLinesCount?.(cnt)}
              compact
            />
          )}
        </div>

        <div className="pt-2 border-t border-[var(--border-hairline)]">
          <StudioDifficultyLevelScaleSelector
            value={difficulty}
            onChange={onChangeDifficulty}
          />
        </div>
      </div>
    </StudioCollapsibleSectionCard>
  );
}
