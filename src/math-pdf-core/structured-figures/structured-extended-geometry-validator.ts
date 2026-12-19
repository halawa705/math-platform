/**
 * @file structured-extended-geometry-validator.ts
 * @description المدقق الرياضي الذري للقوالب الهندسية المحدثة والجديدة (`circle`, `two_circles`, `paired_polygons`, `dilation_figure`, `parallel_zigzag`, `pythagoras_squares`, `venn_diagram`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";

export const MODULE_ID_STRUCTURED_EXTENDED_GEOMETRY_VALIDATOR =
  "structured_extended_geometry_validator" as const;

function parsePositiveScalar(val: number | string | undefined): number | null {
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val !== "string") return null;
  const clean = toWesternNumeralsSSOT(val).replace(/سم|م|درجة|°/g, "").trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

export function validateExtendedGeometrySpec(spec: StructuredFigureSpec): string[] | null {
  if (spec.template === "circle") {
    const errors: string[] = [];
    const r = parsePositiveScalar(spec.radius);
    if (r !== null && r <= 0) {
      errors.push("نصف قطر الدائرة يجب أن يكون قيمة موجبة.");
    }
    return errors;
  }

  if (spec.template === "two_circles") {
    const errors: string[] = [];
    if (spec.radius1 !== undefined && (!Number.isFinite(spec.radius1) || spec.radius1 <= 0)) {
      errors.push("نصف قطر الدائرة الأولى يجب أن يكون موجباً.");
    }
    if (spec.radius2 !== undefined && (!Number.isFinite(spec.radius2) || spec.radius2 <= 0)) {
      errors.push("نصف قطر الدائرة الثانية يجب أن يكون موجباً.");
    }
    return errors;
  }

  if (spec.template === "dilation_figure") {
    const errors: string[] = [];
    if (spec.scaleFactor !== undefined && (!Number.isFinite(spec.scaleFactor) || spec.scaleFactor <= 0)) {
      errors.push("معامل التمدد K يجب أن يكون موجباً أكبر من الصفر.");
    }
    return errors;
  }

  if (spec.template === "paired_polygons") {
    const errors: string[] = [];
    if (spec.scaleRatio !== undefined && (!Number.isFinite(spec.scaleRatio) || spec.scaleRatio <= 0)) {
      errors.push("نسبة التكبير أو التصغير بين المضلعين يجب أن تكون موجبة.");
    }
    return errors;
  }

  if (spec.template === "circular_sector") {
    const errors: string[] = [];
    if (spec.radius !== undefined && (!Number.isFinite(spec.radius) || spec.radius <= 0)) {
      errors.push("نصف قطر القطاع أو الحلقة يجب أن يكون موجباً.");
    }
    if (spec.innerRadius !== undefined && (!Number.isFinite(spec.innerRadius) || spec.innerRadius <= 0)) {
      errors.push("نصف القطر الداخلي للحلقة يجب أن يكون موجباً.");
    }
    if (spec.angleDeg !== undefined && (!Number.isFinite(spec.angleDeg) || spec.angleDeg <= 0 || spec.angleDeg >= 360)) {
      errors.push("الزاوية المركزية للقطاع أو القطعة يجب أن تكون بين 0° و360°.");
    }
    return errors;
  }

  if (spec.template === "composite_rectilinear") {
    const errors: string[] = [];
    if (spec.outerWidth !== undefined && (!Number.isFinite(spec.outerWidth) || spec.outerWidth <= 0)) {
      errors.push("العرض الخارجي للشكل المركب يجب أن يكون موجباً.");
    }
    if (spec.outerHeight !== undefined && (!Number.isFinite(spec.outerHeight) || spec.outerHeight <= 0)) {
      errors.push("الارتفاع الخارجي للشكل المركب يجب أن يكون موجباً.");
    }
    return errors;
  }

  if (spec.template === "vector_diagram") {
    return Array.isArray(spec.vectors) && spec.vectors.length > 0
      ? []
      : ["مخطط المتجهات يجب أن يحتوي على متجه واحد على الأقل."];
  }

  if (spec.template === "linear_programming_region") {
    return Array.isArray(spec.inequalities) && spec.inequalities.length > 0
      ? []
      : ["مخطط البرمجة الخطية يجب أن يحتوي على متباينة واحدة على الأقل."];
  }

  if (
    spec.template === "parallel_zigzag" ||
    spec.template === "pythagoras_squares" ||
    spec.template === "venn_diagram"
  ) {
    return [];
  }

  return null;
}
