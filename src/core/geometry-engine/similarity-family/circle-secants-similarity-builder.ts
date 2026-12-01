/**
 * @file circle-secants-similarity-builder.ts
 * @description الباني البارامتري لمسائل تقاطع وترين خارج الدائرة (قوة النقطة وتشابه المثلثين EAD و ECB):
 * يرسم الدائرة بمركزها M ونقطة التقاطع الخارجية E والقاطعين المتسامتين بحساب هندسي حقيقي،
 * ويكتب الأطوال المعطاة فقط دون تسريب الطول المطلوب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطر).
 */

import type {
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

export const MODULE_ID_CIRCLE_SECANTS_SIMILARITY_BUILDER =
  "circle_secants_similarity_builder" as const;

function stripGoalTail(clean: string): string {
  return clean.replace(/(?:المطلوب|أوجد|اوجد|احسب|أثبت|اثبت|برهن)\s*[:：]?[\s\S]*$/i, "");
}

function extractLenMap(clean: string): Map<string, { readonly text: string; readonly numeric: number }> {
  const map = new Map<string, { readonly text: string; readonly numeric: number }>();
  const premises = stripGoalTail(clean);
  for (const m of premises.matchAll(/(?<![A-Za-z])([A-Za-z]{2})\s*=\s*(\d+(?:\.\d+)?)/g)) {
    const seg = m[1].toUpperCase();
    const num = Number(m[2]);
    if (Number.isFinite(num) && num > 0) {
      map.set(pairKey(seg[0], seg[1]), { text: m[2], numeric: num });
    }
  }
  return map;
}

function solveCircumcircle(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number }
): { center: { x: number; y: number }; radius: number } | undefined {
  const d = 2 * (p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y));
  if (Math.abs(d) < 1e-6) return undefined;
  const s1 = p1.x * p1.x + p1.y * p1.y;
  const s2 = p2.x * p2.x + p2.y * p2.y;
  const s3 = p3.x * p3.x + p3.y * p3.y;
  const cx = (s1 * (p2.y - p3.y) + s2 * (p3.y - p1.y) + s3 * (p1.y - p2.y)) / d;
  const cy = (s1 * (p3.x - p2.x) + s2 * (p1.x - p3.x) + s3 * (p2.x - p1.x)) / d;
  return {
    center: { x: Number(cx.toFixed(3)), y: Number(cy.toFixed(3)) },
    radius: Number(Math.hypot(p1.x - cx, p1.y - cy).toFixed(3)),
  };
}

export function buildCircleSecantsSimilarityFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly notationLanguage?: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const notation = opts.notationLanguage || "english";
  const clean = convertGeometryLatexToPlainText(toWesternNumeralsSSOT(opts.description));

  const centerM = clean.match(/مركزها\s*([A-Z])/i);
  const extM = clean.match(/خارج\s*الدائرة\s*(?:في|عند)\s*(?:النقطة\s+)?([A-Z])/i);
  const chordsM = clean.match(/\b([A-Z]{2})\s*و\s*([A-Z]{2})\s*وتران/i);

  const centerName = centerM ? centerM[1].toUpperCase() : "M";
  const extName = extM ? extM[1].toUpperCase() : "E";
  const c1 = chordsM ? chordsM[1].toUpperCase() : "AB";
  const c2 = chordsM ? chordsM[2].toUpperCase() : "CD";

  const orderPts = (pair: string): readonly [string, string] => {
    const colM = clean.match(new RegExp(`([A-Z])\\s*,\\s*([A-Z])\\s*,\\s*${extName}\\s*على\\s*استقامة\\s*واحدة`, "i"));
    if (colM && pair.includes(colM[1]) && pair.includes(colM[2])) {
      // colM[1], colM[2], E -> E-colM[2]-colM[1] => near = colM[2], far = colM[1]
      return [colM[2].toUpperCase(), colM[1].toUpperCase()];
    }
    return [pair[1], pair[0]];
  };

  const [near1, far1] = orderPts(c1);
  const [near2, far2] = orderPts(c2);

  const lens = extractLenMap(clean);
  const len = (u: string, v: string) => lens.get(pairKey(u, v));

  const dNear1 = len(extName, near1)?.numeric ?? 4;
  const dChord1 = len(near1, far1)?.numeric;
  const dFar1 = len(extName, far1)?.numeric ?? (dChord1 ? dNear1 + dChord1 : 9);

  const dNear2 = len(extName, near2)?.numeric ?? 3;
  const dChord2 = len(near2, far2)?.numeric;
  const dFar2 =
    len(extName, far2)?.numeric ??
    (dChord2 ? dNear2 + dChord2 : (dFar1 * dNear1) / Math.max(dNear2, 0.5));

  const rad1 = (24 * Math.PI) / 180;
  const rad2 = (-22 * Math.PI) / 180;
  const ptAt = (r: number, ang: number) => ({
    x: Number((r * Math.cos(ang)).toFixed(3)),
    y: Number((r * Math.sin(ang)).toFixed(3)),
  });

  const posE = { x: 0, y: 0 };
  const posNear1 = ptAt(dNear1, rad1);
  const posFar1 = ptAt(dFar1, rad1);
  const posNear2 = ptAt(dNear2, rad2);
  const posFar2 = ptAt(dFar2, rad2);

  const circleGeom = solveCircumcircle(posNear1, posFar1, posFar2);
  if (!circleGeom) return undefined;

  const idOf = (k: string) =>
    k === centerName ? `${opts.figureId}_center_${k}` : `${opts.figureId}_v_${k}`;

  const vertices: CanonicalVertexNode[] = [
    { id: idOf(centerName), label: localizeGeometricVertexLabelSSOT(centerName, notation), position: circleGeom.center },
    { id: idOf(extName), label: localizeGeometricVertexLabelSSOT(extName, notation), position: posE },
    { id: idOf(near1), label: localizeGeometricVertexLabelSSOT(near1, notation), position: posNear1 },
    { id: idOf(far1), label: localizeGeometricVertexLabelSSOT(far1, notation), position: posFar1 },
    { id: idOf(near2), label: localizeGeometricVertexLabelSSOT(near2, notation), position: posNear2 },
    { id: idOf(far2), label: localizeGeometricVertexLabelSSOT(far2, notation), position: posFar2 },
  ];

  const lbl = (u: string, v: string) => {
    const found = len(u, v);
    return found ? { value: found.text, unit: "سم" } : undefined;
  };

  const segments: CanonicalSegmentNode[] = [
    { id: `${opts.figureId}_s_${extName}_${near1}`, fromVertexId: idOf(extName), toVertexId: idOf(near1), lengthLabel: lbl(extName, near1) },
    { id: `${opts.figureId}_s_${near1}_${far1}`, fromVertexId: idOf(near1), toVertexId: idOf(far1), lengthLabel: lbl(near1, far1) },
    { id: `${opts.figureId}_s_${extName}_${near2}`, fromVertexId: idOf(extName), toVertexId: idOf(near2), lengthLabel: lbl(extName, near2) },
    { id: `${opts.figureId}_s_${near2}_${far2}`, fromVertexId: idOf(near2), toVertexId: idOf(far2), lengthLabel: lbl(near2, far2) },
    { id: `${opts.figureId}_s_${far1}_${near2}`, fromVertexId: idOf(far1), toVertexId: idOf(near2), strokeStyle: "dashed" },
    { id: `${opts.figureId}_s_${far2}_${near1}`, fromVertexId: idOf(far2), toVertexId: idOf(near1), strokeStyle: "dashed" },
  ];

  if (len(extName, far1)) {
    segments.push({ id: `${opts.figureId}_s_${extName}_${far1}`, fromVertexId: idOf(extName), toVertexId: idOf(far1), lengthLabel: lbl(extName, far1) });
  }
  if (len(extName, far2)) {
    segments.push({ id: `${opts.figureId}_s_${extName}_${far2}`, fromVertexId: idOf(extName), toVertexId: idOf(far2), lengthLabel: lbl(extName, far2) });
  }

  return {
    figureId: opts.figureId,
    familyId: "circle_family",
    branchId: "circle_base_radius_chord",
    titleArabic: `قاطعا الدائرة ${centerName} المتقاطعان خارجها في ${extName}`,
    notationLanguage: notation,
    vertices,
    circles: [
      {
        id: `${opts.figureId}_circle_main`,
        centerVertexId: idOf(centerName),
        radius: circleGeom.radius,
        rimVertexId: idOf(far1),
      },
    ],
    segments,
    angles: [],
  };
}
