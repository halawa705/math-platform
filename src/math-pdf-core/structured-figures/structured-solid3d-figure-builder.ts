/**
 * @file structured-solid3d-figure-builder.ts
 * @description باني المجسمات ثلاثية الأبعاد (`solid_3d`): المكعب، متوازي المستطيلات،
 * الهرم، المنشور، الأسطوانة، المخروط، والكرة بإسقاط نظيف وأبعاد عربية ومجهول `؟`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { create3DProjectedVertex } from "../geometry-engine/spatial-3d-family/solid3d-root-core";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { Solid3DFigureSpec } from "./structured-geometry-scene-spec-types";

export const MODULE_ID_STRUCTURED_SOLID3D_FIGURE_BUILDER =
  "structured_solid3d_figure_builder" as const;

function dimText(dims: Readonly<Record<string, number | string>> | undefined, keys: readonly string[], asked?: string): string | undefined {
  if (dims) {
    for (const k of keys) {
      if (dims[k] !== undefined && String(dims[k]).trim()) return String(dims[k]).trim();
    }
  }
  if (asked && keys.some((k) => asked.toLowerCase().includes(k.toLowerCase()))) return "؟";
  return undefined;
}

function parseDimNum(val: string | undefined, fallback: number): number {
  if (!val || val === "؟") return fallback;
  const clean = toWesternNumeralsSSOT(val).replace(/[^\d.]/g, "");
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? Math.max(2, Math.min(9, n)) : fallback;
}

function makePolyhedronBoxIR(
  spec: Solid3DFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  isCube: boolean
): CanonicalGeometryFigureIR {
  const lStr = dimText(spec.dimensions, ["side", "length", "طول", "حرف", "l", "a"], spec.asked);
  const wStr = isCube ? undefined : dimText(spec.dimensions, ["width", "عرض", "w", "b"], spec.asked);
  const hStr = isCube ? undefined : dimText(spec.dimensions, ["height", "ارتفاع", "h", "c"], spec.asked);
  const w = parseDimNum(lStr, 5);
  const d = isCube ? w : parseDimNum(wStr, 3.2);
  const h = isCube ? w : parseDimNum(hStr, 4);

  const pts: Array<[string, number, number, number]> = [
    ["A", 0, 0, 0], ["B", w, 0, 0], ["C", w, h, 0], ["D", 0, h, 0],
    ["E", 0, 0, d], ["F", w, 0, d], ["G", w, h, d], ["H", 0, h, d],
  ];
  const vertices: CanonicalVertexNode[] = pts.map(([id, x, y, z]) => ({
    ...create3DProjectedVertex({ id, labelArabic: "", x, y, z, notationLanguage }),
    hideVertexDot: true,
    label: "",
  }));

  const mkEdge = (from: string, to: string, dashed?: boolean, label?: string): CanonicalSegmentNode => ({
    id: `${figureId}_${from}${to}`,
    fromVertexId: from,
    toVertexId: to,
    strokeStyle: dashed ? "dashed" : "solid",
    lengthLabel: label ? { value: label.replace(/(سم|م)$/g, "").trim(), unit: "سم", labelKind: label === "؟" ? "unknown" : "given" } : undefined,
  });

  const segments: CanonicalSegmentNode[] = [
    mkEdge("A", "B", false, lStr), mkEdge("B", "C", false, hStr), mkEdge("C", "D"), mkEdge("D", "A"),
    mkEdge("D", "H"), mkEdge("C", "G"), mkEdge("B", "F", false, wStr),
    mkEdge("H", "G"), mkEdge("G", "F"),
    mkEdge("A", "E", true), mkEdge("E", "F", true), mkEdge("E", "H", true),
  ];

  return {
    figureId,
    familyId: "solid3d_mechanics_family",
    branchId: "solid_cube_cuboid_prism",
    titleArabic: spec.title || (isCube ? "مكعب" : "متوازي مستطيلات"),
    notationLanguage,
    vertices,
    segments,
    angles: [],
  };
}

function makePyramidOrPrismIR(
  spec: Solid3DFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  isPyramid: boolean
): CanonicalGeometryFigureIR {
  const bStr = dimText(spec.dimensions, ["base", "side", "قاعدة", "طول", "b"], spec.asked);
  const hStr = dimText(spec.dimensions, ["height", "ارتفاع", "h"], spec.asked);
  const w = parseDimNum(bStr, 5);
  const h = parseDimNum(hStr, 4.8);
  const d = 3;

  const coords: Array<[string, number, number, number]> = isPyramid
    ? [["A", 0, 0, 0], ["B", w, 0, 0], ["C", w, 0, d], ["D", 0, 0, d], ["O", w / 2, 0, d / 2], ["S", w / 2, h, d / 2]]
    : [["A", 0, 0, 0], ["B", w, 0, 0], ["C", w / 2, 0, d], ["D", 0, h, 0], ["E", w, h, 0], ["F", w / 2, h, d]];

  const vertices: CanonicalVertexNode[] = coords.map(([id, x, y, z]) => ({
    ...create3DProjectedVertex({ id, labelArabic: "", x, y, z, notationLanguage }),
    hideVertexDot: true,
    label: "",
  }));

  const mkEdge = (from: string, to: string, dashed?: boolean, label?: string): CanonicalSegmentNode => ({
    id: `${figureId}_${from}${to}`,
    fromVertexId: from,
    toVertexId: to,
    strokeStyle: dashed ? "dashed" : "solid",
    lengthLabel: label ? { value: label.replace(/(سم|م)$/g, "").trim(), unit: "سم", labelKind: label === "؟" ? "unknown" : "given" } : undefined,
  });

  const segments: CanonicalSegmentNode[] = isPyramid
    ? [
        mkEdge("A", "B", false, bStr), mkEdge("B", "C"), mkEdge("C", "D", true), mkEdge("D", "A", true),
        mkEdge("S", "A"), mkEdge("S", "B"), mkEdge("S", "C"), mkEdge("S", "D", true),
        mkEdge("S", "O", true, hStr),
      ]
    : [
        mkEdge("A", "B", false, bStr), mkEdge("B", "C", true), mkEdge("C", "A", true),
        mkEdge("D", "E"), mkEdge("E", "F"), mkEdge("F", "D"),
        mkEdge("A", "D", false, hStr), mkEdge("B", "E"), mkEdge("C", "F", true),
      ];

  return {
    figureId,
    familyId: "solid3d_mechanics_family",
    branchId: isPyramid ? "solid_regular_pyramid" : "solid_cube_cuboid_prism",
    titleArabic: spec.title || (isPyramid ? "هرم رباعي" : "منشور ثلاثي"),
    notationLanguage,
    vertices,
    segments,
    angles: [],
  };
}

function buildCurvedSolidSvg(spec: Solid3DFigureSpec): string {
  const rStr = dimText(spec.dimensions, ["radius", "r", "نصف_القطر", "نق"], spec.asked);
  const hStr = dimText(spec.dimensions, ["height", "h", "ارتفاع"], spec.asked);
  const sStr = dimText(spec.dimensions, ["slantHeight", "راسم", "l"], spec.asked);

  const badge = (x: number, y: number, txt?: string) =>
    txt
      ? `<rect x="${x - 22}" y="${y - 10}" width="44" height="18" rx="5" fill="#F0FDFA" stroke="#0D9488" stroke-width="1"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-size="11" font-weight="700" fill="#0F172A">${txt}</text>`
      : "";

  if (spec.solid === "cylinder") {
    return `<svg viewBox="0 0 220 165" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="165" fill="transparent"/>
<ellipse cx="110" cy="36" rx="52" ry="16" fill="#E2E8F0" fill-opacity="0.35" stroke="#0F172A" stroke-width="1.8"/>
<path d="M58 36 L58 126 A52 16 0 0 0 162 126 L162 36" fill="none" stroke="#0F172A" stroke-width="1.8"/>
<path d="M58 126 A52 16 0 0 1 162 126" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>
<line x1="110" y1="36" x2="162" y2="36" stroke="#0D9488" stroke-width="1.4" stroke-dasharray="3 2"/>
<line x1="110" y1="36" x2="110" y2="126" stroke="#0D9488" stroke-width="1.4" stroke-dasharray="4 3"/>
${badge(136, 22, rStr)}${badge(88, 84, hStr)}</svg>`;
  }

  if (spec.solid === "cone") {
    return `<svg viewBox="0 0 220 165" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="165" fill="transparent"/>
<path d="M56 126 L110 24 L164 126" fill="#E2E8F0" fill-opacity="0.25" stroke="#0F172A" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M56 126 A54 17 0 0 0 164 126" fill="none" stroke="#0F172A" stroke-width="1.8"/>
<path d="M56 126 A54 17 0 0 1 164 126" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>
<line x1="110" y1="24" x2="110" y2="126" stroke="#0D9488" stroke-width="1.4" stroke-dasharray="4 3"/>
<line x1="110" y1="126" x2="164" y2="126" stroke="#0D9488" stroke-width="1.4"/>
${badge(88, 84, hStr)}${badge(137, 148, rStr)}${badge(152, 72, sStr)}</svg>`;
  }

  return `<svg viewBox="0 0 220 165" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="165" fill="transparent"/>
<circle cx="110" cy="82" r="54" fill="#E2E8F0" fill-opacity="0.28" stroke="#0F172A" stroke-width="1.8"/>
<path d="M56 82 A54 18 0 0 0 164 82" fill="none" stroke="#0F172A" stroke-width="1.4"/>
<path d="M56 82 A54 18 0 0 1 164 82" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>
<line x1="110" y1="82" x2="164" y2="82" stroke="#0D9488" stroke-width="1.6"/>
<circle cx="110" cy="82" r="2.6" fill="#0F172A"/>
${badge(138, 66, rStr)}</svg>`;
}

export function buildStructuredSolid3DFigureIR(
  spec: Solid3DFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  if (spec.solid === "cube") return makePolyhedronBoxIR(spec, figureId, notationLanguage, true);
  if (spec.solid === "cuboid") return makePolyhedronBoxIR(spec, figureId, notationLanguage, false);
  if (spec.solid === "pyramid") return makePyramidOrPrismIR(spec, figureId, notationLanguage, true);
  if (spec.solid === "prism") return makePyramidOrPrismIR(spec, figureId, notationLanguage, false);

  return {
    figureId,
    familyId: "solid3d_mechanics_family",
    branchId: "solid_cylinder_cone_sphere",
    titleArabic: spec.title || (spec.solid === "cylinder" ? "أسطوانة" : spec.solid === "cone" ? "مخروط" : "كرة"),
    notationLanguage,
    vertices: [{ id: "O", label: "O", position: { x: 0, y: 0 }, hideVertexDot: true }],
    segments: [],
    angles: [],
    rawSvgMarkup: buildCurvedSolidSvg(spec),
  };
}
