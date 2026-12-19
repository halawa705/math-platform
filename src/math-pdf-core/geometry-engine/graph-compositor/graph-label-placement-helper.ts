/**
 * @file graph-label-placement-helper.ts
 * @description مساعد ذري لدمج نقاط المستوى الإحداثي وتسميات رؤوس المضلعات والمعادلات الصريحة للمستقيمات،
 * ومنع تكرار الإحداثيات أو تلامس بطاقة رأس المنحنى مع جسم القطع المكافئ.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import type { CartesianGraphSpec, GraphPointSpec } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import {
  formatNumeralsByModeSSOT,
  localizeGeometricVertexLabelSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { buildRoundedLabelPillSvg } from "../analytic-function-family/coordinate-grid-shared-renderer";
import { boxOverlapArea, createCenteredBox, type ScreenBox } from "../svg-label-collision-layout-solver";

export const MODULE_ID_GRAPH_LABEL_PLACEMENT_HELPER =
  "graph_label_placement_helper" as const;

const COORDS_IN_LABEL_RE = /\(\s*[+-]?[0-9٠-٩.]+\s*[,،]\s*[+-]?[0-9٠-٩.]+\s*\)/;

function sameCoord(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  return Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4;
}

export function collectMergedGraphPoints(spec: CartesianGraphSpec): GraphPointSpec[] {
  const merged: GraphPointSpec[] = spec.points.map((p) => ({ ...p }));

  for (const fn of spec.functions) {
    if (!fn.vertexPoint) continue;
    const existingIdx = merged.findIndex((p) => sameCoord(p, fn.vertexPoint!));
    if (existingIdx >= 0) {
      if (!merged[existingIdx].label && fn.vertexPoint.label) {
        merged[existingIdx] = { ...merged[existingIdx], label: fn.vertexPoint.label };
      }
    } else {
      merged.push({ ...fn.vertexPoint });
    }
  }

  for (const poly of spec.polygons ?? []) {
    for (const v of poly.vertices) {
      if (!v.label || !v.label.trim()) continue;
      const existingIdx = merged.findIndex((p) => sameCoord(p, v));
      if (existingIdx >= 0) {
        if (!merged[existingIdx].label) {
          merged[existingIdx] = { ...merged[existingIdx], label: v.label, hideCoordinates: true };
        }
      } else {
        merged.push({ x: v.x, y: v.y, label: v.label, style: "solid", hideCoordinates: true });
      }
    }
  }

  return merged;
}

export function formatPointPillLabel(
  pt: GraphPointSpec,
  notation: MathNotationLanguage,
  numeralMode: NumeralDisplayMode
): string {
  const locPtLabel = pt.label ? localizeGeometricVertexLabelSSOT(pt.label, notation) : "";
  if (pt.hideCoordinates || (locPtLabel && COORDS_IN_LABEL_RE.test(locPtLabel))) {
    return locPtLabel;
  }
  const coords = `(${formatNumeralsByModeSSOT(pt.x, numeralMode)}, ${formatNumeralsByModeSSOT(pt.y, numeralMode)})`;
  return locPtLabel ? `${locPtLabel}${coords}` : coords;
}

export function resolveCandidateOffsetsForPoint(
  pt: GraphPointSpec,
  spec: CartesianGraphSpec
): ReadonlyArray<{ readonly dx: number; readonly dy: number }> {
  const quadAtVertex = spec.functions.find(
    (fn) => fn.kind === "quadratic" && fn.vertexPoint && sameCoord(fn.vertexPoint, pt)
  );
  if (quadAtVertex) {
    if (quadAtVertex.a > 0) {
      return [
        { dx: 0, dy: 16 },
        { dx: 18, dy: 14 },
        { dx: -18, dy: 14 },
        { dx: 0, dy: -13 },
      ];
    }
    return [
      { dx: 0, dy: -13 },
      { dx: 18, dy: -12 },
      { dx: -18, dy: -12 },
      { dx: 0, dy: 16 },
    ];
  }
  return [
    { dx: 0, dy: -10 },
    { dx: 14, dy: -8 },
    { dx: -14, dy: -8 },
    { dx: 0, dy: 15 },
    { dx: 15, dy: 13 },
    { dx: -15, dy: 13 },
  ];
}

export function placeLabelWithCollisionAvoidance(params: {
  readonly anchorX: number;
  readonly anchorY: number;
  readonly text: string;
  readonly offsets: ReadonlyArray<{ readonly dx: number; readonly dy: number }>;
  readonly placedBoxes: ScreenBox[];
  readonly width: number;
  readonly height: number;
  readonly fill: string;
}): string {
  const { anchorX, anchorY, text, offsets, placedBoxes, width, height, fill } = params;
  const estW = Math.max(14, text.length * 4.5 + 6);
  let best = {
    lx: anchorX,
    ly: anchorY + offsets[0].dy,
    cost: Infinity,
    box: createCenteredBox(anchorX, anchorY + offsets[0].dy - 2.5, estW, 11),
  };
  for (const off of offsets) {
    const cx = anchorX + off.dx;
    const cy = anchorY + off.dy;
    const box = createCenteredBox(cx, cy - 2.5, estW, 11);
    let cost = 0;
    for (const ob of placedBoxes) {
      const ov = boxOverlapArea(box, ob, 1);
      if (ov > 0) cost += 500 + ov * 10;
    }
    if (box.minX < 2 || box.maxX > width - 2 || box.minY < 2 || box.maxY > height - 2) cost += 120;
    if (cost < best.cost) {
      best = { lx: cx, ly: cy, cost, box };
      if (cost === 0) break;
    }
  }
  placedBoxes.push(best.box);
  return buildRoundedLabelPillSvg({
    x: best.lx,
    y: best.ly,
    text,
    fontSize: 7.2,
    fill,
    fontWeight: 800,
    bgOpacity: 0.9,
    isLtr: true,
  });
}

export function renderExplicitFunctionLineLabelsSvg(params: {
  readonly spec: CartesianGraphSpec;
  readonly sx: (x: number) => number;
  readonly sy: (y: number) => number;
  readonly pad: number;
  readonly width: number;
  readonly height: number;
  readonly strokeColor: string;
  readonly accentColor: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly placedBoxes: ScreenBox[];
}): string {
  const { spec, sx, sy, pad, width, height, strokeColor, accentColor, numeralMode, placedBoxes } = params;
  const out: string[] = [];
  spec.functions.forEach((fn, idx) => {
    const rawLbl = fn.label?.trim();
    if (!rawLbl || fn.kind === "quadratic") return;
    if (fn.kind === "linear" && rawLbl.length > 18) return;
    const displayText = formatNumeralsByModeSSOT(rawLbl, numeralMode);
    const fill = idx === 0 ? accentColor : strokeColor;

    if (fn.kind === "horizontal_line") {
      const anchorX = sx(spec.xMax) - 24;
      const anchorY = sy(fn.a);
      out.push(placeLabelWithCollisionAvoidance({
        anchorX,
        anchorY,
        text: displayText,
        offsets: [
          { dx: 0, dy: -9 },
          { dx: 0, dy: 12 },
          { dx: -(width * 0.35), dy: -9 },
          { dx: -(width * 0.35), dy: 12 },
        ],
        placedBoxes,
        width,
        height,
        fill,
      }));
    } else if (fn.kind === "vertical_line") {
      const anchorX = sx(fn.a);
      const anchorY = pad + 14;
      out.push(placeLabelWithCollisionAvoidance({
        anchorX,
        anchorY,
        text: displayText,
        offsets: [
          { dx: 18, dy: 0 },
          { dx: -18, dy: 0 },
          { dx: 18, dy: height * 0.35 },
        ],
        placedBoxes,
        width,
        height,
        fill,
      }));
    } else if (fn.kind === "linear") {
      const sMin = fn.domain?.min !== undefined ? Math.max(spec.xMin, fn.domain.min) : spec.xMin;
      const sMax = fn.domain?.max !== undefined ? Math.min(spec.xMax, fn.domain.max) : spec.xMax;
      const visPts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i <= 40; i++) {
        const vx = sMin + (i / 40) * Math.max(0.01, sMax - sMin);
        const vy = fn.a * vx + fn.b;
        if (vy >= spec.yMin + 0.35 && vy <= spec.yMax - 0.35) {
          visPts.push({ x: vx, y: vy });
        }
      }
      if (visPts.length >= 2) {
        const chosen = visPts[Math.min(visPts.length - 1, Math.floor(visPts.length * 0.72))];
        const alt = visPts[Math.floor(visPts.length * 0.28)];
        const ax = sx(chosen.x);
        const ay = sy(chosen.y);
        out.push(placeLabelWithCollisionAvoidance({
          anchorX: ax,
          anchorY: ay,
          text: displayText,
          offsets: [
            { dx: 9, dy: -8 },
            { dx: -9, dy: -8 },
            { dx: 9, dy: 12 },
            { dx: -9, dy: 12 },
            { dx: sx(alt.x) - ax, dy: sy(alt.y) - ay - 8 },
          ],
          placedBoxes,
          width,
          height,
          fill,
        }));
      }
    }
  });
  return out.join("");
}
