/**
 * @file advanced-functions-trig-rational-plotter.ts
 * @description راسم الدوال المثلثية (جا / جتا / ظا)، والدوال الكسرية (1 / س)، والدوال التكعيبية
 * والجذرية في المستوى الإحداثي للصفين الإعدادي والأول الثانوي، مع قطع خطوط التقارب الرأسية تلقائياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type { CanonicalGeometryFigureIR, CanonicalVertexNode } from "../../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../../ssot/numeral-and-unit-ssot";
import type { CanonicalCoordinateCurveNode } from "./coordinate-grid-and-curve-types";

export const MODULE_ID_ADVANCED_FUNCTIONS_TRIG_RATIONAL_PLOTTER =
  "advanced_functions_trig_rational_plotter" as const;

export function tryBuildAdvancedTrigOrRationalFunctionFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly notationLanguage?: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const clean = toWesternNumeralsSSOT(opts.description || "")
    .replace(/\\\(|\\\)|\$/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return undefined;

  const notation = opts.notationLanguage ?? "arabic";

  // 1. الدوال المثلثية (جا / جتا / ظا / sin / cos / tan) كدالة بيانية ص = أ جا(ب س) + جـ
  const trigEqM = clean.match(
    /(?:د\s*\(\s*س\s*\)|f\s*\(\s*x\s*\)|ص|y)\s*=\s*(-?\d*\.?\d*)?\s*(?:\\)?(sin|cos|tan|جا|جتا|ظا)\s*\(?\s*(-?\d*\.?\d*)?\s*(?:س|x|θ)\s*\)?(?:\s*([+-]\s*\d+(?:\.\d+)?))?/i
  );
  if (trigEqM && /منحنى|دالة|مدى|دورة|سعة|مثل\s*بياني|تمثيل\s*بياني|شبكة/i.test(clean)) {
    const aStr = (trigEqM[1] || "").trim();
    const amp = aStr === "" ? 1 : aStr === "-" ? -1 : Number(aStr);
    const fnToken = trigEqM[2].toLowerCase();
    const bStr = (trigEqM[3] || "").trim();
    const freq = bStr === "" ? 1 : bStr === "-" ? -1 : Number(bStr);
    const shift = trigEqM[4] ? Number(trigEqM[4].replace(/\s+/g, "")) : 0;
    const isTan = fnToken === "tan" || fnToken === "ظا";
    const isCos = fnToken === "cos" || fnToken === "جتا";

    // استخدام مقياس الدرجات 0..360 (حيث 1 وحدة شبكة = 90° => 4 وحدات = 360°)
    const xMin = 0;
    const xMax = 4;
    const yBound = isTan ? 4 : Math.max(2, Math.ceil(Math.abs(amp) + Math.abs(shift) + 0.5));
    const yMin = -yBound;
    const yMax = yBound;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 120; i += 1) {
      const gx = xMin + (i / 120) * (xMax - xMin);
      const rad = gx * (Math.PI / 2) * freq;
      let y = isTan ? amp * Math.tan(rad) + shift : isCos ? amp * Math.cos(rad) + shift : amp * Math.sin(rad) + shift;
      if (!Number.isFinite(y) || Math.abs(y) > yBound * 1.4) {
        pts.push({ x: gx, y: Number.NaN });
      } else {
        pts.push({ x: Number(gx.toFixed(3)), y: Number(y.toFixed(3)) });
      }
    }

    const curves: CanonicalCoordinateCurveNode[] = [
      { id: "trig_curve", points: pts, strokeColorHex: "#0D9488", strokeWidth: 2.1 },
    ];
    return {
      figureId: opts.figureId,
      familyId: "analytic_coordinate_family",
      branchId: "triangle_base_general",
      titleArabic: "التمثيل البياني للدالة المثلثية",
      notationLanguage: notation,
      coordinateGrid: {
        enabled: true,
        quadrantMode: "four_quadrant",
        xRange: [xMin, xMax],
        yRange: [yMin, yMax],
        step: 1,
        showGridLines: true,
        showAxesArrows: true,
        showTickNumbers: true,
        xAxisLabel: "θ (×90°)",
        curves,
      },
      vertices: [{ id: `${opts.figureId}_o`, label: "", hideVertexDot: true, position: { x: 0, y: 0 } }],
      segments: [],
      angles: [],
    };
  }

  // 2. الدالة الكسرية y = k / (x - h) + v
  const ratM = clean.match(
    /(?:د\s*\(\s*س\s*\)|f\s*\(\s*x\s*\)|ص|y)\s*=\s*(-?\d+(?:\.\d+)?)\s*\/\s*\(?\s*(?:س|x)(?:\s*([+-]\s*\d+(?:\.\d+)?))?\s*\)?(?:\s*([+-]\s*\d+(?:\.\d+)?))?/i
  );
  if (ratM) {
    const k = Number(ratM[1]);
    const h = ratM[2] ? -Number(ratM[2].replace(/\s+/g, "")) : 0;
    const v = ratM[3] ? Number(ratM[3].replace(/\s+/g, "")) : 0;
    if (Number.isFinite(k) && Math.abs(k) > 1e-9) {
      const xMin = Math.floor(h - 5);
      const xMax = Math.ceil(h + 5);
      const yMin = Math.floor(v - 5);
      const yMax = Math.ceil(v + 5);
      const leftPts: { x: number; y: number }[] = [];
      const rightPts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 100; i += 1) {
        const x = xMin + (i / 100) * (xMax - xMin);
        if (Math.abs(x - h) < 0.16) continue;
        const y = k / (x - h) + v;
        if (y >= yMin - 0.3 && y <= yMax + 0.3) {
          (x < h ? leftPts : rightPts).push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
        }
      }
      const curves: CanonicalCoordinateCurveNode[] = [
        { id: "rat_left", points: leftPts, strokeColorHex: "#2563EB", strokeWidth: 2.0 },
        { id: "rat_right", points: rightPts, strokeColorHex: "#2563EB", strokeWidth: 2.0 },
        { id: "asym_v", points: [{ x: h, y: yMin }, { x: h, y: yMax }], strokeColorHex: "#DC2626", strokeWidth: 1.1, strokeStyle: "dashed" },
        { id: "asym_h", points: [{ x: xMin, y: v }, { x: xMax, y: v }], strokeColorHex: "#DC2626", strokeWidth: 1.1, strokeStyle: "dashed" },
      ];
      const symPt: CanonicalVertexNode = {
        id: `${opts.figureId}_sym`,
        label: `(${h}, ${v})`,
        position: { x: h, y: v },
      };
      return {
        figureId: opts.figureId,
        familyId: "analytic_coordinate_family",
        branchId: "triangle_base_general",
        titleArabic: "التمثيل البياني للدالة الكسرية",
        notationLanguage: notation,
        coordinateGrid: {
          enabled: true,
          quadrantMode: "four_quadrant",
          xRange: [xMin, xMax],
          yRange: [yMin, yMax],
          step: 1,
          showGridLines: true,
          showAxesArrows: true,
          showTickNumbers: true,
          curves,
        },
        vertices: [symPt],
        segments: [],
        angles: [],
      };
    }
  }

  // 3. الدالة التكعيبية y = a x^3 + c
  const cubicM = clean.match(
    /(?:د\s*\(\s*س\s*\)|f\s*\(\s*x\s*\)|ص|y)\s*=\s*(-?\d*\.?\d*)?\s*(?:س|x)(?:\^3|³)(?:\s*([+-]\s*\d+(?:\.\d+)?))?/i
  );
  if (cubicM) {
    const aStr = (cubicM[1] || "").trim();
    const a = aStr === "" ? 1 : aStr === "-" ? -1 : Number(aStr);
    const c = cubicM[2] ? Number(cubicM[2].replace(/\s+/g, "")) : 0;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 60; i += 1) {
      const x = -2.2 + (i / 60) * 4.4;
      const y = a * x * x * x + c;
      if (Math.abs(y - c) <= 8) pts.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    }
    return {
      figureId: opts.figureId,
      familyId: "analytic_coordinate_family",
      branchId: "triangle_base_general",
      titleArabic: "التمثيل البياني للدالة التكعيبية",
      notationLanguage: notation,
      coordinateGrid: {
        enabled: true,
        quadrantMode: "four_quadrant",
        xRange: [-3, 3],
        yRange: [Math.floor(c - 6), Math.ceil(c + 6)],
        step: 1,
        showGridLines: true,
        showAxesArrows: true,
        showTickNumbers: true,
        curves: [{ id: "cubic", points: pts, strokeColorHex: "#7C3AED", strokeWidth: 2.1 }],
      },
      vertices: [{ id: `${opts.figureId}_infl`, label: `(0, ${c})`, position: { x: 0, y: c } }],
      segments: [],
      angles: [],
    };
  }

  return undefined;
}
