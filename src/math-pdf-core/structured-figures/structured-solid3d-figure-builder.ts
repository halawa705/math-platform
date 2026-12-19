/**
 * @file structured-solid3d-figure-builder.ts
 * @description باني المجسمات ثلاثية الأبعاد (`solid_3d`): المكعب، متوازي المستطيلات،
 * الهرم الرباعي والثلاثي، المنشور، الأسطوانة، المخروط، الكرة، ونصف الكرة بتحجيم نسبي موحّد
 * ووحدات قياس حقيقية وأرقام عربية/غربية وزاوية قائمة عند الارتفاع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { create3DProjectedVertex } from "../geometry-engine/spatial-3d-family/solid3d-root-core";
import { toWesternNumeralsSSOT, type MathNotationLanguage, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { Solid3DFigureSpec } from "./structured-geometry-scene-spec-types";
import { buildCurvedSolidSvg } from "./structured-curved-solids-svg-builder";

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

function parseDimNum(val: string | undefined): number | undefined {
  if (!val || val === "؟") return undefined;
  const clean = toWesternNumeralsSSOT(val).replace(/[^\d.]/g, "");
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function parseDimLabelWithRealUnit(raw: string | undefined): CanonicalSegmentNode["lengthLabel"] | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed === "؟" || trimmed === "?") return { value: "؟", labelKind: "unknown" };
  const unitM = trimmed.match(/(سم²|سم³|سم|مم|كم|م)\s*$/);
  const unit = unitM ? unitM[1] : undefined;
  const value = unit ? trimmed.slice(0, unitM!.index).trim() : trimmed;
  return { value, ...(unit ? { unit } : {}), labelKind: value.includes("؟") || value.includes("?") ? "unknown" : "given" };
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

  const rawL = parseDimNum(lStr) ?? 5;
  const rawW = isCube ? rawL : (parseDimNum(wStr) ?? rawL * 0.65);
  const rawH = isCube ? rawL : (parseDimNum(hStr) ?? rawL * 0.8);

  // تحجيم نسبي موحّد يحفظ نسبة الطول : العرض : الارتفاع (مثل 10:20:15)
  const maxDim = Math.max(rawL, rawW, rawH, 1);
  const uniScale = 5.4 / maxDim;
  const w = Math.max(1.8, rawL * uniScale);
  const d = Math.max(1.5, rawW * uniScale);
  const h = Math.max(1.8, rawH * uniScale);

  const defNames = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const hasVertLabels = Boolean(spec.vertices && spec.vertices.length >= 4);
  const lblAt = (i: number) => (hasVertLabels ? (spec.vertices?.[i] ?? defNames[i]) : "");

  const pts: Array<[string, number, number, number, string]> = [
    ["A", 0, 0, 0, lblAt(0)], ["B", w, 0, 0, lblAt(1)], ["C", w, h, 0, lblAt(2)], ["D", 0, h, 0, lblAt(3)],
    ["E", 0, 0, d, lblAt(4)], ["F", w, 0, d, lblAt(5)], ["G", w, h, d, lblAt(6)], ["H", 0, h, d, lblAt(7)],
  ];
  const vertices: CanonicalVertexNode[] = pts.map(([id, x, y, z, lbl]) => ({
    ...create3DProjectedVertex({ id, labelArabic: lbl, x, y, z, notationLanguage }),
    hideVertexDot: !lbl,
    label: lbl,
  }));

  const mkEdge = (from: string, to: string, dashed?: boolean, label?: string): CanonicalSegmentNode => ({
    id: `${figureId}_${from}${to}`,
    fromVertexId: from,
    toVertexId: to,
    strokeStyle: dashed ? "dashed" : "solid",
    lengthLabel: parseDimLabelWithRealUnit(label),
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
  kind: "pyramid" | "triangular_pyramid" | "prism"
): CanonicalGeometryFigureIR {
  const bStr = dimText(spec.dimensions, ["base", "side", "قاعدة", "طول", "b"], spec.asked);
  const hStr = dimText(spec.dimensions, ["height", "ارتفاع", "h"], spec.asked);
  const sStr = dimText(spec.dimensions, ["slantHeight", "slant", "راسم", "l"], spec.asked);

  const rawB = parseDimNum(bStr) ?? 5;
  const rawH = parseDimNum(hStr) ?? 4.8;
  const uniScale = 5.2 / Math.max(rawB, rawH, 1);
  const w = Math.max(2.2, rawB * uniScale);
  const h = Math.max(2.2, rawH * uniScale);
  const d = Math.max(1.8, w * 0.6);

  const coords: Array<[string, number, number, number]> =
    kind === "pyramid"
      ? [["A", 0, 0, 0], ["B", w, 0, 0], ["C", w, 0, d], ["D", 0, 0, d], ["O", w / 2, 0, d / 2], ["M", w, 0, d / 2], ["S", w / 2, h, d / 2]]
      : kind === "triangular_pyramid"
        ? [["A", 0, 0, 0], ["B", w, 0, 0], ["C", w / 2, 0, d], ["O", w / 2, 0, d / 3], ["S", w / 2, h, d / 3]]
        : [["A", 0, 0, 0], ["B", w, 0, 0], ["C", w / 2, 0, d], ["D", 0, h, 0], ["E", w, h, 0], ["F", w / 2, h, d]];

  const hasVertLabels = Boolean(spec.vertices && spec.vertices.length >= 4);
  const vertices: CanonicalVertexNode[] = coords.map(([id, x, y, z], i) => {
    const isHelperFoot = kind === "pyramid" && id === "M";
    const lbl = isHelperFoot ? "" : hasVertLabels ? (spec.vertices?.[i] ?? id) : "";
    return {
      ...create3DProjectedVertex({ id, labelArabic: lbl, x, y, z, notationLanguage }),
      hideVertexDot: !lbl,
      label: lbl,
    };
  });

  const mkEdge = (from: string, to: string, dashed?: boolean, label?: string): CanonicalSegmentNode => ({
    id: `${figureId}_${from}${to}`,
    fromVertexId: from,
    toVertexId: to,
    strokeStyle: dashed ? "dashed" : "solid",
    lengthLabel: parseDimLabelWithRealUnit(label),
  });

  const segments: CanonicalSegmentNode[] =
    kind === "pyramid"
      ? [
          mkEdge("A", "B", false, bStr), mkEdge("B", "C", false, sStr), mkEdge("C", "D", true), mkEdge("D", "A", true),
          mkEdge("S", "A"), mkEdge("S", "B"), mkEdge("S", "C"), mkEdge("S", "D", true),
          mkEdge("S", "O", true, hStr), mkEdge("O", "M", true),
        ]
      : kind === "triangular_pyramid"
        ? [
            mkEdge("A", "B", false, bStr), mkEdge("B", "C", true), mkEdge("C", "A", true),
            mkEdge("S", "A"), mkEdge("S", "B"), mkEdge("S", "C"),
            mkEdge("S", "O", true, hStr),
          ]
        : [
            mkEdge("A", "B", false, bStr), mkEdge("B", "C", true), mkEdge("C", "A", true),
            mkEdge("D", "E"), mkEdge("E", "F"), mkEdge("F", "D"),
            mkEdge("A", "D", false, hStr), mkEdge("B", "E"), mkEdge("C", "F", true),
          ];

  const angles: CanonicalAngleNode[] =
    kind === "pyramid"
      ? [{ id: `${figureId}_rt_O`, vertexId: "O", arm1VertexId: "S", arm2VertexId: "M", degrees: 90, isRightAngle: true }]
      : [];

  return {
    figureId,
    familyId: "solid3d_mechanics_family",
    branchId: kind === "prism" ? "solid_cube_cuboid_prism" : "solid_regular_pyramid",
    titleArabic: spec.title || (kind === "pyramid" ? "هرم رباعي" : kind === "triangular_pyramid" ? "هرم ثلاثي" : "منشور ثلاثي"),
    notationLanguage,
    vertices,
    segments,
    angles,
  };
}

export function buildStructuredSolid3DFigureIR(
  spec: Solid3DFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  if (spec.solid === "cube") return makePolyhedronBoxIR(spec, figureId, notationLanguage, true);
  if (spec.solid === "cuboid") return makePolyhedronBoxIR(spec, figureId, notationLanguage, false);
  if (spec.solid === "pyramid") return makePyramidOrPrismIR(spec, figureId, notationLanguage, "pyramid");
  if (spec.solid === "triangular_pyramid") return makePyramidOrPrismIR(spec, figureId, notationLanguage, "triangular_pyramid");
  if (spec.solid === "prism") return makePyramidOrPrismIR(spec, figureId, notationLanguage, "prism");

  const titles: Record<string, string> = {
    cylinder: "أسطوانة",
    cone: "مخروط",
    sphere: "كرة",
    hemisphere: "نصف كرة",
  };
  return {
    figureId,
    familyId: "solid3d_mechanics_family",
    branchId: "solid_cylinder_cone_sphere",
    titleArabic: spec.title || titles[spec.solid] || "مجسم ثلاثي الأبعاد",
    notationLanguage,
    vertices: [{ id: "O", label: "O", position: { x: 0, y: 0 }, hideVertexDot: true }],
    segments: [],
    angles: [],
    rawSvgMarkup: buildCurvedSolidSvg(spec, numeralMode),
  };
}
