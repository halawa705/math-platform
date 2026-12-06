"use client";

/**
 * @file geometry-figure-interactive-transform-context.tsx
 * @description سياق تفاعلي لمعاينة الأوراق يفتح شريط التحكم السريع (تدوير 90° يمين/يسار، عكس أفقي،
 * تكبير/تصغير فوري، وفتح نافذة التعديل السريع) عند الضغط على أي شكل هندسي أو رسم بياني في المعاينة،
 * مع عزله كلياً عن تصدير الـ PDF.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 165 سطراً).
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import type { GeometryFigureOrientationAction } from "../geometry-engine/geometry-figure-orientation-transformer";
import type { PreviewFigureScaleMode } from "./preview-figure-live-mutation-helpers";

interface GeometryFigureInteractiveTransformState {
  readonly activeFigureId: string | null;
  readonly setActiveFigureId: (id: string | null) => void;
  readonly onTransformFigure?: (figureId: string, action: GeometryFigureOrientationAction) => void;
  readonly onScaleFigure?: (targetId: string, mode: PreviewFigureScaleMode) => void;
  readonly onEditFigure?: (questionId: string) => void;
}

const GeometryFigureInteractiveTransformContext =
  createContext<GeometryFigureInteractiveTransformState>({
    activeFigureId: null,
    setActiveFigureId: () => {},
    onTransformFigure: undefined,
    onScaleFigure: undefined,
    onEditFigure: undefined,
  });

export function GeometryFigureInteractiveTransformProvider({
  onTransformFigure,
  onScaleFigure,
  onEditFigure,
  children,
}: {
  readonly onTransformFigure?: (figureId: string, action: GeometryFigureOrientationAction) => void;
  readonly onScaleFigure?: (targetId: string, mode: PreviewFigureScaleMode) => void;
  readonly onEditFigure?: (questionId: string) => void;
  readonly children: React.ReactNode;
}) {
  const [activeFigureId, setActiveFigureId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeFigureId) return;
    const handleDismiss = () => setActiveFigureId(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveFigureId(null);
    };
    document.addEventListener("click", handleDismiss);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("click", handleDismiss);
      document.removeEventListener("keydown", handleKey);
    };
  }, [activeFigureId]);

  return (
    <GeometryFigureInteractiveTransformContext.Provider
      value={{
        activeFigureId,
        setActiveFigureId,
        onTransformFigure,
        onScaleFigure,
        onEditFigure,
      }}
    >
      {children}
    </GeometryFigureInteractiveTransformContext.Provider>
  );
}

export function useGeometryFigureInteractiveTransform(): GeometryFigureInteractiveTransformState {
  return useContext(GeometryFigureInteractiveTransformContext);
}

export function GeometryFigureOrientationFloatingBar({
  figureId,
  questionId,
  canRotateFlip,
  currentScalePct = 100,
  onTransform,
  onScale,
  onEdit,
  onClose,
}: {
  readonly figureId: string;
  readonly questionId?: string;
  readonly canRotateFlip: boolean;
  readonly currentScalePct?: number;
  readonly onTransform?: (figureId: string, action: GeometryFigureOrientationAction) => void;
  readonly onScale?: (targetId: string, mode: PreviewFigureScaleMode) => void;
  readonly onEdit?: (questionId: string) => void;
  readonly onClose: () => void;
}) {
  const btnCls =
    "min-h-[32px] px-2 rounded-lg bg-slate-800 hover:bg-indigo-700 text-white text-[10px] font-black cursor-pointer transition whitespace-nowrap inline-flex items-center justify-center";

  return (
    <div
      dir="rtl"
      data-no-print="true"
      onClick={(e) => e.stopPropagation()}
      className="print:hidden absolute top-1 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-xl bg-slate-900/95 border border-slate-700 shadow-xl w-max max-w-[260px]"
    >
      {canRotateFlip && onTransform && (
        <>
          <button
            type="button"
            title="تدوير 90° لليمين"
            onClick={() => onTransform(figureId, "rotate_cw")}
            className={btnCls}
          >
            ↻ 90°
          </button>
          <button
            type="button"
            title="تدوير 90° لليسار"
            onClick={() => onTransform(figureId, "rotate_ccw")}
            className={btnCls}
          >
            ↺ 90°
          </button>
          <button
            type="button"
            title="عكس أفقي يمين/يسار"
            onClick={() => onTransform(figureId, "flip_h")}
            className={btnCls}
          >
            ⇄ عكس
          </button>
        </>
      )}

      {onScale && (
        <>
          <button
            type="button"
            title="تصغير الرسم"
            onClick={() => onScale(questionId || figureId, "zoom_out")}
            className={btnCls}
          >
            −
          </button>
          <button
            type="button"
            title="إرجاع المقاس الطبيعي 100%"
            onClick={() => onScale(questionId || figureId, "reset")}
            className="min-h-[32px] px-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-teal-200 text-[10px] font-black cursor-pointer whitespace-nowrap"
          >
            {currentScalePct}%
          </button>
          <button
            type="button"
            title="تكبير الرسم"
            onClick={() => onScale(questionId || figureId, "zoom_in")}
            className={btnCls}
          >
            +
          </button>
        </>
      )}

      {onEdit && questionId && (
        <button
          type="button"
          title="تعديل الشكل والمعطيات"
          onClick={() => {
            onClose();
            onEdit(questionId);
          }}
          className="min-h-[32px] px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black cursor-pointer whitespace-nowrap"
        >
          ✏️ تعديل
        </button>
      )}

      <button
        type="button"
        title="إغلاق"
        onClick={onClose}
        className="min-h-[32px] px-1.5 rounded-lg bg-slate-700 hover:bg-rose-600 text-white text-[10px] font-black cursor-pointer"
      >
        ✕
      </button>
    </div>
  );
}
