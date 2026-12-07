"use client";

/**
 * @file studio-single-question-no-latex-editor.tsx
 * @description محرر بصري مبسط لسؤال واحد بدون لغة LaTeX: يعرض النص والاختيارات وخطوات الحل بشكل طبيعي،
 * ويوفر شريط رموز رياضية بضغطة زر ومعاينة فورية مطبوعة وزر استعادة الأصل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 270 سطراً).
 */

import { useRef, useState } from "react";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import {
  humanReadableMathToLatex,
  latexTextToHumanReadableMath,
  TEACHER_MATH_QUICK_SYMBOLS,
} from "@math-pdf-core/math-text/human-readable-math-latex-bridge";
import StudioQuestionFigureControlsPanel from "./studio-question-figure-controls-panel";
import StudioUniversalStatsChartEditor from "./studio-universal-stats-chart-editor";
import StudioNumberLineIntervalEditor from "./studio-number-line-interval-editor";

export const MODULE_ID_STUDIO_SINGLE_QUESTION_NO_LATEX_EDITOR =
  "studio_single_question_no_latex_editor" as const;

const CHOICE_LETTERS_AR = ["أ", "ب", "جـ", "د"] as const;

type EditableTarget =
  | { readonly kind: "prompt" }
  | { readonly kind: "choice"; readonly idx: number }
  | { readonly kind: "step"; readonly idx: number }
  | { readonly kind: "answer" };

export interface StudioSingleQuestionNoLatexEditorProps {
  readonly question: PrintableMathQuestionItem;
  readonly displayNumber: number;
  readonly notationLanguage: MathNotationLanguage;
  readonly numeralMode: NumeralDisplayMode;
  readonly onSave: (updated: PrintableMathQuestionItem) => void;
  readonly onCancel: () => void;
}

export default function StudioSingleQuestionNoLatexEditor({
  question,
  displayNumber,
  notationLanguage,
  numeralMode,
  onSave,
  onCancel,
}: StudioSingleQuestionNoLatexEditorProps) {
  const originalRef = useRef<PrintableMathQuestionItem>(question);
  const [promptHuman, setPromptHuman] = useState<string>(() => latexTextToHumanReadableMath(question.promptAr));
  const [choicesHuman, setChoicesHuman] = useState<[string, string, string, string]>(() => {
    const ch = question.mcqChoicesAr ?? ["", "", "", ""];
    return [
      latexTextToHumanReadableMath(ch[0] || ""),
      latexTextToHumanReadableMath(ch[1] || ""),
      latexTextToHumanReadableMath(ch[2] || ""),
      latexTextToHumanReadableMath(ch[3] || ""),
    ];
  });
  const [correctIdx, setCorrectIdx] = useState<0 | 1 | 2 | 3>(question.correctMcqIndex ?? 0);
  const [stepsHuman, setStepsHuman] = useState<string[]>(() =>
    (question.solutionStepsAr ?? []).map((s) => latexTextToHumanReadableMath(s))
  );
  const [answerHuman, setAnswerHuman] = useState<string>(() => latexTextToHumanReadableMath(question.modelAnswerAr || ""));
  const [editedQuestionSvg, setEditedQuestionSvg] = useState<string | undefined>(question.geometryFigure?.rawSvgMarkup ?? question.rawSvgMarkup);
  const [editedSolutionSvg, setEditedSolutionSvg] = useState<string | undefined>(question.solutionRawSvgMarkup);
  const [editedGeometryFigure, setEditedGeometryFigure] = useState(question.geometryFigure);
  const [editedGraphSpec, setEditedGraphSpec] = useState(question.graphSpec);
  const [isFigureLocked, setIsFigureLocked] = useState<boolean>(Boolean(question.isFigureLocked));
  const [isFigureHidden, setIsFigureHidden] = useState<boolean>(false);
  const [figureScaleOverride, setFigureScaleOverride] = useState<number | undefined>(question.figureScaleOverride);
  const [activeTarget, setActiveTarget] = useState<EditableTarget>({ kind: "prompt" });
  const hadOriginalFigure = Boolean(editedGeometryFigure || editedGraphSpec || editedQuestionSvg);

  const hasMcq = Boolean(question.kind === "mcq" || question.mcqChoicesAr);
  const previewPromptLatex = humanReadableMathToLatex(promptHuman);

  const insertSymbol = (token: string) => {
    if (activeTarget.kind === "prompt") {
      setPromptHuman((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`);
    } else if (activeTarget.kind === "choice") {
      setChoicesHuman((prev) => {
        const next: [string, string, string, string] = [...prev] as [string, string, string, string];
        next[activeTarget.idx] = `${next[activeTarget.idx]}${token}`;
        return next;
      });
    } else if (activeTarget.kind === "step") {
      setStepsHuman((prev) => prev.map((s, i) => (i === activeTarget.idx ? `${s}${token}` : s)));
    } else {
      setAnswerHuman((prev) => `${prev}${token}`);
    }
  };

  const restoreOriginal = () => {
    const orig = originalRef.current;
    setPromptHuman(latexTextToHumanReadableMath(orig.promptAr));
    const ch = orig.mcqChoicesAr ?? ["", "", "", ""];
    setChoicesHuman([
      latexTextToHumanReadableMath(ch[0] || ""),
      latexTextToHumanReadableMath(ch[1] || ""),
      latexTextToHumanReadableMath(ch[2] || ""),
      latexTextToHumanReadableMath(ch[3] || ""),
    ]);
    setCorrectIdx(orig.correctMcqIndex ?? 0);
    setStepsHuman((orig.solutionStepsAr ?? []).map((s) => latexTextToHumanReadableMath(s)));
    setAnswerHuman(latexTextToHumanReadableMath(orig.modelAnswerAr || ""));
    setEditedQuestionSvg(orig.geometryFigure?.rawSvgMarkup ?? orig.rawSvgMarkup);
    setEditedSolutionSvg(orig.solutionRawSvgMarkup);
    setEditedGeometryFigure(orig.geometryFigure);
    setEditedGraphSpec(orig.graphSpec);
    setIsFigureLocked(Boolean(orig.isFigureLocked));
    setIsFigureHidden(false);
    setFigureScaleOverride(orig.figureScaleOverride);
  };

  const handleSave = () => {
    const nextPrompt = humanReadableMathToLatex(promptHuman);
    const nextChoices: readonly [string, string, string, string] | undefined = hasMcq
      ? [humanReadableMathToLatex(choicesHuman[0]), humanReadableMathToLatex(choicesHuman[1]), humanReadableMathToLatex(choicesHuman[2]), humanReadableMathToLatex(choicesHuman[3])]
      : undefined;
    const nextSteps = stepsHuman.map((s) => humanReadableMathToLatex(s)).filter((s) => s.trim().length > 0);
    const nextAnswer = humanReadableMathToLatex(answerHuman) || (nextChoices ? nextChoices[correctIdx] : nextSteps[nextSteps.length - 1] ?? "");

    const baseGeo = isFigureHidden ? undefined : editedGeometryFigure;
    const hasResolvedFigure = !isFigureHidden && Boolean(baseGeo || editedGraphSpec || editedQuestionSvg);
    onSave({
      ...question,
      promptAr: nextPrompt || question.promptAr,
      mcqChoicesAr: nextChoices,
      correctMcqIndex: hasMcq ? correctIdx : question.correctMcqIndex,
      solutionStepsAr: nextSteps.length > 0 ? nextSteps : question.solutionStepsAr,
      modelAnswerAr: nextAnswer || question.modelAnswerAr,
      geometryFigure: baseGeo && editedQuestionSvg ? { ...baseGeo, rawSvgMarkup: editedQuestionSvg } : baseGeo,
      graphSpec: isFigureHidden ? undefined : editedGraphSpec,
      rawSvgMarkup: isFigureHidden ? undefined : editedQuestionSvg && !baseGeo ? editedQuestionSvg : undefined,
      isFigureLocked,
      figureScaleOverride: isFigureHidden ? undefined : figureScaleOverride,
      solutionRawSvgMarkup: editedSolutionSvg ?? question.solutionRawSvgMarkup,
      figureDiagnosticsAr: hasResolvedFigure || isFigureHidden ? undefined : question.figureDiagnosticsAr,
      partialStatsFigureSpec: hasResolvedFigure || isFigureHidden ? undefined : question.partialStatsFigureSpec,
    });
  };

  return (
    <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] dark:bg-slate-900 border-2 border-[var(--brand-gold)]/45 dark:border-[var(--brand-gold)]/45 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-black text-[var(--brand-primary)]">
          ✏️ تعديل السؤال س{displayNumber} بدون كتابة رموز معقدة
        </span>
        <button type="button" onClick={restoreOriginal} className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-black text-slate-700 dark:text-slate-200 cursor-pointer">
          ↺ استعادة الأصل
        </button>
      </div>

      {/* شريط الرموز الجاهزة باللمس */}
      <div className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
        <div className="text-[10px] font-bold text-slate-500">
          اضغط أي رمز لإضافته مكان التعديل النشط (للكسور اكتب مثل 3/5، وللجذر √12، وللأسس x²):
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {TEACHER_MATH_QUICK_SYMBOLS.map((sym) => (
            <button key={sym.label} type="button" title={sym.hintAr} onClick={() => insertSymbol(sym.insert)} className="min-h-[38px] min-w-[38px] px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[var(--bg-surface-muted)] border border-slate-200 dark:border-slate-700 text-xs font-black text-[var(--brand-primary)] shrink-0 cursor-pointer">
              {sym.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">نص السؤال:</span>
        <textarea rows={3} value={promptHuman} onFocus={() => setActiveTarget({ kind: "prompt" })} onChange={(e) => setPromptHuman(e.target.value)} className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold leading-relaxed" />
      </label>

      {hasMcq && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-black text-slate-700 dark:text-slate-300 block">
            الاختيارات (اضغط على الحرف لتحديده كإجابة صحيحة ✓):
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {([0, 1, 2, 3] as const).map((cIdx) => {
              const isCorrect = correctIdx === cIdx;
              return (
                <div key={cIdx} className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setCorrectIdx(cIdx)} className={`min-h-[42px] min-w-[42px] rounded-xl text-xs font-black cursor-pointer shrink-0 ${isCorrect ? "bg-emerald-600 text-white shadow-sm" : "bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`}>
                    {CHOICE_LETTERS_AR[cIdx]} {isCorrect ? "✓" : ""}
                  </button>
                  <input
                    type="text"
                    value={choicesHuman[cIdx]}
                    onFocus={() => setActiveTarget({ kind: "choice", idx: cIdx })}
                    onChange={(e) => {
                      const next: [string, string, string, string] = [...choicesHuman] as [string, string, string, string];
                      next[cIdx] = e.target.value;
                      setChoicesHuman(next);
                    }}
                    className="flex-1 min-h-[42px] px-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* خطوات الحل أو الإجابة النهائية */}
      {(stepsHuman.length > 0 || !hasMcq) && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">خطوات الحل:</span>
            <button
              type="button"
              onClick={() => setStepsHuman((prev) => [...prev, ""])}
              className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-[var(--brand-gold)]/45 dark:border-slate-700 text-[10px] font-black text-[var(--brand-primary)] cursor-pointer"
            >
              + إضافة خطوة
            </button>
          </div>
          {stepsHuman.map((st, sIdx) => (
            <div key={sIdx} className="flex items-center gap-1.5">
              <input
                type="text"
                value={st}
                onFocus={() => setActiveTarget({ kind: "step", idx: sIdx })}
                onChange={(e) => setStepsHuman((prev) => prev.map((v, i) => (i === sIdx ? e.target.value : v)))}
                className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold"
              />
              <button
                type="button"
                onClick={() => setStepsHuman((prev) => prev.filter((_, i) => i !== sIdx))}
                className="min-h-[40px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-black cursor-pointer"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">الإجابة النهائية المختصرة:</span>
        <input type="text" value={answerHuman} onFocus={() => setActiveTarget({ kind: "answer" })} onChange={(e) => setAnswerHuman(e.target.value)} className="w-full min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold" />
      </label>

      <StudioQuestionFigureControlsPanel
        geometryFigure={editedGeometryFigure}
        graphSpec={editedGraphSpec}
        rawSvgMarkup={editedQuestionSvg}
        defaultFigureTitleAr={`سؤال ${displayNumber}`}
        hasAnyFigure={hadOriginalFigure}
        isFigureHidden={isFigureHidden}
        isFigureLocked={isFigureLocked}
        hasRawSvgOverride={Boolean(editedQuestionSvg && !editedGeometryFigure)}
        figureScaleOverride={figureScaleOverride}
        numeralMode={numeralMode}
        notationLanguage={notationLanguage}
        onToggleHideFigure={() => !isFigureLocked && setIsFigureHidden((prev) => !prev)}
        onToggleLockFigure={() => setIsFigureLocked((prev) => !prev)}
        onChangeGeometryFigure={setEditedGeometryFigure}
        onChangeGraphSpec={setEditedGraphSpec}
        onInsertSavedFigure={(rec) => {
          if (isFigureLocked) return;
          setIsFigureHidden(false);
          setEditedGeometryFigure(rec.geometryFigure);
          setEditedGraphSpec(rec.graphSpec);
          setEditedQuestionSvg(rec.rawSvgMarkup);
        }}
        onChangeFigureScaleOverride={setFigureScaleOverride}
      />

      {!isFigureHidden && (
        <>
          <StudioUniversalStatsChartEditor
            questionSvg={editedQuestionSvg}
            solutionSvg={editedSolutionSvg}
            partialStatsSpec={question.partialStatsFigureSpec}
            numeralMode={numeralMode}
            isLocked={isFigureLocked}
            onChangeSvg={(nextSvg, tgt) => {
              if (tgt === "solution") {
                setEditedSolutionSvg(nextSvg);
              } else {
                setEditedGeometryFigure(undefined);
                setEditedGraphSpec(undefined);
                setEditedQuestionSvg(nextSvg);
              }
            }}
          />
          <StudioNumberLineIntervalEditor
            questionSvg={editedQuestionSvg}
            solutionSvg={editedSolutionSvg}
            promptAr={promptHuman}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
            isLocked={isFigureLocked}
            onChangeSvg={(nextSvg, tgt) => {
              if (tgt === "solution") {
                setEditedSolutionSvg(nextSvg);
              } else {
                setEditedGeometryFigure(undefined);
                setEditedGraphSpec(undefined);
                setEditedQuestionSvg(nextSvg);
              }
            }}
          />
        </>
      )}

      {/* معاينة فورية لشكل السؤال كما سيظهر في الورقة */}
      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-emerald-300 dark:border-emerald-800 space-y-1">
        <div className="text-[10px] font-black text-emerald-800 dark:text-emerald-300">👁️ معاينة فورية كما ستُطبع:</div>
        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
          <SafeKaTeXBiDiMathRenderer text={previewPromptLatex} numeralMode={numeralMode} notationLanguage={notationLanguage} />
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSave}
          className="flex-1 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-sm"
        >
          💾 حفظ التعديل وتحديث الورقة
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[46px] px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          إلغاء
        </button>
      </div>
    </div>
  );
}
