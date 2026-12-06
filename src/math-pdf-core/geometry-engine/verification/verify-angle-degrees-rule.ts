/**
 * @file verify-angle-degrees-rule.ts
 * @description قاعدة: كل زاوية عددية تُرسم من نفس فئتها (حادة/قائمة/منفرجة) وضمن مدى مقبول حول قيمتها؛ والقائمة بدقة.
 */
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { VerificationIssue } from "./verification-report-types-ssot";
import { buildVertexPositionMap, measureAngleDegrees } from "./figure-vector-measure-helpers";

export const MODULE_ID_VERIFY_ANGLE_DEGREES_RULE = "verify_angle_degrees_rule" as const;
const RIGHT_TOLERANCE_DEG = 1.5;
/** هامش الفئة حول 90°: الحادة تبقى حادة والمنفرجة تبقى منفرجة بفارق لا يقل عن هذا. */
const CLASS_MARGIN_DEG = 3;
const REFLEX_LIMIT_DEG = 180;

/** المدى المقبول لقياس الزاوية المرسومة: نفس الفئة (حادة/قائمة/منفرجة) وانحراف محدود نسبياً. */
export function acceptableAngleRangeDegrees(expected: number): { readonly min: number; readonly max: number } {
  if (Math.abs(expected - 90) < 0.5) return { min: 90 - RIGHT_TOLERANCE_DEG, max: 90 + RIGHT_TOLERANCE_DEG };
  const tol = Math.max(6, expected * 0.12);
  const margin = Math.min(CLASS_MARGIN_DEG, Math.abs(expected - 90) / 2);
  return expected < 90
    ? { min: Math.max(expected - tol, 3), max: Math.min(expected + tol, 90 - margin) }
    : { min: Math.max(expected - tol, 90 + margin), max: Math.min(expected + tol, 178) };
}

export function verifyAngleDegreesRule(fig: CanonicalGeometryFigureIR): VerificationIssue[] {
  const pos = buildVertexPositionMap(fig);
  const issues: VerificationIssue[] = [];
  for (const ang of fig.angles) {
    const expected = ang.isRightAngle ? 90 : ang.degrees;
    const angName =
      ang.arm1VertexId.startsWith("__") || ang.arm2VertexId.startsWith("__")
        ? `∠${ang.vertexId}`
        : `∠${ang.arm1VertexId}${ang.vertexId}${ang.arm2VertexId}`;
    const v = pos.get(ang.vertexId); const p = pos.get(ang.arm1VertexId); const q = pos.get(ang.arm2VertexId);
    if (!v || !p || !q) {
      issues.push({ rule: "angle-refs", severity: "error", message: `الزاوية ${angName} تشير إلى رأس غير موجود.` });
      continue;
    }
    if (typeof expected !== "number") continue;
    if (ang.isReflex || expected > REFLEX_LIMIT_DEG) {
      const drawnReflex = 360 - measureAngleDegrees(v, p, q);
      const tol = Math.max(42, expected * 0.16);
      const minR = Math.max(182, expected - tol);
      const maxR = Math.min(355, expected + tol);
      if (drawnReflex < minR || drawnReflex > maxR) {
        issues.push({ rule: "angle-degrees", severity: "error", message: `الزاوية المنعكسة ${angName} معطاة ${expected}° لكنها مرسومة ${drawnReflex.toFixed(1)}° (المقبول ${minR.toFixed(0)}–${maxR.toFixed(0)}°).` });
      }
      continue;
    }
    const drawn = measureAngleDegrees(v, p, q);
    const range = acceptableAngleRangeDegrees(expected);
    if (drawn < range.min || drawn > range.max) {
      issues.push({ rule: "angle-degrees", severity: "error", message: `الزاوية ${angName} معطاة ${expected}° لكنها مرسومة ${drawn.toFixed(1)}° (المقبول ${range.min.toFixed(0)}–${range.max.toFixed(0)}°).` });
    }
  }
  return issues;
}


