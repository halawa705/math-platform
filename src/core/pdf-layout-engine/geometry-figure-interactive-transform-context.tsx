"use client";

/**
 * @file geometry-figure-interactive-transform-context.tsx
 * @description سياق تفاعلي لمعاينة الأوراق يفتح شريط التدوير السريع (90° يمين/يسار وعكس أفقي)
 * عند الضغط على أي شكل هندسي للاستمرار في التدوير اللانهائي حتى الاستقرار على الاتجاه المطلوب،
 * مع عزله كلياً عن تصدير الـ PDF.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import type { GeometryFigureOrientationAction } from "../geometry-engine/geometry-figure-orientation-transformer";

interface GeometryFigureInteractiveTransformState {
  readonly activeFigureId: string | null;
  readonly setActiveFigureId: (id: string | null) => void;
  readonly onTransformFigure?: (figureId: string, action: GeometryFigureOrientationAction) => void;
}

const GeometryFigureInteractiveTransformContext =
  createContext<GeometryFigureInteractiveTransformState>({
    activeFigureId: null,
    setActiveFigureId: () => {},
    onTransformFigure: undefined,
  });

export function GeometryFigureInteractiveTransformProvider({
  onTransformFigure,
  children,
}: {
  readonly onTransformFigure?: (figureId: string, action: GeometryFigureOrientationAction) => void;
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
      value={{ activeFigureId, setActiveFigureId, onTransformFigure }}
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
  onTransform,
  onClose,
}: {
  readonly figureId: string;
  readonly onTransform: (figureId: string, action: GeometryFigureOrientationAction) => void;
  readonly onClose: () => void;
}) {
  const btnCls =
    "min-h-[32px] px-2 rounded-lg bg-slate-800 hover:bg-indigo-700 text-white text-[10px] font-black cursor-pointer transition whitespace-nowrap";

  return (
    <div
      dir="rtl"
      data-no-print="true"
      onClick={(e) => e.stopPropagation()}
      className="print:hidden absolute -top-10 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 p-1 rounded-xl bg-slate-900/95 border border-slate-700 shadow-lg"
    >
      <button
        type="button"
        title="تدوير 90° لليمين"
        onClick={() => onTransform(figureId, "rotate_cw")}
        className={btnCls}
      >
        ↻ 90° يمين
      </button>
      <button
        type="button"
        title="تدوير 90° لليسار"
        onClick={() => onTransform(figureId, "rotate_ccw")}
        className={btnCls}
      >
        ↺ 90° يسار
      </button>
      <button
        type="button"
        title="عكس أفقي يمين/يسار"
        onClick={() => onTransform(figureId, "flip_h")}
        className={btnCls}
      >
        ⇄ عكس
      </button>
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
