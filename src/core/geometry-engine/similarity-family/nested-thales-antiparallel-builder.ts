/**
 * @file nested-thales-antiparallel-builder.ts
 * @description منشئ بارامتري ذكي لمسائل طاليس والقاطع العكسي في المثلث (المهمة 4.2):
 * يرسم المثلث الأصلي ويحدد موقع القاطع DE بنسبة التقسيم الحقيقية،
 * ويضع أسهم التوازي في حالة طاليس، أو قوسي تطابق الزوايا في حالة القاطع العكسي،
 * ويكتب الأطوال المعطاة فقط.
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

export const MODULE_ID_NESTED_THALES_ANTIPARALLEL_BUILDER =
  "nested_thales_antiparallel_builder" as const;

export interface NestedThalesAntiparallelOptions {
  readonly figureId: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly isAntiparallel?: boolean;
  readonly apex: string;
  readonly base1: string;
  readonly base2: string;
  readonly cut1: string;
  readonly cut2: string;
  readonly splitRatio?: number;
  readonly problemText?: string;
  readonly givenLengths?: ReadonlyMap<string, { readonly text: string; readonly numeric?: number }>;
  readonly givenAngles?: ReadonlyMap<string, { readonly deg?: number; readonly text?: string; readonly isRight?: boolean }>;
}

export function buildNestedThalesAntiparallelFigure(
  opts: NestedThalesAntiparallelOptions
): CanonicalGeometryFigureIR {
  const notation: MathNotationLanguage = opts.notationLanguage || "english";
  const { apex, base1, base2, cut1, cut2 } = opts;

  const getLen = (u: string, v: string) => {
    const p = pairKey(u, v);
    return opts.givenLengths?.get(p) || opts.givenLengths?.get(`${u}${v}`) || opts.givenLengths?.get(`${v}${u}`);
  };

  // 1. حساب موقع القاطع على الضلعين من النسب الحقيقية المعطاة (بما في ذلك AD : DB = 3 : 2)
  let r1 = opts.splitRatio && opts.splitRatio > 0 && opts.splitRatio < 1 ? opts.splitRatio : 0.5;
  const lenACut1 = getLen(apex, cut1)?.numeric;
  const lenCut1B1 = getLen(cut1, base1)?.numeric;
  const lenAB1 = getLen(apex, base1)?.numeric;
  const lenACut2 = getLen(apex, cut2)?.numeric;
  const lenCut2B2 = getLen(cut2, base2)?.numeric;
  const lenAB2 = getLen(apex, base2)?.numeric;
  const lenCut = getLen(cut1, cut2)?.numeric;
  const lenBase = getLen(base1, base2)?.numeric;
  const ratioMatch = (opts.problemText || "").match(
    new RegExp(`${apex}${cut1}\\s*:\\s*${cut1}${base1}\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*:\\s*(\\d+(?:\\.\\d+)?)`, "i")
  );

  if (!opts.isAntiparallel) {
    if (lenACut1 && lenCut1B1) r1 = lenACut1 / (lenACut1 + lenCut1B1);
    else if (lenACut1 && lenAB1 && lenAB1 > lenACut1) r1 = lenACut1 / lenAB1;
    else if (ratioMatch) {
      const p = Number(ratioMatch[1]);
      const q = Number(ratioMatch[2]);
      if (p > 0 && q > 0) r1 = p / (p + q);
    } else if (lenACut2 && lenCut2B2) r1 = lenACut2 / (lenACut2 + lenCut2B2);
    else if (lenACut2 && lenAB2 && lenAB2 > lenACut2) r1 = lenACut2 / lenAB2;
    else if (lenCut && lenBase && lenBase > lenCut) r1 = lenCut / lenBase;
    r1 = Math.max(0.22, Math.min(0.78, r1));
  }

  let r2 = r1;
  if (opts.isAntiparallel) {
    r1 = lenACut1 && lenCut1B1 ? Math.max(0.22, Math.min(0.78, lenACut1 / (lenACut1 + lenCut1B1))) : 0.45;
    if (lenACut2 && lenCut2B2) {
      r2 = Math.max(0.22, Math.min(0.78, lenACut2 / (lenACut2 + lenCut2B2)));
    } else if (lenACut1 && lenCut1B1 && lenACut2) {
      const side1 = lenACut1 + lenCut1B1;
      const inferredSide2 = (lenACut1 * side1) / lenACut2;
      r2 = Math.max(0.22, Math.min(0.78, lenACut2 / Math.max(inferredSide2, lenACut2 + 0.5)));
    } else {
      r2 = 0.65;
    }
  }

  let pA = { x: 4.5, y: 7.0 };
  let pB1 = { x: 1.0, y: 1.0 };
  let pB2 = { x: 8.0, y: 1.0 };

  {
    let c = (lenACut1 && lenCut1B1 ? lenACut1 + lenCut1B1 : lenAB1) || (lenACut1 && r1 ? lenACut1 / r1 : undefined);
    let b = (lenACut2 && lenCut2B2 ? lenACut2 + lenCut2B2 : lenAB2) || (lenACut2 && r2 ? lenACut2 / r2 : undefined);
    let a = lenBase || (!opts.isAntiparallel && lenCut && r1 ? lenCut / r1 : undefined);

    if (c || b || a) {
      if (!c && b) c = b;
      if (!b && c) b = c;
      if (!c && !b) { c = 6; b = 6; }
      if (!a) a = (c! + b!) / 2;

      const minA = Math.abs(b! - c!) + 0.1;
      const maxA = b! + c! - 0.1;
      a = Math.max(minA, Math.min(maxA, a));

      const xA = (c! * c! + a * a - b! * b!) / (2 * a);
      const yA = Math.sqrt(Math.max(0.1, c! * c! - xA * xA));

      const minX = Math.min(0, a, xA);
      const maxX = Math.max(0, a, xA);
      const triW = maxX - minX;
      const triH = yA;

      const targetW = 7.6;
      const targetH = 5.6;
      const scale = Math.min(targetW / triW, targetH / triH);

      const offsetX = 5.0 - ((maxX + minX) / 2) * scale;
      pB1 = { x: Number((offsetX + (0 - minX) * scale).toFixed(2)), y: 1.0 };
      pB2 = { x: Number((offsetX + (a - minX) * scale).toFixed(2)), y: 1.0 };
      pA = { x: Number((offsetX + (xA - minX) * scale).toFixed(2)), y: Number((1.0 + yA * scale).toFixed(2)) };
    }
  }

  const vApex: CanonicalVertexNode = {
    id: `${opts.figureId}_v_${apex}`,
    label: localizeGeometricVertexLabelSSOT(apex, notation),
    position: pA,
  };
  const vB1: CanonicalVertexNode = {
    id: `${opts.figureId}_v_${base1}`,
    label: localizeGeometricVertexLabelSSOT(base1, notation),
    position: pB1,
  };
  const vB2: CanonicalVertexNode = {
    id: `${opts.figureId}_v_${base2}`,
    label: localizeGeometricVertexLabelSSOT(base2, notation),
    position: pB2,
  };

  // النقطة D على الضلع Apex-B1: position = Apex + r1 * (B1 - Apex)
  const vCut1: CanonicalVertexNode = {
    id: `${opts.figureId}_v_${cut1}`,
    label: localizeGeometricVertexLabelSSOT(cut1, notation),
    position: {
      x: Number((vApex.position.x + r1 * (vB1.position.x - vApex.position.x)).toFixed(2)),
      y: Number((vApex.position.y + r1 * (vB1.position.y - vApex.position.y)).toFixed(2)),
    },
  };

  // النقطة E على الضلع Apex-B2: position = Apex + r2 * (B2 - Apex)
  const vCut2: CanonicalVertexNode = {
    id: `${opts.figureId}_v_${cut2}`,
    label: localizeGeometricVertexLabelSSOT(cut2, notation),
    position: {
      x: Number((vApex.position.x + r2 * (vB2.position.x - vApex.position.x)).toFixed(2)),
      y: Number((vApex.position.y + r2 * (vB2.position.y - vApex.position.y)).toFixed(2)),
    },
  };

  const vertices: CanonicalVertexNode[] = [vApex, vB1, vB2, vCut1, vCut2];

  const fmtLen = (info?: { readonly text: string }) =>
    info ? (/(?:سم|م|كم|مم|ديسم|وحدة)/.test(info.text) ? { value: info.text } : { value: info.text, unit: "سم" }) : undefined;

  const segments: CanonicalSegmentNode[] = [
    // أجزاء الضلع الأيسر: Apex-Cut1 و Cut1-Base1
    {
      id: `${opts.figureId}_s_${apex}_${cut1}`,
      fromVertexId: vApex.id,
      toVertexId: vCut1.id,
      lengthLabel: fmtLen(getLen(apex, cut1)) ?? (!getLen(cut1, base1) ? fmtLen(getLen(apex, base1)) : undefined),
    },
    {
      id: `${opts.figureId}_s_${cut1}_${base1}`,
      fromVertexId: vCut1.id,
      toVertexId: vB1.id,
      lengthLabel: fmtLen(getLen(cut1, base1)),
    },

    // أجزاء الضلع الأيمن: Apex-Cut2 و Cut2-Base2
    {
      id: `${opts.figureId}_s_${apex}_${cut2}`,
      fromVertexId: vApex.id,
      toVertexId: vCut2.id,
      lengthLabel: fmtLen(getLen(apex, cut2)) ?? (!getLen(cut2, base2) ? fmtLen(getLen(apex, base2)) : undefined),
    },
    {
      id: `${opts.figureId}_s_${cut2}_${base2}`,
      fromVertexId: vCut2.id,
      toVertexId: vB2.id,
      lengthLabel: fmtLen(getLen(cut2, base2)),
    },

    // القاطع الداخلي Cut1-Cut2
    {
      id: `${opts.figureId}_s_${cut1}_${cut2}`,
      fromVertexId: vCut1.id,
      toVertexId: vCut2.id,
      lengthLabel: fmtLen(getLen(cut1, cut2)),
      parallelArrows: !opts.isAntiparallel ? 1 : undefined,
    },

    // القاعدة Base1-Base2
    {
      id: `${opts.figureId}_s_${base1}_${base2}`,
      fromVertexId: vB1.id,
      toVertexId: vB2.id,
      lengthLabel: fmtLen(getLen(base1, base2)),
      parallelArrows: !opts.isAntiparallel ? 1 : undefined,
    },
  ];

  // 4. بناء الزوايا وعلامات التطابق العكسي (تُخفى فقط إذا أُعطيت أطوال الأضلاع الأربعة في سؤال إثبات بدون ذكر زوايا)
  const angles: CanonicalAngleNode[] = [];
  const isPureFourSidesProof =
    Boolean(getLen(apex, cut1) && getLen(cut1, base1) && getLen(apex, cut2) && getLen(cut2, base2)) &&
    !/[∠]|(?:ق|m)\s*\(\s*∠/.test(opts.problemText || "");

  if (opts.isAntiparallel && !isPureFourSidesProof) {
    // في القاطع العكسي: الزاوية AED تطابق الزاوية B
    angles.push({
      id: `${opts.figureId}_ang_match_E`,
      vertexId: vCut2.id,
      arm1VertexId: vApex.id,
      arm2VertexId: vCut1.id,
      arcCount: 1,
      markSymbol: "arc",
    });
    angles.push({
      id: `${opts.figureId}_ang_match_B`,
      vertexId: vB1.id,
      arm1VertexId: vApex.id,
      arm2VertexId: vB2.id,
      arcCount: 1,
      markSymbol: "arc",
    });
  }

  // إضافة أي زاوية صريحة معطاة
  for (const [vKey, angInfo] of opts.givenAngles?.entries() || []) {
    const vNode = vertices.find((vn) => vn.label === localizeGeometricVertexLabelSSOT(vKey, notation));
    if (vNode && !angles.some((a) => a.vertexId === vNode.id)) {
      angles.push({
        id: `${opts.figureId}_ang_${vKey}`,
        vertexId: vNode.id,
        arm1VertexId: vApex.id,
        arm2VertexId: vB1.id,
        degrees: angInfo.deg,
        degreesLabel: angInfo.text ? `${angInfo.text}°` : angInfo.deg ? `${angInfo.deg}°` : undefined,
        isRightAngle: angInfo.isRight,
      });
    }
  }

  const areaMatch = (opts.problemText || "").match(
    new RegExp(`مساحة\\s*(?:(?:ال)?مثلث|Δ)?\\s*${apex}${cut1}${cut2}\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*(سم²|سم\\^2|م²)?`, "i")
  );
  const interiorBadges = areaMatch
    ? [
        {
          id: `${opts.figureId}_badge_sub_area`,
          text: `${areaMatch[1]} ${(areaMatch[2] || "سم²").replace("^2", "²")}`,
          position: {
            x: Number(((vApex.position.x + vCut1.position.x + vCut2.position.x) / 3).toFixed(2)),
            y: Number(((vApex.position.y + vCut1.position.y + vCut2.position.y) / 3).toFixed(2)),
          },
          badgeType: "area" as const,
          labelKind: "given" as const,
        },
      ]
    : undefined;

  return {
    figureId: opts.figureId,
    familyId: "triangle_family",
    branchId: "triangle_thales_parallel_line",
    titleArabic: opts.isAntiparallel
      ? `قاطع عكسي غير موازٍ في المثلث Δ${apex}${base1}${base2}`
      : `توازي طاليس في المثلث Δ${apex}${base1}${base2}`,
    notationLanguage: notation,
    vertices,
    segments,
    angles,
    ...(interiorBadges ? { interiorBadges } : {}),
    polygons: [
      [vApex.id, vCut1.id, vCut2.id],
      [vCut1.id, vB1.id, vB2.id, vCut2.id],
    ],
  };
}
