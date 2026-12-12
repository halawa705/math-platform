/**
 * @file graph-svg-projector.ts
 * @description مصيّر الرسوم البيانية للدوال (Cartesian Graph SVG Projector v3):
 * يستخدم المحرك البصري الموحد `coordinate-grid-shared-renderer.ts` لمنع تداخل الأرقام وتضاعف النصوص،
 * ويدعم رسم المنحنيات الخطية، التربيعية، المقياس، متعددة التعريف، الكسرية، المثلثية، وتظليل المتباينات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (< 260 سطر).
 */

import type {
  CartesianGraphSpec,
  GraphFunctionSpec,
  HalfPlaneShading,
} from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import type {
  MathNotationLanguage,
  NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { buildCoordinateAxesAndTicksSvg } from "../analytic-function-family/coordinate-grid-shared-renderer";
import type { ScreenBox } from "../svg-label-collision-layout-solver";
import { buildGraphInclinationAndProjectionsSvg } from "./graph-inclination-and-projections-svg";
import {
  collectMergedGraphPoints,
  formatPointPillLabel,
  placeLabelWithCollisionAvoidance,
  renderExplicitFunctionLineLabelsSvg,
  resolveCandidateOffsetsForPoint,
} from "./graph-label-placement-helper";

export const MODULE_ID_GRAPH_SVG_PROJECTOR = "graph_svg_projector" as const;

export interface GraphSVGProjectorOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly strokeColorHex?: string;
  readonly accentColorHex?: string;
  readonly backgroundColorHex?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
}

function evalGraphFn(fn: { a: number; b: number; c: number; kind: string }, x: number): number {
  if (fn.kind === "linear") return fn.a * x + fn.b;
  if (fn.kind === "quadratic") return fn.a * x * x + fn.b * x + fn.c;
  if (fn.kind === "absolute") return fn.a * Math.abs(x - fn.b) + fn.c;
  if (fn.kind === "horizontal_line") return fn.a;
  return fn.a;
}

function buildShadingSvg(
  fn: GraphFunctionSpec,
  shade: HalfPlaneShading,
  sx: (x: number) => number,
  sy: (y: number) => number,
  pad: number,
  w: number,
  h: number,
  xMin: number,
  xMax: number
): string {
  const fillColor = "rgba(59, 130, 246, 0.15)";
  if (fn.kind === "vertical_line") {
    const px = sx(fn.a);
    const x1 = shade === "right" ? px : pad;
    const x2 = shade === "right" ? w - pad : px;
    return `<rect x="${x1.toFixed(1)}" y="${pad}" width="${Math.max(0, x2 - x1).toFixed(1)}" height="${(h - 2 * pad).toFixed(1)}" fill="${fillColor}" />`;
  }
  if (fn.kind === "horizontal_line") {
    const py = sy(fn.a);
    const y1 = shade === "above" ? pad : py;
    const y2 = shade === "above" ? py : h - pad;
    return `<rect x="${pad}" y="${y1.toFixed(1)}" width="${(w - 2 * pad).toFixed(1)}" height="${Math.max(0, y2 - y1).toFixed(1)}" fill="${fillColor}" />`;
  }
  const yLeft = evalGraphFn(fn, xMin);
  const yRight = evalGraphFn(fn, xMax);
  const p1 = `${sx(xMin).toFixed(1)},${sy(yLeft).toFixed(1)}`;
  const p2 = `${sx(xMax).toFixed(1)},${sy(yRight).toFixed(1)}`;
  if (shade === "above") {
    return `<polygon points="${p1} ${p2} ${(w - pad).toFixed(1)},${pad} ${pad},${pad}" fill="${fillColor}" />`;
  }
  return `<polygon points="${p1} ${p2} ${(w - pad).toFixed(1)},${(h - pad).toFixed(1)} ${pad},${(h - pad).toFixed(1)}" fill="${fillColor}" />`;
}

export function projectCartesianGraphToSVGMarkup(
  spec: CartesianGraphSpec,
  options: GraphSVGProjectorOptions = {}
): string {
  const width = options.widthPx ?? 220;
  const height = options.heightPx ?? 168;
  const strokeColor = options.strokeColorHex ?? "#1E293B";
  const accentColor = options.accentColorHex ?? "#2563EB";
  const backgroundColor = options.backgroundColorHex ?? "#FFFFFF";
  const numeralMode = options.numeralMode ?? "western";
  const notation = options.notationLanguage ?? "arabic";

  const { xMin, xMax, yMin, yMax } = spec;
  const pad = Math.max(Math.abs(yMin), Math.abs(yMax)) >= 10 ? 22 : 17;
  const bgRectSvg =
    backgroundColor && backgroundColor !== "transparent"
      ? `<rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="${backgroundColor}" />`
      : "";

  const spanX = Math.max(1, xMax - xMin);
  const spanY = Math.max(1, yMax - yMin);
  const sx = (x: number) => Number((pad + ((x - xMin) / spanX) * (width - pad * 2)).toFixed(1));
  const sy = (y: number) => Number((height - pad - ((y - yMin) / spanY) * (height - pad * 2)).toFixed(1));
  const isFirstQuadrant = xMin >= 0 && yMin >= 0;

  const axesRes = buildCoordinateAxesAndTicksSvg({
    xMin,
    xMax,
    yMin,
    yMax,
    stepX: spec.xStep,
    stepY: spec.yStep,
    isFirstQuadrant,
    toScreen: (x, y) => ({ sx: sx(x), sy: sy(y) }),
    showGridLines: true,
    showAxesArrows: true,
    showTickNumbers: !spec.hideGridTicks,
    xAxisLabel: spec.xAxisLabel,
    yAxisLabel: spec.yAxisLabel,
    numeralMode,
    notation,
  });

  // 1. تظليل المتباينات
  const shadingSvg = spec.functions
    .filter((fn) => fn.shadeHalfPlane)
    .map((fn) => buildShadingSvg(fn, fn.shadeHalfPlane!, sx, sy, pad, width, height, xMin, xMax))
    .join("");

  // 2. محاور التماثل
  const axesSymSvg = spec.functions
    .filter((fn) => fn.axisOfSymmetry !== undefined)
    .map((fn) => {
      const px = sx(fn.axisOfSymmetry!);
      return `<line x1="${px}" y1="${pad}" x2="${px}" y2="${height - pad}" stroke="#94A3B8" stroke-width="1.0" stroke-dasharray="3,3" />`;
    })
    .join("");

  // 3. المنحنيات
  const curvesSvg = spec.functions
    .map((fn, idx) => {
      const color = idx === 0 ? accentColor : strokeColor;
      const dash = fn.dashed ? `stroke-dasharray="4,3"` : "";

      if (fn.kind === "piecewise" && fn.branches) {
        return fn.branches
          .map((br) => {
            const bMin = br.domain.min ?? xMin;
            const bMax = br.domain.max ?? xMax;
            const pts: string[] = [];
            const samples = 40;
            for (let i = 0; i <= samples; i++) {
              const x = bMin + (i / samples) * (bMax - bMin);
              const y = evalGraphFn(br, x);
              if (y >= yMin - 0.5 && y <= yMax + 0.5) {
                pts.push(`${sx(x)},${sy(y)}`);
              }
            }
            return pts.length >= 2
              ? `<polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" />`
              : "";
          })
          .join("");
      }

      if (fn.kind === "vertical_line") {
        const px = sx(fn.a);
        return `<line x1="${px}" y1="${pad}" x2="${px}" y2="${height - pad}" stroke="${color}" stroke-width="1.9" ${dash} />`;
      }

      const samples = 84;
      const sampleMin = fn.domain?.min !== undefined ? Math.max(xMin, fn.domain.min) : xMin;
      const sampleMax = fn.domain?.max !== undefined ? Math.min(xMax, fn.domain.max) : xMax;
      const sampleSpan = Math.max(0.01, sampleMax - sampleMin);
      const pts: string[] = [];
      for (let i = 0; i <= samples; i++) {
        const x = sampleMin + (i / samples) * sampleSpan;
        const y = evalGraphFn(fn, x);
        if (y >= yMin - 0.5 && y <= yMax + 0.5) {
          pts.push(`${sx(x)},${sy(y)}`);
        }
      }
      return pts.length >= 2
        ? `<polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" ${dash} />`
        : "";
    })
    .join("");

  const polygonsSvg = (spec.polygons ?? [])
    .map((poly) => {
      if (poly.vertices.length < 3) return "";
      const ptsAttr = poly.vertices.map((v) => `${sx(v.x)},${sy(v.y)}`).join(" ");
      const fill = poly.fillColor || accentColor;
      const fillOpacity = poly.fillOpacity ?? 0.14;
      const stroke = poly.strokeColor || strokeColor;
      return `<polygon points="${ptsAttr}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="1.35" stroke-linejoin="round" />`;
    })
    .join("");

  // 4. النقاط وتسميات المضلعات والمستقيمات مع منع تداخل البطاقات وتكرار الإحداثيات
  const allPoints = collectMergedGraphPoints(spec);
  const placedLabelBoxes: ScreenBox[] = [...axesRes.axisOccupiedBoxes];

  const pointsSvg = allPoints
    .map((pt) => {
      const px = sx(pt.x);
      const py = sy(pt.y);
      const lbl = formatPointPillLabel(pt, notation, numeralMode);

      const fill = pt.style === "hollow" ? "#FFFFFF" : accentColor;
      const strokeW = pt.style === "hollow" ? "1.4" : "0.95";
      const stroke = pt.style === "hollow" ? accentColor : "#FFFFFF";

      const labelSvg = lbl
        ? placeLabelWithCollisionAvoidance({
            anchorX: px,
            anchorY: py,
            text: lbl,
            offsets: resolveCandidateOffsetsForPoint(pt, spec),
            placedBoxes: placedLabelBoxes,
            width,
            height,
            fill: strokeColor,
          })
        : "";

      return `<circle cx="${px}" cy="${py}" r="2.7" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" />${labelSvg}`;
    })
    .join("");

  const fnLabelsSvg = renderExplicitFunctionLineLabelsSvg({
    spec,
    sx,
    sy,
    pad,
    width,
    height,
    strokeColor,
    accentColor,
    numeralMode,
    placedBoxes: placedLabelBoxes,
  });

  const extrasSvg = buildGraphInclinationAndProjectionsSvg({
    spec,
    sx,
    sy,
    accentColor,
    notation,
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${width} ${height}" style="direction:ltr" class="w-full h-auto select-none">${bgRectSvg}${shadingSvg}${axesRes.svgMarkup}${axesSymSvg}${polygonsSvg}${curvesSvg}${extrasSvg}${fnLabelsSvg}${pointsSvg}</svg>`;
}
