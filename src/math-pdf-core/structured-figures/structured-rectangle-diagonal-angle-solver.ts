/**
 * @file structured-rectangle-diagonal-angle-solver.ts
 * @description حلال حتمي لنسبة أبعاد المستطيل (`w`, `h`) عند وجود زاوية معطاة لتقاطع القطرين
 * (مثل `m(∠AMB) = 70°` أو `m(∠BMC) = 60°`) بحيث يظهر القياس بدقة حقيقية على الرسم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 85 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  cleanPromptPreservingRayTags,
  extractGeometryGivensClause,
} from "./geometry-prompt-givens-and-rays-helper";

export const MODULE_ID_STRUCTURED_RECTANGLE_DIAGONAL_ANGLE_SOLVER =
  "structured_rectangle_diagonal_angle_solver" as const;

function parseNumericDeg(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/[°درجة\s]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(s)) return undefined;
  const deg = Number(s);
  return deg >= 15 && deg <= 165 && Math.abs(deg - 90) > 1 ? deg : undefined;
}

function pairKey(a: string, b: string): string {
  const ua = a.toUpperCase();
  const ub = b.toUpperCase();
  return ua < ub ? `${ua}${ub}` : `${ub}${ua}`;
}

export function resolveRectangleDimensionsFromDiagonalAngle(params: {
  readonly vertices: readonly [string, string, string, string];
  readonly intersection?: string;
  readonly angles?: Readonly<Record<string, number | string>>;
  readonly contextPromptArabic?: string;
  readonly fixedWidth?: number;
  readonly fixedHeight?: number;
}): { readonly w: number; readonly h: number } | null {
  const { vertices: [vA, vB, vC, vD], intersection, angles, contextPromptArabic, fixedWidth, fixedHeight } = params;
  // لا نعدّل الأبعاد إذا كان كلا البُعدين مثبتين رقمياً من المسألة
  if (fixedWidth !== undefined && fixedHeight !== undefined) return null;

  const mId = (intersection?.trim() || "M").toUpperCase();
  const horizPairs = new Set([pairKey(vA, vB), pairKey(vC, vD)]);
  const vertPairs = new Set([pairKey(vB, vC), pairKey(vD, vA)]);

  const foundAngles: Array<{ readonly edgePair: string; readonly deg: number }> = [];
  const collect = (key: string, deg: number | undefined) => {
    if (deg === undefined) return;
    const k = key.trim().toUpperCase();
    if (k.length === 3 && k[1] === mId) {
      foundAngles.push({ edgePair: pairKey(k[0], k[2]), deg });
    }
  };

  for (const [k, v] of Object.entries(angles ?? {})) {
    collect(k, parseNumericDeg(v));
  }

  if (foundAngles.length === 0 && contextPromptArabic) {
    const givens = cleanPromptPreservingRayTags(extractGeometryGivensClause(contextPromptArabic));
    for (const m of givens.matchAll(/\bm\s*\(\s*∠\s*([A-Z]{3})\s*\)\s*=\s*(\d+(?:\.\d+)?)\s*°?/g)) {
      collect(m[1], parseNumericDeg(m[2]));
    }
  }

  for (const { edgePair, deg } of foundAngles) {
    const ratio = Math.tan(((deg / 2) * Math.PI) / 180);
    if (!Number.isFinite(ratio) || ratio <= 0.1) continue;

    if (horizPairs.has(edgePair)) {
      // tan(θ/2) = w / h
      if (fixedWidth !== undefined) return { w: fixedWidth, h: Number((fixedWidth / ratio).toFixed(3)) };
      if (fixedHeight !== undefined) return { w: Number((fixedHeight * ratio).toFixed(3)), h: fixedHeight };
      return ratio >= 1
        ? { w: 6, h: Number((6 / ratio).toFixed(3)) }
        : { w: Number((6 * ratio).toFixed(3)), h: 6 };
    }
    if (vertPairs.has(edgePair)) {
      // tan(θ/2) = h / w
      if (fixedWidth !== undefined) return { w: fixedWidth, h: Number((fixedWidth * ratio).toFixed(3)) };
      if (fixedHeight !== undefined) return { w: Number((fixedHeight / ratio).toFixed(3)), h: fixedHeight };
      return ratio >= 1
        ? { w: Number((6 / ratio).toFixed(3)), h: 6 }
        : { w: 6, h: Number((6 * ratio).toFixed(3)) };
    }
  }
  return null;
}
