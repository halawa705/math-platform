"use client";

/**
 * @file studio-worksheet-questions-count-card.tsx
 * @description بطاقة التحكم الذرية في أعداد أسئلة ورقة العمل (أمثلة محلولة + اختر + مقالي) وزمن الحل ومساحات الإجابة والتأسيس المبسط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 225 سطراً).
 */

import {
  getMathDifficultyLabelArSSOT,
  type MathDifficultyLevel,
} from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";
import StudioEssayAnswerLinesStepper from "./studio-essay-answer-lines-stepper";
import StudioMcqExplanationCheckboxControl from "./studio-mcq-explanation-checkbox-control";
import StudioDifficultyLevelScaleSelector from "./studio-difficulty-level-scale-selector";

export const MODULE_ID_STUDIO_WORKSHEET_QUESTIONS_COUNT_CARD =
  "studio_worksheet_questions_count_card" as const;

export interface StudioWorksheetQuestionsCountCardProps {
  readonly workedExamplesCount: number;
  readonly workedExamplesEnabled: boolean;
  readonly includeFoundationalIntro: boolean;
  readonly mcqCount: number;
  readonly mcqEnabled: boolean;
  readonly essayCount: number;
  readonly essayEnabled: boolean;
  readonly durationMinutes: number;
  readonly includeAnswerLines: boolean;
  readonly essayAnswerLinesCount?: number;
  readonly includeMcqExplanations?: boolean;
  readonly difficulty: MathDifficultyLevel;
  readonly onChangeDifficulty: (difficulty: MathDifficultyLevel) => void;
  readonly onToggleWorkedExamples: (enabled: boolean) => void;
  readonly onChangeWorkedExamplesCount: (count: number) => void;
  readonly onToggleFoundationalIntro: (enabled: boolean) => void;
  readonly onToggleMcq: (enabled: boolean) => void;
  readonly onChangeMcqCount: (count: number) => void;
  readonly onToggleEssay: (enabled: boolean) => void;
  readonly onChangeEssayCount: (count: number) => void;
  readonly onChangeDuration: (duration: number) => void;
  readonly onToggleAnswerLines: (include: boolean) => void;
  readonly onChangeEssayAnswerLinesCount?: (count: number) => void;
  readonly onToggleMcqExplanations?: (include: boolean) => void;
}

export default function StudioWorksheetQuestionsCountCard({
  workedExamplesCount,
  workedExamplesEnabled,
  includeFoundationalIntro,
  mcqCount,
  mcqEnabled,
  essayCount,
  essayEnabled,
  durationMinutes,
  includeAnswerLines,
  essayAnswerLinesCount = 3,
  includeMcqExplanations = false,
  difficulty,
  onChangeDifficulty,
  onToggleWorkedExamples,
  onChangeWorkedExamplesCount,
  onToggleFoundationalIntro,
  onToggleMcq,
  onChangeMcqCount,
  onToggleEssay,
  onChangeEssayCount,
  onChangeDuration,
  onToggleAnswerLines,
  onChangeEssayAnswerLinesCount,
  onToggleMcqExplanations,
}: StudioWorksheetQuestionsCountCardProps) {
  const effectiveExamples = workedExamplesEnabled ? workedExamplesCount : 0;
  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveEssay = essayEnabled ? essayCount : 0;
  const summaryAr = `${effectiveExamples} أمثلة • ${effectiveMcq} اختر • ${effectiveEssay} مقالي • ${durationMinutes} د • ${getMathDifficultyLabelArSSOT(difficulty)}`;

  return (
    <StudioCollapsibleSectionCard icon="hash" titleAr="الأمثلة وأعداد الأسئلة والصعوبة ومساحات الحل" summaryAr={summaryAr}>
      <div className="space-y-3 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-2.5 rounded-xl border border-emerald-300/70 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-1.5">
            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-black text-emerald-900 dark:text-emerald-200">
              <input
                type="checkbox"
                checked={workedExamplesEnabled}
                onChange={(e) => onToggleWorkedExamples(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>أمثلة محلولة للتوضيح</span>
            </label>
            <input
              type="number"
              min={0}
              max={6}
              disabled={!workedExamplesEnabled}
              value={workedExamplesCount}
              onChange={(e) =>
                onChangeWorkedExamplesCount(Math.max(0, Math.min(6, parseInt(e.target.value || "0", 10))))
              }
              className="w-full min-h-[40px] px-3 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-black text-center disabled:opacity-40"
            />
          </div>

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

        <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/15 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
          <input
            type="checkbox"
            checked={includeFoundationalIntro}
            onChange={(e) => onToggleFoundationalIntro(e.target.checked)}
            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500/40"
          />
          <span>🌱 تضمين تأسيس مبسط للمفهوم من البداية (للموضوعات الممتدة من صفوف سابقة)</span>
        </label>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch">
            {includeAnswerLines && (
              <StudioEssayAnswerLinesStepper
                value={essayAnswerLinesCount}
                onChange={(cnt) => onChangeEssayAnswerLinesCount?.(cnt)}
                compact
              />
            )}
            <StudioMcqExplanationCheckboxControl
              checked={includeMcqExplanations}
              onChange={(checked) => onToggleMcqExplanations?.(checked)}
              compact
            />
          </div>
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
