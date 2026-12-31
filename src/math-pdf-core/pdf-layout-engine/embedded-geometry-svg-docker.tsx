"use client";

/**
 * @file embedded-geometry-svg-docker.tsx
 * @description مصير وتضمين الشكل الهندسي المتجهي أو الرسم البياني (Vector SVG) داخل بطاقة السؤال الرياضي،
 * مع دعم التفاعل الكامل في المعاينة (تدوير، عكس، تكبير/تصغير، وتعديل فوري).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 150 سطراً).
 */

import { memo, useMemo } from "react";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import {
  computeFigureBoxSizePx,
  computeGeometryFigureAspect,
  computeGeometryFigureComplexityScore,
} from "./question-figure-box-size";
import { renderQuestionFigureSvg } from "./question-figure-svg-renderer";
import {
  extractSvgViewBoxWidth,
  isWideFrequencyTableSvgMarkup,
} from "../statistics-engine/frequency-table-svg-detector";
import { canTransformGeometryFigureOrientation } from "../geometry-engine/geometry-figure-orientation-transformer";
import {
  GeometryFigureOrientationFloatingBar,
  useGeometryFigureInteractiveTransform,
} from "./geometry-figure-interactive-transform-context";

export interface EmbeddedGeometrySVGDockerProps {
  readonly questionId?: string;
  readonly geometryFigure?: CanonicalGeometryFigureIR;
  readonly graphSpec?: CartesianGraphSpec;
  readonly rawSvgMarkup?: string;
  readonly borderHex: string;
  readonly softSurfaceHex: string;
  readonly primaryHex: string;
  readonly accentHex: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly figureScale?: number;
  readonly figureScaleOverride?: number;
  readonly columnsCount?: 1 | 2;
  readonly monochromePrintSafe?: boolean;
  readonly strokeWidthMultiplier?: number;
  readonly editorialFrameless?: boolean;
}

export const EmbeddedGeometrySVGDocker = memo(function EmbeddedGeometrySVGDocker({
  questionId,
  geometryFigure,
  graphSpec,
  rawSvgMarkup,
  borderHex,
  softSurfaceHex: _softSurfaceHex,
  primaryHex,
  accentHex,
  numeralMode,
  notationLanguage,
  figureScale = 1,
  figureScaleOverride,
  columnsCount = 2,
  monochromePrintSafe = false,
  strokeWidthMultiplier = 1,
  editorialFrameless = false,
}: EmbeddedGeometrySVGDockerProps) {
  const {
    activeFigureId,
    setActiveFigureId,
    onTransformFigure,
    onScaleFigure,
    onEditFigure,
  } = useGeometryFigureInteractiveTransform();

  const svgResult = useMemo(() => {
    if (!geometryFigure && !graphSpec && !rawSvgMarkup) return null;
    try {
      const aspect = geometryFigure ? computeGeometryFigureAspect(geometryFigure) : 1.4;
      const complexityScore = geometryFigure
        ? computeGeometryFigureComplexityScore(geometryFigure)
        : undefined;
      const box = computeFigureBoxSizePx({
        aspect,
        figureScale,
        columnsCount,
        editorialTextbook: editorialFrameless,
        isCoordinateGrid: Boolean(geometryFigure?.coordinateGrid?.enabled || graphSpec),
        allowZoomBoost: Boolean(figureScaleOverride && figureScaleOverride > 1),
        complexityScore,
      });
      const svgMarkup = renderQuestionFigureSvg(
        { geometryFigure, graphSpec, rawSvgMarkup },
        {
          widthPx: box.svgWidthPx,
          heightPx: box.svgHeightPx,
          strokeColorHex: editorialFrameless ? "#0F172A" : primaryHex,
          accentColorHex: editorialFrameless ? (monochromePrintSafe ? "#0F172A" : accentHex) : accentHex,
          backgroundColorHex: editorialFrameless ? "transparent" : "#FFFFFF",
          numeralMode,
          notationLanguage,
          monochromePrintSafe,
          strokeWidthMultiplier,
          editorialTextbookStyle: editorialFrameless,
        }
      );
      if (!svgMarkup) return null;
      return { box, svgMarkup };
    } catch {
      return null;
    }
  }, [
    geometryFigure,
    graphSpec,
    rawSvgMarkup,
    figureScale,
    figureScaleOverride,
    columnsCount,
    editorialFrameless,
    primaryHex,
    accentHex,
    monochromePrintSafe,
    numeralMode,
    notationLanguage,
    strokeWidthMultiplier,
  ]);

  if (!svgResult) return null;
  const { box, svgMarkup } = svgResult;

  const isWideFreqTable = isWideFrequencyTableSvgMarkup(svgMarkup);
  const naturalWideW = isWideFreqTable ? (extractSvgViewBoxWidth(svgMarkup) ?? 540) : 0;
  const wideTableMaxWidthPx = isWideFreqTable
    ? Math.min(650, Math.max(480, Math.round(naturalWideW * Math.min(1.25, Math.max(1, figureScale)))))
    : 0;

  const targetId = questionId || geometryFigure?.figureId || (graphSpec ? "graph_fig" : rawSvgMarkup ? "raw_fig" : "");
  const transformTargetId = questionId || geometryFigure?.figureId || targetId;
  const canRotateFlip = Boolean(
    onTransformFigure && geometryFigure && canTransformGeometryFigureOrientation(geometryFigure)
  );
  const canScaleOrEdit = Boolean(targetId && (onScaleFigure || (questionId && onEditFigure)));
  const isInteractive = Boolean(canRotateFlip || canScaleOrEdit);
  const isBarOpen = Boolean(isInteractive && targetId && activeFigureId === targetId);
  const currentScalePct = Math.round((figureScaleOverride ?? 1) * 100);

  const handleToggleBar = isInteractive && targetId
    ? (e: React.MouseEvent) => {
        e.stopPropagation();
        setActiveFigureId(isBarOpen ? null : targetId);
      }
    : undefined;

  const interactiveCls = isInteractive
    ? "relative cursor-pointer transition hover:ring-2 hover:ring-indigo-400/70 print:ring-0"
    : "";

  const floatingBar = isBarOpen ? (
    <GeometryFigureOrientationFloatingBar
      figureId={transformTargetId}
      questionId={questionId}
      canRotateFlip={canRotateFlip}
      currentScalePct={currentScalePct}
      onTransform={onTransformFigure}
      onScale={onScaleFigure}
      onEdit={onEditFigure}
      onClose={() => setActiveFigureId(null)}
    />
  ) : null;

  if (editorialFrameless) {
    return (
      <div
        onClick={handleToggleBar}
        data-wide-freq-table-box={isWideFreqTable ? "true" : undefined}
        title={isInteractive ? "اضغط لتدوير أو عكس أو تكبير/تصغير أو تعديل الشكل" : undefined}
        style={
          isWideFreqTable
            ? {
                width: "100%",
                maxWidth: `${wideTableMaxWidthPx}px`,
                backgroundColor: "transparent",
              }
            : {
                width: `${box.boxWidthPx}px`,
                minWidth: `${box.boxWidthPx}px`,
                maxHeight: `${Math.round(box.boxHeightPx * 1.28)}px`,
                backgroundColor: "transparent",
              }
        }
        className={`flex items-center justify-center shrink-0 overflow-visible rounded-lg ${interactiveCls}`}
      >
        {floatingBar}
        <div className="w-full flex items-center justify-center" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
      </div>
    );
  }

  return (
    <div
      onClick={handleToggleBar}
      data-wide-freq-table-box={isWideFreqTable ? "true" : undefined}
      title={isInteractive ? "اضغط لتدوير أو عكس أو تكبير/تصغير أو تعديل الشكل" : undefined}
      style={
        isWideFreqTable
          ? {
              width: "100%",
              maxWidth: `${wideTableMaxWidthPx}px`,
              borderColor: borderHex,
              backgroundColor: "#ffffff",
              boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
            }
          : {
              width: `${box.boxWidthPx}px`,
              minWidth: `${box.boxWidthPx}px`,
              maxHeight: `${Math.round(box.boxHeightPx * 1.32)}px`,
              borderColor: borderHex,
              backgroundColor: "#ffffff",
              boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
            }
      }
      className={`border rounded-lg p-1 bg-white flex items-center justify-center shrink-0 overflow-visible ${interactiveCls}`}
    >
      {floatingBar}
      <div className="w-full flex items-center justify-center overflow-hidden rounded" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
    </div>
  );
});
