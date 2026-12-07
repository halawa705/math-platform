"use client";

/**
 * @file studio-question-geometry-live-editor.tsx
 * @description محرر ذري فوري لوصف الرسم الهندسي أو البياني داخل بطاقة فحص السؤال
 * يعيد تشغيل محرك الرسوميات المحدث فورياً ويربط الـ SVG الجديد بالسؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 95 سطراً).
 */

import React, { useState } from "react";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";
import { extractExamQuestionDiagrams } from "@math-pdf-core/ingestion/exam-question-diagram-extractor";
import StudioGeometryVisualQuickEditor from "./studio-geometry-visual-quick-editor";
import StudioCartesianGraphQuickEditor from "./studio-cartesian-graph-quick-editor";
import StudioSavedFiguresLibraryDrawer from "./studio-saved-figures-library-drawer";

export const MODULE_ID_STUDIO_QUESTION_GEOMETRY_LIVE_EDITOR =
  "studio_question_geometry_live_editor" as const;

export interface StudioQuestionGeometryLiveEditorProps {
  readonly question: QuestionAssessmentIR;
  readonly gradeId?: string;
  readonly onApplyDiagramPatch: (patch: Partial<QuestionAssessmentIR>) => void;
}

export default function StudioQuestionGeometryLiveEditor({
  question,
  gradeId,
  onApplyDiagramPatch,
}: StudioQuestionGeometryLiveEditorProps) {
  const [tagDraft, setTagDraft] = useState<string>(question.rawDrawingTagArabic ?? "");
  const isLocked = Boolean(question.isFigureLocked);
  const numeralMode = question.numeralMode ?? "western";
  const notationLanguage = question.notationLanguage ?? "english";

  const handleRebuildFigure = (nextTag: string) => {
    if (isLocked) return;
    setTagDraft(nextTag);
    const trimmed = nextTag.trim();
    const syntheticBlock = trimmed
      ? `${question.promptArabic}\nالرسم: ${trimmed}`
      : question.promptArabic;

    const extracted = extractExamQuestionDiagrams({
      block: syntheticBlock,
      basePrompt: question.promptArabic,
      rawDrawing: trimmed,
      branchId: question.branchId,
      lessonId: question.lessonId,
      lessonTitleArabic: question.lessonTitleArabic,
      orderNumber: question.displayOrderNumber,
      gradeId,
      notationLanguage,
      numeralMode,
    });

    onApplyDiagramPatch({
      rawDrawingTagArabic: trimmed || undefined,
      attachedGeometryFigure: extracted.attachedGeometryFigure,
      graphSpec: extracted.graphSpec,
      rawSvgMarkup: extracted.rawSvgMarkup,
      figureDiagnosticsAr: extracted.figureDiagnosticsAr,
    });
  };

  return (
    <div className="space-y-2 p-2.5 rounded-xl bg-[var(--bg-surface-muted)] dark:bg-slate-900 border border-[var(--brand-gold)]/45 dark:border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-black text-[11px] text-[var(--brand-primary)]">
          📐 وصف وتعديل الشكل الهندسي / البياني:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onApplyDiagramPatch({ isFigureLocked: !isLocked })}
            className={`min-h-[32px] px-2.5 rounded-lg text-[10px] font-black cursor-pointer border ${
              isLocked
                ? "bg-emerald-600 border-emerald-700 text-white"
                : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            }`}
          >
            {isLocked ? "🔒 مقفول (فك القفل)" : "🔓 قفل الرسم المعتمد"}
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => handleRebuildFigure(tagDraft)}
            className="min-h-[32px] px-2.5 rounded-lg bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-[10px] font-black cursor-pointer disabled:opacity-45"
          >
            🔄 إعادة توليد الشكل
          </button>
        </div>
      </div>
      <input
        type="text"
        disabled={isLocked}
        value={tagDraft}
        onChange={(e) => handleRebuildFigure(e.target.value)}
        placeholder='[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"}}]'
        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold disabled:opacity-50"
      />
      {question.figureDiagnosticsAr && question.figureDiagnosticsAr.length > 0 && (
        <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
          ⚠️ {question.figureDiagnosticsAr[0]}
        </div>
      )}
      {question.attachedGeometryFigure && question.attachedGeometryFigure.vertices.length > 0 && (
        <StudioGeometryVisualQuickEditor
          geometryFigure={question.attachedGeometryFigure}
          isLocked={isLocked}
          numeralMode={numeralMode}
          notationLanguage={notationLanguage}
          onChangeFigure={(nextFig) => onApplyDiagramPatch({ attachedGeometryFigure: nextFig })}
        />
      )}
      {question.graphSpec && (
        <StudioCartesianGraphQuickEditor
          graphSpec={question.graphSpec}
          isLocked={isLocked}
          numeralMode={numeralMode}
          notationLanguage={notationLanguage}
          onChangeGraphSpec={(nextSpec) => onApplyDiagramPatch({ graphSpec: nextSpec })}
        />
      )}
      <StudioSavedFiguresLibraryDrawer
        currentFigurePayload={
          question.attachedGeometryFigure || question.graphSpec || question.rawSvgMarkup
            ? {
                geometryFigure: question.attachedGeometryFigure,
                graphSpec: question.graphSpec,
                rawSvgMarkup: question.rawSvgMarkup,
                defaultTitleAr: question.lessonTitleArabic || `سؤال ${question.displayOrderNumber}`,
              }
            : undefined
        }
        isLocked={isLocked}
        numeralMode={numeralMode}
        notationLanguage={notationLanguage}
        onInsertFigure={(rec) =>
          !isLocked &&
          onApplyDiagramPatch({
            attachedGeometryFigure: rec.geometryFigure,
            graphSpec: rec.graphSpec,
            rawSvgMarkup: rec.rawSvgMarkup,
            figureDiagnosticsAr: undefined,
          })
        }
      />
    </div>
  );
}
