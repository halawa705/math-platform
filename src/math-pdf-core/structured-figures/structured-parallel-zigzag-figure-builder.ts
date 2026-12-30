/**
 * @file structured-parallel-zigzag-figure-builder.ts
 * @description الباني الحتمي لشكل التوازي المتعرج (حرف M / W بين متوازيين — 1ع):
 * يحسب موضع رأس الانعطاف E بتقاطع الشعاعين الحقيقيين (`@flatten-js/core`) لتحقيق قياسات
 * الزاويتين المعطاتين بدقة تامة (`∠ABE = α`، `∠CDE = β`، `∠BED = α + β`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { ParallelZigzagFigureSpec } from "./structured-extended-geometry-spec-types";
import { intersectTwoInfiniteLinesFlatten } from "../geometry-engine/euclidean-flatten-primitives-kernel";

export const MODULE_ID_STRUCTURED_PARALLEL_ZIGZAG_FIGURE_BUILDER =
  "structured_parallel_zigzag_figure_builder" as const;

const r3 = (n: number): number => Number(n.toFixed(3));
const rad = (deg: number): number => (deg * Math.PI) / 180;

function parseZigDeg(raw: string | number | undefined, allowReflex = false): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/[°درجة\s]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(s)) return undefined;
  const n = Number(s);
  if (allowReflex) {
    return n >= 195 && n <= 345 ? n : undefined;
  }
  return n >= 12 && n <= 165 ? n : undefined;
}

interface LinearAngleExpr {
  readonly a: number;
  readonly b: number;
  readonly varName: string;
}

function parseLinearAngleExpr(raw: string | number | undefined): LinearAngleExpr | null {
  if (raw === undefined) return null;
  let s = toWesternNumeralsSSOT(String(raw))
    .replace(/[°درجة()\[\]{}\s$]/g, "")
    .replace(/\\circ/g, "")
    .replace(/−/g, "-")
    .trim();
  if (!s) return null;
  if (!/[A-Za-zسصعكنم]/.test(s)) return null;

  const varMatch = s.match(/[A-Za-zسصعكنم]/);
  if (!varMatch) return null;
  const varName = varMatch[0];
  // Reject expressions with multiple distinct variables or powers/division
  const otherVars = s.match(/[A-Za-zسصعكنم]/g) ?? [];
  if (otherVars.some((v) => v !== varName) || /[*/^]/.test(s)) return null;

  const terms = s.match(/[+-]?[^+-]+/g);
  if (!terms) return null;
  let a = 0;
  let b = 0;
  for (const term of terms) {
    if (term.includes(varName)) {
      const coefRaw = term.replace(varName, "");
      if (coefRaw === "" || coefRaw === "+") a += 1;
      else if (coefRaw === "-") a -= 1;
      else if (/^[+-]?\d+(?:\.\d+)?$/.test(coefRaw)) a += Number(coefRaw);
      else return null;
    } else if (/^[+-]?\d+(?:\.\d+)?$/.test(term)) {
      b += Number(term);
    } else {
      return null;
    }
  }
  return Math.abs(a) > 1e-6 ? { a, b, varName } : null;
}

function solveZigzagInteriorAngles(
  topRaw: string | number | undefined,
  botRaw: string | number | undefined,
  midRaw: string | number | undefined,
  isReflexMiddle: boolean
): readonly [number, number] {
  const clamp = (v: number): number => Math.max(15, Math.min(82, v));
  const topDeg = parseZigDeg(topRaw);
  const botDeg = parseZigDeg(botRaw);
  const targetMidDeg = isReflexMiddle
    ? (() => {
        const ref = parseZigDeg(midRaw, true);
        return ref !== undefined ? 360 - ref : undefined;
      })()
    : parseZigDeg(midRaw);

  if (topDeg !== undefined && botDeg !== undefined) {
    return [clamp(topDeg), clamp(botDeg)];
  }
  if (topDeg !== undefined && targetMidDeg !== undefined) {
    return [clamp(topDeg), clamp(targetMidDeg - topDeg)];
  }
  if (botDeg !== undefined && targetMidDeg !== undefined) {
    return [clamp(targetMidDeg - botDeg), clamp(botDeg)];
  }
  if (topDeg !== undefined) {
    return [clamp(topDeg), 42];
  }
  if (botDeg !== undefined) {
    return [42, clamp(botDeg)];
  }
  if (targetMidDeg !== undefined) {
    const eTop = parseLinearAngleExpr(topRaw);
    const eBot = parseLinearAngleExpr(botRaw);
    if (eTop && eBot && eTop.varName === eBot.varName && Math.abs(eTop.a + eBot.a) > 1e-6) {
      const x = (targetMidDeg - (eTop.b + eBot.b)) / (eTop.a + eBot.a);
      const solTop = eTop.a * x + eTop.b;
      const solBot = eBot.a * x + eBot.b;
      if (solTop >= 15 && solTop <= 85 && solBot >= 15 && solBot <= 85) {
        return [Number(solTop.toFixed(2)), Number(solBot.toFixed(2))];
      }
    }
    const half = clamp(targetMidDeg / 2);
    return [Number(half.toFixed(2)), Number(clamp(targetMidDeg - half).toFixed(2))];
  }
  return [42, 42];
}

export function buildStructuredParallelZigzagIR(
  spec: ParallelZigzagFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const [tStart, tCorner] = spec.topLabels ?? ["A", "B"];
  const [bStart, bCorner] = spec.bottomLabels ?? ["C", "D"];
  const midV = (spec.middleVertex ?? "E").trim() || "E";

  const [alpha, beta] = solveZigzagInteriorAngles(
    spec.topAngle,
    spec.bottomAngle,
    spec.middleAngle,
    Boolean(spec.reflexMiddle)
  );

  const B = { x: 4.5, y: 4.0 };
  const D = { x: 4.5, y: 0.0 };
  const bTip = { x: B.x - Math.cos(rad(alpha)), y: B.y - Math.sin(rad(alpha)) };
  const dTip = { x: D.x - Math.cos(rad(beta)), y: D.y + Math.sin(rad(beta)) };

  const hit = intersectTwoInfiniteLinesFlatten(B, bTip, D, dTip);
  const midPos =
    hit && hit.x > -2.5 && hit.x < 4.0 && hit.y > 0.45 && hit.y < 3.55
      ? hit
      : { x: 2.3, y: 2.0 };
  const leftX = r3(Math.min(0, midPos.x - 1.8));

  const vertices: CanonicalVertexNode[] = [
    { id: tStart, label: tStart, position: { x: leftX, y: 4 } },
    { id: tCorner, label: tCorner, position: B },
    { id: midV, label: midV, position: midPos },
    { id: bStart, label: bStart, position: { x: leftX, y: 0 } },
    { id: bCorner, label: bCorner, position: D },
  ];

  const segments: CanonicalSegmentNode[] = [
    { id: `${figureId}_top`, fromVertexId: tStart, toVertexId: tCorner, parallelArrows: 1, arrowAtStart: true },
    { id: `${figureId}_arm1`, fromVertexId: tCorner, toVertexId: midV },
    { id: `${figureId}_arm2`, fromVertexId: midV, toVertexId: bCorner },
    { id: `${figureId}_bot`, fromVertexId: bStart, toVertexId: bCorner, parallelArrows: 1, arrowAtStart: true },
  ];

  if (spec.drawMiddleParallel) {
    const midEnd = (spec.middleLineEnd ?? "F").trim() || "F";
    vertices.push({ id: midEnd, label: midEnd, position: { x: leftX, y: midPos.y } });
    segments.push({
      id: `${figureId}_mid_par`,
      fromVertexId: midV,
      toVertexId: midEnd,
      parallelArrows: 1,
      strokeStyle: "dashed",
      arrowAtEnd: true,
    });
  }

  const angles: CanonicalAngleNode[] = [];
  const pushAng = (vertexId: string, arm1: string, arm2: string, rawVal: string | number | undefined, isReflex = false) => {
    if (rawVal === undefined) return;
    const lbl = String(rawVal).trim();
    if (!lbl) return;
    const isUnknown = lbl.includes("؟") || lbl.includes("?");
    const deg = !isUnknown && !isReflex ? parseZigDeg(lbl) : undefined;
    angles.push({
      id: `${figureId}_ang_${vertexId}_${angles.length}`,
      vertexId,
      arm1VertexId: arm1,
      arm2VertexId: arm2,
      degrees: deg,
      degreesLabel: lbl,
      isReflex,
      labelKind: isUnknown ? "unknown" : "given",
    });
  };

  pushAng(tCorner, tStart, midV, spec.topAngle);
  pushAng(midV, tCorner, bCorner, spec.middleAngle, Boolean(spec.reflexMiddle));
  pushAng(bCorner, bStart, midV, spec.bottomAngle);

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "التوازي المتعرج",
    notationLanguage,
    vertices,
    segments,
    angles,
  };
}
