/**
 * @file graph-inclination-and-projections-svg.ts
 * @description مصير متجهي ذري لزاوية ميل الخط المستقيم على محور السينات الموجب (`inclinationAngle` — 3ع)
 * وللمساقط العمودية لنقطة أو قطعة على المحاور الإحداثية (`projections` — 1ع).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { CartesianGraphSpec } from "@math-pdf-core/ssot/cartesian-graph-spec-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { buildRoundedLabelPillSvg } from "../analytic-function-family/coordinate-grid-shared-renderer";

export const MODULE_ID_GRAPH_INCLINATION_AND_PROJECTIONS_SVG =
  "graph_inclination_and_projections_svg" as const;

export function buildGraphInclinationAndProjectionsSvg(params: {
  readonly spec: CartesianGraphSpec;
  readonly sx: (x: number) => number;
  readonly sy: (y: number) => number;
  readonly accentColor: string;
  readonly notation: MathNotationLanguage;
}): string {
  const { spec, sx, sy, accentColor, notation } = params;
  const parts: string[] = [];

  if (spec.inclinationAngle) {
    const linearFn = spec.functions.find((f) => f.kind === "linear" && f.a !== 0);
    const xInt = spec.inclinationAngle.xIntercept ?? (linearFn && linearFn.a !== 0 ? -linearFn.b / linearFn.a : 0);
    const deg =
      spec.inclinationAngle.degrees ??
      (linearFn ? (Math.atan(linearFn.a) * 180) / Math.PI : 45);
    const normDeg = deg < 0 ? deg + 180 : deg;
    const vx = sx(xInt);
    const vy = sy(0);
    const r = 17;
    const rad = (normDeg * Math.PI) / 180;
    const startX = vx + r;
    const startY = vy;
    const endX = vx + r * Math.cos(rad);
    const endY = vy - r * Math.sin(rad);
    parts.push(
      `<path d="M ${startX.toFixed(1)} ${startY.toFixed(1)} A ${r} ${r} 0 0 0 ${endX.toFixed(1)} ${endY.toFixed(1)}" fill="none" stroke="#DC2626" stroke-width="1.5" />`
    );
    const midRad = rad / 2;
    const lbl = spec.inclinationAngle.label || (spec.inclinationAngle.degrees !== undefined ? `${toWesternNumeralsSSOT(String(spec.inclinationAngle.degrees))}°` : "θ");
    const lx = vx + (r + 12) * Math.cos(midRad);
    const rawLy = vy - (r + 12) * Math.sin(midRad) + 2;
    const ly = normDeg < 85 ? Math.min(vy - 9, rawLy) : rawLy;
    parts.push(
      buildRoundedLabelPillSvg({ x: lx, y: ly, text: lbl, fontSize: 7.4, fill: "#DC2626", bgOpacity: 0.96, isLtr: true })
    );
  }

  for (const proj of spec.projections ?? []) {
    const [pxVal, pyVal] = proj.point;
    const px = sx(pxVal);
    const py = sy(pyVal);
    const ox = sx(0);
    const oy = sy(0);
    if (proj.axis === "x" || proj.axis === "both") {
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${px.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="${accentColor}" stroke-width="1.2" stroke-dasharray="3,2.5" />`,
        `<circle cx="${px.toFixed(1)}" cy="${oy.toFixed(1)}" r="2.5" fill="#DC2626" stroke="#FFFFFF" stroke-width="0.9" />`
      );
      if (proj.footLabel || proj.label) {
        const fLbl = proj.footLabel ?? `${proj.label ?? "A"}'`;
        parts.push(
          buildRoundedLabelPillSvg({
            x: px,
            y: pyVal >= 0 ? oy + 12 : oy - 7,
            text: fLbl,
            fontSize: 7.2,
            fill: "#DC2626",
            bgOpacity: 0.9,
            isLtr: notation !== "arabic",
          })
        );
      }
    }
    if (proj.axis === "y" || proj.axis === "both") {
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${accentColor}" stroke-width="1.2" stroke-dasharray="3,2.5" />`,
        `<circle cx="${ox.toFixed(1)}" cy="${py.toFixed(1)}" r="2.5" fill="#0D9488" stroke="#FFFFFF" stroke-width="0.9" />`
      );
    }
  }

  return parts.join("");
}
