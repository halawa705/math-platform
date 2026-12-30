"use client";

/**
 * @file studio-single-question-editor-choices-grid.tsx
 * @description شبكة تحرير اختيارات سؤال الاختيار من متعدد وتحديد الإجابة الصحيحة داخل محرر السؤال المبسط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 65 سطراً).
 */

export const MODULE_ID_STUDIO_SINGLE_QUESTION_EDITOR_CHOICES_GRID =
  "studio_single_question_editor_choices_grid" as const;

const CHOICE_LETTERS_AR = ["أ", "ب", "جـ", "د"] as const;

export interface StudioSingleQuestionEditorChoicesGridProps {
  readonly choicesHuman: readonly [string, string, string, string];
  readonly correctIdx: 0 | 1 | 2 | 3;
  readonly onSelectCorrectIdx: (idx: 0 | 1 | 2 | 3) => void;
  readonly onFocusChoice: (idx: number) => void;
  readonly onChangeChoice: (idx: number, value: string) => void;
}

export default function StudioSingleQuestionEditorChoicesGrid({
  choicesHuman,
  correctIdx,
  onSelectCorrectIdx,
  onFocusChoice,
  onChangeChoice,
}: StudioSingleQuestionEditorChoicesGridProps) {
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-black text-slate-700 dark:text-slate-300 block">
        الاختيارات (اضغط على الحرف لتحديده كإجابة صحيحة ✓):
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {([0, 1, 2, 3] as const).map((cIdx) => {
          const isCorrect = correctIdx === cIdx;
          return (
            <div key={cIdx} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectCorrectIdx(cIdx)}
                className={`min-h-[42px] min-w-[42px] rounded-xl text-xs font-black cursor-pointer shrink-0 ${
                  isCorrect
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-[var(--bg-surface)] border border-[var(--border-strong)] text-slate-700 dark:text-slate-300"
                }`}
              >
                {CHOICE_LETTERS_AR[cIdx]} {isCorrect ? "✓" : ""}
              </button>
              <input
                type="text"
                value={choicesHuman[cIdx]}
                onFocus={() => onFocusChoice(cIdx)}
                onChange={(e) => onChangeChoice(cIdx, e.target.value)}
                className="flex-1 min-h-[42px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
