/**
 * @file coordinate-transformations-and-vectors-builder.ts
 * @description محرك التحويلات الهندسية (الانعكاس، الانتقال، الدوران، التمدد) والمتجهات في المستوى الإحداثي
 * لصفوف الابتدائي والإعدادي والأول الثانوي، مع منع تسريب الإجابة في وضع السؤال وإظهار الأصل والصورة في وضع الحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalShadedRegionNode,
  CanonicalVertexNode,
} from "../../ssot/geometry-archetype-ssot";
import {
  localizeGeometricVertexLabelSSOT,
  toWesternNumeralsSSOT,
  type MathNotationLanguage,
} from "../../ssot/numeral-and-unit-ssot";
import { splitGivensAndAskedTail } from "../verification/geometry-solution-leak-guard";
import {
  extractCoordinatePointsFromText,
  type ParsedCoordinatePoint,
} from "./coordinate-plane-polygon-plotter";
import type { CanonicalCoordinateCurveNode } from "./coordinate-grid-and-curve-types";

export const MODULE_ID_COORDINATE_TRANSFORMATIONS_AND_VECTORS_BUILDER =
  "coordinate_transformations_and_vectors_builder" as const;

type TransformKind = "reflection" | "translation" | "rotation" | "dilation" | "vector";

interface TransformSpec {
  readonly kind: TransformKind;
  readonly reflectAxis?: "x" | "y" | "origin" | "yx";
  readonly dx?: number;
  readonly dy?: number;
  readonly rotDeg?: number;
  readonly scaleK?: number;
}

function parseDilationScaleFactor(clean: string): number | null {
  const afterKw = clean.match(
    /(?:ومعامله|معامله|معامل(?:\s*التمدد)?|k\s*=)\s*(?:\\\(|\\\[|\$|\\left)*\s*([\s\S]{1,45})/i
  );
  const seg = afterKw?.[1] ?? "";
  if (!seg) return null;
  const latexFrac = seg.match(/^([+-]?)\s*\\d?frac\s*\{\s*([+-]?\d+(?:\.\d+)?)\s*\}\s*\{\s*(\d+(?:\.\d+)?)\s*\}/);
  if (latexFrac) {
    const sign = latexFrac[1] === "-" ? -1 : 1;
    const num = Number(latexFrac[2]);
    const den = Number(latexFrac[3]);
    if (Number.isFinite(num) && Number.isFinite(den) && Math.abs(den) > 1e-6) {
      return sign * (num / den);
    }
  }
  const slashFrac = seg.match(/^([+-]?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (slashFrac) {
    const num = Number(slashFrac[1]);
    const den = Number(slashFrac[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && Math.abs(den) > 1e-6) {
      return num / den;
    }
  }
  const dec = seg.match(/^([+-]?\d+(?:\.\d+)?)/);
  if (dec) {
    const v = Number(dec[1]);
    if (Number.isFinite(v) && Math.abs(v) > 1e-6) return v;
  }
  return null;
}

function detectTransformSpec(desc: string): TransformSpec | null {
  const clean = toWesternNumeralsSSOT(desc);
  if (/متجه(?:\s*الموضع)?|معيار\s*المتجه|جمع\s*متجهين|طرح\s*متجهين/i.test(clean)) {
    return { kind: "vector" };
  }
  if (/انعكاس/i.test(clean)) {
    const axis = /محور\s*(?:السينات|x|س)|الانعكاس\s*في\s*س/i.test(clean)
      ? "x"
      : /محور\s*(?:الصادات|y|ص)|الانعكاس\s*في\s*ص/i.test(clean)
        ? "y"
        : /نقطة\s*الأصل|و\s*\(\s*0\s*[,،]\s*0\s*\)/i.test(clean)
          ? "origin"
          : /ص\s*=\s*س|y\s*=\s*x/i.test(clean)
            ? "yx"
            : "x";
    return { kind: "reflection", reflectAxis: axis };
  }
  if (/انتقال|إزاحة|ازاحة/i.test(clean)) {
    const ruleM = clean.match(/\(\s*(?:س|x)\s*([+-]\s*\d+(?:\.\d+)?)?\s*[,،]\s*(?:ص|y)\s*([+-]\s*\d+(?:\.\d+)?)?\s*\)/i);
    const vecM = clean.match(/(?:انتقال|مقداره|بمتجه)\s*\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/i);
    const dx = ruleM?.[1]
      ? Number(ruleM[1].replace(/\s+/g, ""))
      : vecM
        ? Number(vecM[1])
        : 2;
    const dy = ruleM?.[2]
      ? Number(ruleM[2].replace(/\s+/g, ""))
      : vecM
        ? Number(vecM[2])
        : 2;
    return { kind: "translation", dx: Number.isFinite(dx) ? dx : 2, dy: Number.isFinite(dy) ? dy : 2 };
  }
  if (/دوران/i.test(clean)) {
    const degM = clean.match(/(-?\s*\d+)\s*°|زاوية\s*(-?\s*\d+)/i);
    const deg = degM ? Number((degM[1] || degM[2]).replace(/\s+/g, "")) : 90;
    return { kind: "rotation", rotDeg: Number.isFinite(deg) ? deg : 90 };
  }
  if (/تمدد/i.test(clean) && /\(\s*-?\d+(?:\.\d+)?\s*[,،]\s*-?\d+(?:\.\d+)?\s*\)/.test(clean)) {
    const parsedK = parseDilationScaleFactor(clean);
    return { kind: "dilation", scaleK: parsedK !== null ? parsedK : 2 };
  }
  return null;
}

function applyTransformPoint(p: ParsedCoordinatePoint, spec: TransformSpec): ParsedCoordinatePoint {
  let x = p.x;
  let y = p.y;
  if (spec.kind === "reflection") {
    if (spec.reflectAxis === "x") y = -p.y;
    else if (spec.reflectAxis === "y") x = -p.x;
    else if (spec.reflectAxis === "origin") {
      x = -p.x;
      y = -p.y;
    } else if (spec.reflectAxis === "yx") {
      x = p.y;
      y = p.x;
    }
  } else if (spec.kind === "translation") {
    x = p.x + (spec.dx ?? 0);
    y = p.y + (spec.dy ?? 0);
  } else if (spec.kind === "rotation") {
    const normDeg = (((spec.rotDeg ?? 90) % 360) + 360) % 360;
    if (normDeg === 90) {
      x = -p.y;
      y = p.x;
    } else if (normDeg === 180) {
      x = -p.x;
      y = -p.y;
    } else if (normDeg === 270) {
      x = p.y;
      y = -p.x;
    }
  } else if (spec.kind === "dilation") {
    const k = spec.scaleK ?? 2;
    x = Number((p.x * k).toFixed(2));
    y = Number((p.y * k).toFixed(2));
  }
  const baseName = p.name.replace(/['′]+$/, "");
  return { name: baseName ? `${baseName}'` : "", x, y };
}

export function tryBuildCoordinateTransformationOrVectorFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly solutionText?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly includeSolvedImage?: boolean;
}): CanonicalGeometryFigureIR | undefined {
  const desc = opts.description || "";
  const spec = detectTransformSpec(desc);
  if (!spec) return undefined;

  const notation = opts.notationLanguage || "arabic";
  const { givensPart } = splitGivensAndAskedTail(desc);
  const rawGivenPts = extractCoordinatePointsFromText(givensPart);
  const allPts = rawGivenPts.length > 0 ? rawGivenPts : extractCoordinatePointsFromText(desc);
  if (allPts.length === 0) return undefined;

  // استبعاد نقطة الأصل/نقطة المتجه إن وُجدت مع الانتقال
  const basePts = allPts.filter((p) => !/['′]$/.test(p.name));
  const explicitImgPts = allPts.filter((p) => /['′]$/.test(p.name));
  const solImgPts = opts.solutionText
    ? extractCoordinatePointsFromText(opts.solutionText).filter((p) => /['′]$/.test(p.name))
    : [];
  const srcPts = basePts.length > 0 ? basePts : allPts;

  const showImage =
    Boolean(opts.includeSolvedImage) ||
    explicitImgPts.length >= srcPts.length ||
    solImgPts.length >= srcPts.length;
  const imgPts: ParsedCoordinatePoint[] = showImage
    ? solImgPts.length === srcPts.length
      ? solImgPts
      : explicitImgPts.length >= srcPts.length
        ? explicitImgPts
        : srcPts.map((p) => applyTransformPoint(p, spec))
    : [];

  const allDisplayPts = [...srcPts, ...imgPts];
  const minX = Math.floor(Math.min(-4, ...allDisplayPts.map((p) => p.x)) - 1);
  const maxX = Math.ceil(Math.max(4, ...allDisplayPts.map((p) => p.x)) + 1.5);
  const minY = Math.floor(Math.min(-4, ...allDisplayPts.map((p) => p.y)) - 1);
  const maxY = Math.ceil(Math.max(4, ...allDisplayPts.map((p) => p.y)) + 1.5);

  const fmtLabel = (p: ParsedCoordinatePoint, hideCoords = false) => {
    const usesAr = /^[\u0621-\u064A]/.test(p.name);
    const n = p.name ? (usesAr ? localizeGeometricVertexLabelSSOT(p.name, notation) : p.name) : "";
    if (hideCoords) return n || `(${p.x}, ${p.y})`;
    return n ? `${n}(${p.x}, ${p.y})` : `(${p.x}, ${p.y})`;
  };

  const vertices: CanonicalVertexNode[] = [];
  const segments: CanonicalSegmentNode[] = [];
  const polygons: string[][] = [];
  const shadedRegions: CanonicalShadedRegionNode[] = [];
  const curves: CanonicalCoordinateCurveNode[] = [];

  if (spec.kind === "vector") {
    const originNode: CanonicalVertexNode = {
      id: `${opts.figureId}_O`,
      label: notation === "arabic" ? "و" : "O",
      position: { x: 0, y: 0 },
    };
    vertices.push(originNode);
    srcPts.forEach((p, i) => {
      const vn: CanonicalVertexNode = { id: `${opts.figureId}_vec_${i}`, label: fmtLabel(p), position: { x: p.x, y: p.y } };
      vertices.push(vn);
      segments.push({ id: `${opts.figureId}_vseg_${i}`, fromVertexId: originNode.id, toVertexId: vn.id, arrowAtEnd: true });
    });
  } else {
    const srcNodes: CanonicalVertexNode[] = srcPts.map((p, i) => ({
      id: `${opts.figureId}_src_${i}`,
      label: fmtLabel(p),
      position: { x: p.x, y: p.y },
    }));
    vertices.push(...srcNodes);
    if (srcNodes.length === 2) {
      segments.push({ id: `${opts.figureId}_src_seg`, fromVertexId: srcNodes[0].id, toVertexId: srcNodes[1].id, strokeStyle: "solid" });
    } else if (srcNodes.length >= 3) {
      for (let i = 0; i < srcNodes.length; i += 1) {
        segments.push({ id: `${opts.figureId}_src_e${i}`, fromVertexId: srcNodes[i].id, toVertexId: srcNodes[(i + 1) % srcNodes.length].id, strokeStyle: "solid" });
      }
      polygons.push(srcNodes.map((v) => v.id));
      shadedRegions.push({ id: `${opts.figureId}_shade_src`, vertexIds: srcNodes.map((v) => v.id), fillColorHex: "#2563EB", fillOpacity: 0.1 });
    }

    if (imgPts.length > 0) {
      const imgNodes: CanonicalVertexNode[] = imgPts.map((p, i) => ({
        id: `${opts.figureId}_img_${i}`,
        label: fmtLabel(p),
        position: { x: p.x, y: p.y },
      }));
      vertices.push(...imgNodes);
      if (imgNodes.length === 2) {
        segments.push({ id: `${opts.figureId}_img_seg`, fromVertexId: imgNodes[0].id, toVertexId: imgNodes[1].id, strokeStyle: "dashed" });
      } else if (imgNodes.length >= 3) {
        for (let i = 0; i < imgNodes.length; i += 1) {
          segments.push({ id: `${opts.figureId}_img_e${i}`, fromVertexId: imgNodes[i].id, toVertexId: imgNodes[(i + 1) % imgNodes.length].id, strokeStyle: "dashed" });
        }
        polygons.push(imgNodes.map((v) => v.id));
        shadedRegions.push({ id: `${opts.figureId}_shade_img`, vertexIds: imgNodes.map((v) => v.id), fillColorHex: "#0D9488", fillOpacity: 0.14 });
      }
      // أسهم انتقالية منقطة في الانتقال
      if (spec.kind === "translation") {
        srcNodes.forEach((sn, idx) => {
          const imn = imgNodes[idx];
          if (imn) segments.push({ id: `${opts.figureId}_tr_${idx}`, fromVertexId: sn.id, toVertexId: imn.id, strokeStyle: "dotted", arrowAtEnd: true });
        });
      }
    }

    if (spec.kind === "reflection" && spec.reflectAxis === "yx") {
      const bound = Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY));
      curves.push({ id: "mirror_yx", points: [{ x: -bound, y: -bound }, { x: bound, y: bound }], strokeColorHex: "#DC2626", strokeWidth: 1.5, strokeStyle: "dashed" });
    }
  }

  return {
    figureId: opts.figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic:
      spec.kind === "vector"
        ? "التمثيل البياني للمتجهات في المستوى الإحداثي"
        : "التحويلات الهندسية في المستوى الإحداثي",
    notationLanguage: notation,
    coordinateGrid: {
      enabled: true,
      quadrantMode: "four_quadrant",
      xRange: [minX, maxX],
      yRange: [minY, maxY],
      showGridLines: true,
      showAxesArrows: true,
      showTickNumbers: true,
      ...(curves.length > 0 ? { curves } : {}),
    },
    vertices,
    segments,
    angles: [],
    polygons,
    ...(shadedRegions.length > 0 ? { shadedRegions } : {}),
  };
}
