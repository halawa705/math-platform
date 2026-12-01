/**
 * @file similar-polygons-parametric-builder.ts
 * @description الباني البارامتري لتشابه المضلعات الرباعية والمستطيلات المتجاورة:
 * يرسم المضلعين المتشابهين أو المستطيلين المتشابهين بمقياس تناظر حقيقي 100% وتباعد مريح
 * يمنع تداخل التسميات مع حروف الرؤوس.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطر).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../../ssot/geometry-archetype-ssot";
import {
  localizeGeometricVertexLabelSSOT,
  toWesternNumeralsSSOT,
  type MathNotationLanguage,
} from "../../ssot/numeral-and-unit-ssot";
import { convertGeometryLatexToPlainText } from "../description-intake/geometry-latex-to-plain-normalizer";
import { pairKey } from "../fact-compositor/geo-label-utils";

export const MODULE_ID_SIMILAR_QUADS_PAIR_BUILDER =
  "similar_polygons_parametric_builder" as const;

interface SideSpec {
  readonly u: string;
  readonly v: string;
  readonly text?: string;
  readonly numeric?: number;
}

function stripGoal(clean: string): string {
  return clean.replace(/(?:المطلوب|أوجد|اوجد|احسب|هل|اذكر)\s*[:：]?[\s\S]*$/i, "");
}

function extractEdgeLabelsMap(clean: string): Map<string, { readonly text: string; readonly numeric?: number }> {
  const map = new Map<string, { readonly text: string; readonly numeric?: number }>();
  const premises = stripGoal(clean);
  const re = /(?<![A-Za-z])([A-Za-z]{2})\s*=\s*(\([^()]{1,20}\)|[0-9]+(?:\.[0-9]+)?|[xyzسصع])(?:\s*(?:سم|م|وحدة))?/gi;
  for (const m of premises.matchAll(re)) {
    const seg = m[1].toUpperCase();
    const rawVal = m[2].trim();
    const num = Number(rawVal);
    map.set(pairKey(seg[0], seg[1]), {
      text: rawVal,
      numeric: Number.isFinite(num) && num > 0 ? num : undefined,
    });
  }
  return map;
}

function solveConvexQuadCoords(
  sAB: number,
  sBC: number,
  sCD: number,
  sDA: number
): readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] | undefined {
  // وضع القاعدة BC على المحور الأفقي: B=(0,0), C=(sBC, 0)
  // اختيار القطر AC في منتصف مجاله الصحيح للمثلثين ABC و ACD
  const minDiag = Math.max(Math.abs(sAB - sBC), Math.abs(sCD - sDA)) + 0.5;
  const maxDiag = Math.min(sAB + sBC, sCD + sDA) - 0.5;
  if (minDiag >= maxDiag) return undefined;
  const diag = (minDiag + maxDiag) / 2;

  // في المثلث ABC: A على ارتفاع موجب فوق BC
  const cosC_ABC = (sBC * sBC + diag * diag - sAB * sAB) / (2 * sBC * diag);
  const sinC_ABC = Math.sqrt(Math.max(0.02, 1 - cosC_ABC * cosC_ABC));
  const pB = { x: 0, y: 0 };
  const pC = { x: sBC, y: 0 };
  const pA = {
    x: Number((sBC - diag * cosC_ABC).toFixed(3)),
    y: Number((diag * sinC_ABC).toFixed(3)),
  };

  // في المثلث ACD: D على الجانب الخارجي من AC (زاوية منفرجة فوق C و A)
  const cosC_ACD = (sCD * sCD + diag * diag - sDA * sDA) / (2 * sCD * diag);
  const sinC_ACD = Math.sqrt(Math.max(0.02, 1 - cosC_ACD * cosC_ACD));
  const angCA = Math.atan2(pA.y - pC.y, pA.x - pC.x);
  const angCD = angCA - Math.acos(Math.max(-0.98, Math.min(0.98, cosC_ACD)));
  const altAngCD = angCA + Math.acos(Math.max(-0.98, Math.min(0.98, cosC_ACD)));
  const pickD = (ang: number) => ({
    x: Number((pC.x + sCD * Math.cos(ang)).toFixed(3)),
    y: Number((pC.y + sCD * Math.sin(ang)).toFixed(3)),
  });
  const cand1 = pickD(angCD);
  const cand2 = pickD(altAngCD);
  // نختار الرأس D الذي يعطي رباعياً محدباً (الإشارة الموجبة لضرب المتجهات على أضلاعه)
  const cross = (o: { x: number; y: number }, u: { x: number; y: number }, v: { x: number; y: number }) =>
    (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
  const isConvex = (d: { x: number; y: number }) => {
    const c1 = cross(pB, pC, d);
    const c2 = cross(pC, d, pA);
    const c3 = cross(d, pA, pB);
    const c4 = cross(pA, pB, pC);
    return (c1 > 0 && c2 > 0 && c3 > 0 && c4 > 0) || (c1 < 0 && c2 < 0 && c3 < 0 && c4 < 0);
  };
  const pD = isConvex(cand1) ? cand1 : isConvex(cand2) ? cand2 : cand1.y >= 0 ? cand1 : cand2;
  if (!(sinC_ACD > 0)) return undefined;
  return [pA, pB, pC, pD];
}

export function buildSimilarPolygonsParametricFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly notationLanguage?: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const notation = opts.notationLanguage || "english";
  const clean = convertGeometryLatexToPlainText(toWesternNumeralsSSOT(opts.description));

  const twoRectsDimM = clean.match(
    /مستطيل\s*([A-Z]{4})\s*بعدا(?:ه|ها)?\s*(\d+(?:\.\d+)?)\s*(?:سم|م)?\s*و\s*(\d+(?:\.\d+)?)\s*(?:سم|م)?[^؛;\n]*مستطيل(?:\s*آخر)?\s*([A-Z]{4})\s*بعدا(?:ه|ها)?\s*(\d+(?:\.\d+)?)\s*(?:سم|م)?\s*و\s*(\d+(?:\.\d+)?)\s*(?:سم|م)?/i
  );
  const simM = clean.match(
    /(?:المضلع|ال?مستطيل|ال?شكل\s*ال?رباعي|مضلع|مستطيل)\s*([A-Z]{4})\s*(?:~|∼|يشابه)\s*(?:(?:المضلع|ال?مستطيل|ال?شكل\s*ال?رباعي|مضلع|مستطيل)\s*)?([A-Z]{4})/i
  );

  let q1Labels: readonly [string, string, string, string];
  let q2Labels: readonly [string, string, string, string];
  const isRect = /مستطيل/i.test(clean);
  const edgeMap = extractEdgeLabelsMap(clean);

  if (twoRectsDimM) {
    q1Labels = [twoRectsDimM[1][0], twoRectsDimM[1][1], twoRectsDimM[1][2], twoRectsDimM[1][3]];
    q2Labels = [twoRectsDimM[4][0], twoRectsDimM[4][1], twoRectsDimM[4][2], twoRectsDimM[4][3]];
    const [a1, b1, c1] = q1Labels;
    const [e2, f2, g2] = q2Labels;
    const d1Max = Math.max(Number(twoRectsDimM[2]), Number(twoRectsDimM[3]));
    const d1Min = Math.min(Number(twoRectsDimM[2]), Number(twoRectsDimM[3]));
    const d2Max = Math.max(Number(twoRectsDimM[5]), Number(twoRectsDimM[6]));
    const d2Min = Math.min(Number(twoRectsDimM[5]), Number(twoRectsDimM[6]));
    edgeMap.set(pairKey(b1, c1), { text: String(d1Max), numeric: d1Max });
    edgeMap.set(pairKey(a1, b1), { text: String(d1Min), numeric: d1Min });
    edgeMap.set(pairKey(f2, g2), { text: String(d2Max), numeric: d2Max });
    edgeMap.set(pairKey(e2, f2), { text: String(d2Min), numeric: d2Min });
  } else if (simM) {
    q1Labels = [simM[1][0], simM[1][1], simM[1][2], simM[1][3]];
    q2Labels = [simM[2][0], simM[2][1], simM[2][2], simM[2][3]];
  } else {
    return undefined;
  }

  const sides1: SideSpec[] = [0, 1, 2, 3].map((i) => {
    const u = q1Labels[i];
    const v = q1Labels[(i + 1) % 4];
    const info = edgeMap.get(pairKey(u, v));
    return { u, v, text: info?.text, numeric: info?.numeric };
  });
  const sides2: SideSpec[] = [0, 1, 2, 3].map((i) => {
    const u = q2Labels[i];
    const v = q2Labels[(i + 1) % 4];
    const info = edgeMap.get(pairKey(u, v));
    return { u, v, text: info?.text, numeric: info?.numeric };
  });

  // استنتاج معامل التشابه k = (طول في المضلع الأول) / (نظيره في الثاني)
  let ratio = 1.4;
  for (let i = 0; i < 4; i++) {
    if (sides1[i].numeric && sides2[i].numeric) {
      ratio = sides1[i].numeric! / sides2[i].numeric!;
      break;
    }
  }
  ratio = Math.max(0.25, Math.min(4, ratio));

  const lens1 = sides1.map((s, i) => s.numeric ?? (sides2[i].numeric ? sides2[i].numeric! * ratio : undefined));
  const lens2 = sides2.map((s, i) => s.numeric ?? (sides1[i].numeric ? sides1[i].numeric! / ratio : undefined));

  let pts1: readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
  let pts2: readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }];

  if (isRect) {
    const w1 = lens1[1] ?? lens1[3] ?? 12;
    const h1 = lens1[0] ?? lens1[2] ?? w1 * 0.65;
    const w2 = lens2[1] ?? lens2[3] ?? w1 / ratio;
    const h2 = lens2[0] ?? lens2[2] ?? h1 / ratio;
    const gap = Math.max(w1, w2) * 0.48;
    const x2 = w1 + gap;
    pts1 = [
      { x: 0, y: h1 },
      { x: 0, y: 0 },
      { x: w1, y: 0 },
      { x: w1, y: h1 },
    ];
    pts2 = [
      { x: x2, y: h2 },
      { x: x2, y: 0 },
      { x: x2 + w2, y: 0 },
      { x: x2 + w2, y: h2 },
    ];
  } else {
    const sAB = lens1[0] ?? 12;
    const sBC = lens1[1] ?? 16;
    const sCD = lens1[2] ?? 10;
    const sDA = lens1[3] ?? 14;
    const solved = solveConvexQuadCoords(sAB, sBC, sCD, sDA);
    if (!solved) return undefined;
    const minX1 = Math.min(...solved.map((p) => p.x));
    const maxX1 = Math.max(...solved.map((p) => p.x));
    const span1 = maxX1 - minX1;
    const normPt = (p: { x: number; y: number }) => ({ x: Number((p.x - minX1).toFixed(3)), y: p.y });
    const norm1 = [normPt(solved[0]), normPt(solved[1]), normPt(solved[2]), normPt(solved[3])] as const;
    const scale2 = 1 / ratio;
    const x2Shift = span1 + Math.max(span1, span1 * scale2) * 0.45;
    pts1 = norm1;
    pts2 = [
      { x: Number((norm1[0].x * scale2 + x2Shift).toFixed(3)), y: Number((norm1[0].y * scale2).toFixed(3)) },
      { x: Number((norm1[1].x * scale2 + x2Shift).toFixed(3)), y: Number((norm1[1].y * scale2).toFixed(3)) },
      { x: Number((norm1[2].x * scale2 + x2Shift).toFixed(3)), y: Number((norm1[2].y * scale2).toFixed(3)) },
      { x: Number((norm1[3].x * scale2 + x2Shift).toFixed(3)), y: Number((norm1[3].y * scale2).toFixed(3)) },
    ];
  }

  const vertices: CanonicalVertexNode[] = [
    ...q1Labels.map((lbl, i) => ({
      id: `${opts.figureId}_v_${lbl}`,
      label: localizeGeometricVertexLabelSSOT(lbl, notation),
      position: pts1[i],
    })),
    ...q2Labels.map((lbl, i) => ({
      id: `${opts.figureId}_v_${lbl}`,
      label: localizeGeometricVertexLabelSSOT(lbl, notation),
      position: pts2[i],
    })),
  ];

  const makeEdgeSegs = (labels: readonly [string, string, string, string], specs: readonly SideSpec[]): CanonicalSegmentNode[] =>
    [0, 1, 2, 3].map((i) => ({
      id: `${opts.figureId}_s_${labels[i]}_${labels[(i + 1) % 4]}`,
      fromVertexId: `${opts.figureId}_v_${labels[i]}`,
      toVertexId: `${opts.figureId}_v_${labels[(i + 1) % 4]}`,
      lengthLabel: specs[i].text ? { value: specs[i].text!, unit: "سم" } : undefined,
    }));

  const angles: CanonicalAngleNode[] = isRect
    ? [
        {
          id: `${opts.figureId}_ang_${q1Labels[1]}`,
          vertexId: `${opts.figureId}_v_${q1Labels[1]}`,
          arm1VertexId: `${opts.figureId}_v_${q1Labels[0]}`,
          arm2VertexId: `${opts.figureId}_v_${q1Labels[2]}`,
          isRightAngle: true,
          degrees: 90,
        },
        {
          id: `${opts.figureId}_ang_${q2Labels[1]}`,
          vertexId: `${opts.figureId}_v_${q2Labels[1]}`,
          arm1VertexId: `${opts.figureId}_v_${q2Labels[0]}`,
          arm2VertexId: `${opts.figureId}_v_${q2Labels[2]}`,
          isRightAngle: true,
          degrees: 90,
        },
      ]
    : [];

  return {
    figureId: opts.figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: `${isRect ? "تشابه المستطيلين" : "تشابه المضلعين"} ${q1Labels.join("")} و ${q2Labels.join("")}`,
    notationLanguage: notation,
    vertices,
    segments: [...makeEdgeSegs(q1Labels, sides1), ...makeEdgeSegs(q2Labels, sides2)],
    angles,
    polygons: [
      q1Labels.map((l) => `${opts.figureId}_v_${l}`),
      q2Labels.map((l) => `${opts.figureId}_v_${l}`),
    ],
  };
}
