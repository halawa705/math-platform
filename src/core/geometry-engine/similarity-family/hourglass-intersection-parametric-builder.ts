/**
 * @file hourglass-intersection-parametric-builder.ts
 * @description منشئ بارامتري ذكي لمسائل الساعة الرملية والمقص والتقابل بالرأس (المهمة 4.3):
 * يرسم مثلثين متقابلين بالرأس عند نقطة تقاطع القطعتين،
 * ويضع أسهم التوازي إذا ورد توازٍ في السؤال، ويكتب الأطوال والزوايا المعطاة فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 260 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalVertexNode,
  CanonicalSegmentNode,
  CanonicalAngleNode,
} from "../../ssot/geometry-archetype-ssot";
import {
  type MathNotationLanguage,
  localizeGeometricVertexLabelSSOT,
} from "../../ssot/numeral-and-unit-ssot";
import { pairKey } from "../fact-compositor/geo-label-utils";

export const MODULE_ID_HOURGLASS_INTERSECTION_PARAMETRIC_BUILDER =
  "hourglass_intersection_parametric_builder" as const;

export interface HourglassIntersectionParametricOptions {
  readonly figureId: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly intersectionVertex: string;
  readonly tri1Endpoints: readonly [string, string];
  readonly tri2Endpoints: readonly [string, string];
  readonly hasParallel?: boolean;
  readonly givenLengths?: ReadonlyMap<string, { readonly text: string; readonly numeric?: number }>;
  readonly givenAngles?: ReadonlyMap<string, { readonly deg?: number; readonly text?: string; readonly isRight?: boolean }>;
}

export function buildHourglassIntersectionFigure(
  opts: HourglassIntersectionParametricOptions
): CanonicalGeometryFigureIR {
  const notation: MathNotationLanguage = opts.notationLanguage || "english";
  const { intersectionVertex: mid, tri1Endpoints, tri2Endpoints } = opts;
  const [a, b] = tri1Endpoints;
  const [c, d] = tri2Endpoints;

  const getLen = (u: string, v: string) => {
    const p = pairKey(u, v);
    return opts.givenLengths?.get(p) || opts.givenLengths?.get(`${u}${v}`) || opts.givenLengths?.get(`${v}${u}`);
  };

  // حساب نسبة التشابه بين المثلثين العلوي والسفلي إن توفرت أضلاع متناظرة
  const lenAB = getLen(a, b)?.numeric;
  const lenCD = getLen(c, d)?.numeric;
  const lenAMid = getLen(a, mid)?.numeric;
  const lenCMid = getLen(c, mid)?.numeric;
  const lenBMid = getLen(b, mid)?.numeric;
  const lenDMid = getLen(d, mid)?.numeric;

  let vMid: CanonicalVertexNode = {
    id: `${opts.figureId}_v_${mid}`,
    label: localizeGeometricVertexLabelSSOT(mid, notation),
    position: { x: 5.0, y: 4.5 },
  };
  let vA: CanonicalVertexNode;
  let vB: CanonicalVertexNode;
  let vC: CanonicalVertexNode;
  let vD: CanonicalVertexNode;

  // عندما لا يوجد توازٍ معطى وتُعطى أطوال الأشعة الأربعة (مثل EA=4, EB=6, EC=3, ED=8) نرسم بمقياس دقيق 100% على مستقيمين متقاطعين
  if (!opts.hasParallel && lenAMid && lenBMid && lenCMid && lenDMid) {
    const u1x = Math.cos((152 * Math.PI) / 180);
    const u1y = Math.sin((152 * Math.PI) / 180);
    const u2x = Math.cos((28 * Math.PI) / 180);
    const u2y = Math.sin((28 * Math.PI) / 180);
    vA = {
      id: `${opts.figureId}_v_${a}`,
      label: localizeGeometricVertexLabelSSOT(a, notation),
      position: { x: Number((5.0 + lenAMid * u1x).toFixed(3)), y: Number((4.5 + lenAMid * u1y).toFixed(3)) },
    };
    vC = {
      id: `${opts.figureId}_v_${c}`,
      label: localizeGeometricVertexLabelSSOT(c, notation),
      position: { x: Number((5.0 - lenCMid * u1x).toFixed(3)), y: Number((4.5 - lenCMid * u1y).toFixed(3)) },
    };
    vB = {
      id: `${opts.figureId}_v_${b}`,
      label: localizeGeometricVertexLabelSSOT(b, notation),
      position: { x: Number((5.0 + lenBMid * u2x).toFixed(3)), y: Number((4.5 + lenBMid * u2y).toFixed(3)) },
    };
    vD = {
      id: `${opts.figureId}_v_${d}`,
      label: localizeGeometricVertexLabelSSOT(d, notation),
      position: { x: Number((5.0 - lenDMid * u2x).toFixed(3)), y: Number((4.5 - lenDMid * u2y).toFixed(3)) },
    };
  } else {
    let botScale = 1.0;
    if (lenAB && lenCD && lenAB > 0) botScale = lenCD / lenAB;
    else if (lenAMid && lenCMid && lenAMid > 0) botScale = lenCMid / lenAMid;
    else if (lenBMid && lenDMid && lenBMid > 0) botScale = lenDMid / lenBMid;
    botScale = Math.max(0.25, Math.min(3.2, botScale));

    const baseTopH = lenAMid && lenBMid ? Math.min(lenAMid, lenBMid) * 0.72 : 2.6;
    const topHalfWA = lenAMid && lenAMid > baseTopH ? Number(Math.sqrt(lenAMid * lenAMid - baseTopH * baseTopH).toFixed(2)) : 2.6;
    const topHalfWB = lenBMid && lenBMid > baseTopH ? Number(Math.sqrt(lenBMid * lenBMid - baseTopH * baseTopH).toFixed(2)) : 2.6;
    const topH = Number(baseTopH.toFixed(2));
    const botHalfWC = Number((topHalfWA * botScale).toFixed(2));
    const botHalfWD = Number((topHalfWB * botScale).toFixed(2));
    const botH = Number((topH * botScale).toFixed(2));

    vA = {
      id: `${opts.figureId}_v_${a}`,
      label: localizeGeometricVertexLabelSSOT(a, notation),
      position: { x: Number((5.0 - topHalfWA).toFixed(2)), y: Number((4.5 + topH).toFixed(2)) },
    };
    vB = {
      id: `${opts.figureId}_v_${b}`,
      label: localizeGeometricVertexLabelSSOT(b, notation),
      position: { x: Number((5.0 + topHalfWB).toFixed(2)), y: Number((4.5 + topH).toFixed(2)) },
    };
    vC = {
      id: `${opts.figureId}_v_${c}`,
      label: localizeGeometricVertexLabelSSOT(c, notation),
      position: { x: Number((5.0 + botHalfWC).toFixed(2)), y: Number((4.5 - botH).toFixed(2)) },
    };
    vD = {
      id: `${opts.figureId}_v_${d}`,
      label: localizeGeometricVertexLabelSSOT(d, notation),
      position: { x: Number((5.0 - botHalfWD).toFixed(2)), y: Number((4.5 - botH).toFixed(2)) },
    };
  }

  const vertices: CanonicalVertexNode[] = [vMid, vA, vB, vC, vD];
  const fmtLen = (info?: { readonly text: string }) =>
    info ? (/(?:سم|م|كم|مم|ديسم|وحدة)/.test(info.text) ? { value: info.text } : { value: info.text, unit: "سم" }) : undefined;

  const segments: CanonicalSegmentNode[] = [
    // المثلث العلوي
    {
      id: `${opts.figureId}_s_${a}_${mid}`,
      fromVertexId: vA.id,
      toVertexId: vMid.id,
      lengthLabel: fmtLen(getLen(a, mid)) ?? (!getLen(c, mid) ? fmtLen(getLen(a, c)) : undefined),
    },
    {
      id: `${opts.figureId}_s_${b}_${mid}`,
      fromVertexId: vB.id,
      toVertexId: vMid.id,
      lengthLabel: fmtLen(getLen(b, mid)) ?? (!getLen(d, mid) ? fmtLen(getLen(b, d)) : undefined),
    },
    {
      id: `${opts.figureId}_s_${a}_${b}`,
      fromVertexId: vA.id,
      toVertexId: vB.id,
      lengthLabel: fmtLen(getLen(a, b)),
      parallelArrows: opts.hasParallel ? 1 : undefined,
    },

    // المثلث السفلي
    {
      id: `${opts.figureId}_s_${c}_${mid}`,
      fromVertexId: vC.id,
      toVertexId: vMid.id,
      lengthLabel: fmtLen(getLen(c, mid)) ?? (getLen(a, mid) ? fmtLen(getLen(a, c)) : undefined),
    },
    {
      id: `${opts.figureId}_s_${d}_${mid}`,
      fromVertexId: vD.id,
      toVertexId: vMid.id,
      lengthLabel: fmtLen(getLen(d, mid)) ?? (getLen(b, mid) ? fmtLen(getLen(b, d)) : undefined),
    },
    {
      id: `${opts.figureId}_s_${c}_${d}`,
      fromVertexId: vC.id,
      toVertexId: vD.id,
      lengthLabel: fmtLen(getLen(c, d)),
      parallelArrows: opts.hasParallel ? 1 : undefined,
    },
  ];

  // 3. بناء الزوايا المتقابلة بالرأس عند Mid
  const angles: CanonicalAngleNode[] = [
    {
      id: `${opts.figureId}_ang_mid_top`,
      vertexId: vMid.id,
      arm1VertexId: vA.id,
      arm2VertexId: vB.id,
      arcCount: 1,
      markSymbol: "arc",
    },
    {
      id: `${opts.figureId}_ang_mid_bot`,
      vertexId: vMid.id,
      arm1VertexId: vC.id,
      arm2VertexId: vD.id,
      arcCount: 1,
      markSymbol: "arc",
    },
  ];

  // إدراج أي زوايا صريحة معطاة
  for (const [vKey, angInfo] of opts.givenAngles?.entries() || []) {
    const vNode = vertices.find((vn) => vn.label === localizeGeometricVertexLabelSSOT(vKey, notation));
    if (vNode && !angles.some((a) => a.vertexId === vNode.id)) {
      angles.push({
        id: `${opts.figureId}_ang_${vKey}`,
        vertexId: vNode.id,
        arm1VertexId: vMid.id,
        arm2VertexId: vA.id,
        degrees: angInfo.deg,
        degreesLabel: angInfo.text ? `${angInfo.text}°` : angInfo.deg ? `${angInfo.deg}°` : undefined,
        isRightAngle: angInfo.isRight,
      });
    }
  }

  return {
    figureId: opts.figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_hourglass_butterfly_similarity",
    titleArabic: `تقاطع قطعتين في النقطة ${mid} مع تشابه مثلثين متقابلين بالرأس`,
    notationLanguage: notation,
    vertices,
    segments,
    angles,
    polygons: [
      [vMid.id, vA.id, vB.id],
      [vMid.id, vC.id, vD.id],
    ],
  };
}
