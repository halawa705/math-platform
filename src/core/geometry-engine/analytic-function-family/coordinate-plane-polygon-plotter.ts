/**
 * @file coordinate-plane-polygon-plotter.ts
 * @description راسم عام للنقاط والقطع المستقيمة والمضلعات والدوائر على المستوى الإحداثي الديكارتي
 * (الربع الأول والأرباع الأربعة) بإحداثيات رياضية حقيقية، مع دعم النقاط غير المسماة ونقطة الأصل و/O
 * والرباعي الناقص (3 رؤوس + الرأس الرابع مجهول) وقطر الدائرة دون تسريب الإجابة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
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
import { splitGivensAndAskedTail } from "../verification/geometry-solution-leak-guard";

export const MODULE_ID_COORDINATE_PLANE_POLYGON_PLOTTER =
  "coordinate_plane_polygon_plotter" as const;

export interface CoordinatePlanePolygonOptions {
  readonly figureId: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly description?: string;
}

export interface ParsedCoordinatePoint {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

/**
 * استخراج أزواج الإحداثيات المسماة من النص (مثل A(2, 3) أو أ(1، 4) أو جـ(3، 4) أو نقطة الأصل و(0, 0))
 */
export function extractCoordinatePointsFromText(rawText: string): ParsedCoordinatePoint[] {
  const plain = convertGeometryLatexToPlainText(rawText || "")
    .replace(/\\left\s*\(/g, "(")
    .replace(/\\right\s*\)/g, ")")
    .replace(/[−–—]/g, "-");
  const text = toWesternNumeralsSSOT(plain);
  if (!text) return [];

  const points: ParsedCoordinatePoint[] = [];
  const seen = new Set<string>();
  const re = /(?<![أ-يA-Za-z])([A-Za-zأ-ي]ـ?(?:[A-Za-z0-9]?['′])?)\s*\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  for (const m of text.matchAll(re)) {
    const rawName = m[1].trim();
    const idx = m.index ?? 0;
    const prefixBefore = text.slice(Math.max(0, idx - 18), idx);
    if (rawName === "ة") continue;
    if (rawName === "و" && !/(?:الأصل|نقطة)\s*$/.test(prefixBefore)) continue;
    const name = rawName === "ج" ? "جـ" : rawName === "ه" ? "هـ" : rawName;
    const x = Number.parseFloat(m[2]);
    const y = Number.parseFloat(m[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const key = `${name}:${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      points.push({ name, x, y });
    }
  }
  return points;
}

/**
 * استخراج جميع أزواج الإحداثيات (المسماة مثل A(2, 3) أو «النقطة A هي (2, 2)» أو غير المسماة مثل (6, 0)) للرسم على المستوى الإحداثي.
 */
export function extractCoordinatePointsIncludingUnnamed(rawText: string): ParsedCoordinatePoint[] {
  const plain = convertGeometryLatexToPlainText(rawText || "")
    .replace(/\\left\s*\(/g, "(")
    .replace(/\\right\s*\)/g, ")")
    .replace(/[−–—]/g, "-");
  const text = toWesternNumeralsSSOT(plain);
  if (!text) return [];

  const points: ParsedCoordinatePoint[] = [];
  const seenCoords = new Set<string>();
  for (const pt of extractCoordinatePointsFromText(text)) {
    points.push(pt);
    seenCoords.add(`${pt.x},${pt.y}`);
  }

  // نمط «النقطة A هي (2, 2)» أو «A إحداثياتها (k, 8)»
  const proseNamedRe =
    /(?:النقطة\s+)?(?<![أ-يA-Za-z])([A-Za-zأ-ي]ـ?)\s+(?:هي|تكون|تساوي|إحداثياتها|احداثياتها|إحداثياها)\s*\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  for (const m of text.matchAll(proseNamedRe)) {
    const rawName = m[1].trim();
    if (/^[ةو]$/.test(rawName)) continue;
    const name = rawName === "ج" ? "جـ" : rawName === "ه" ? "هـ" : rawName;
    const x = Number.parseFloat(m[2]);
    const y = Number.parseFloat(m[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const coordKey = `${x},${y}`;
    if (!seenCoords.has(coordKey)) {
      seenCoords.add(coordKey);
      points.push({ name, x, y });
    }
  }

  for (const m of text.matchAll(/\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g)) {
    const x = Number.parseFloat(m[1]);
    const y = Number.parseFloat(m[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const coordKey = `${x},${y}`;
    if (!seenCoords.has(coordKey)) {
      seenCoords.add(coordKey);
      points.push({ name: "", x, y });
    }
  }
  return points;
}

function resolvePolygonCycle(points: readonly ParsedCoordinatePoint[]): ParsedCoordinatePoint[] {
  if (points.length <= 3) return [...points];
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  // نحتفظ بالترتيب الأصلي إذا كان بسيطاً غير متقاطع، وإلا نرتب بالزاوية حول المركز
  const cross = (a: ParsedCoordinatePoint, b: ParsedCoordinatePoint, c: ParsedCoordinatePoint) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const segsIntersect = (p1: ParsedCoordinatePoint, p2: ParsedCoordinatePoint, q1: ParsedCoordinatePoint, q2: ParsedCoordinatePoint) => {
    const d1 = cross(q1, q2, p1);
    const d2 = cross(q1, q2, p2);
    const d3 = cross(p1, p2, q1);
    const d4 = cross(p1, p2, q2);
    return d1 * d2 < -1e-6 && d3 * d4 < -1e-6;
  };
  let selfIntersects = false;
  for (let i = 0; i < points.length; i += 1) {
    const a1 = points[i];
    const a2 = points[(i + 1) % points.length];
    for (let j = i + 2; j < points.length; j += 1) {
      if (i === 0 && j === points.length - 1) continue;
      if (segsIntersect(a1, a2, points[j], points[(j + 1) % points.length])) {
        selfIntersects = true;
        break;
      }
    }
    if (selfIntersects) break;
  }
  if (!selfIntersects) return [...points];
  return [...points].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
}

/**
 * بناء شكل هندسي للمستوى الإحداثي يوقع النقاط بإحداثياتها الرياضية الحقيقية ويربط بينها.
 */
export function buildCoordinatePlanePolygonFigure(
  opts: CoordinatePlanePolygonOptions
): CanonicalGeometryFigureIR | undefined {
  const notation = opts.notationLanguage || "arabic";
  const desc = opts.description || "";
  const { givensPart } = splitGivensAndAskedTail(desc);
  // نستبعد أي إحداثيات واردة حصراً في ذيل الجواب حتى لا يتسرب الحل
  const givensPts = extractCoordinatePointsIncludingUnnamed(givensPart);
  const points = givensPts.length > 0 ? givensPts : extractCoordinatePointsIncludingUnnamed(desc);
  if (points.length === 0) return undefined;

  const isCircleDiameter =
    /دائرة/i.test(desc) && /قطر/i.test(desc) && points.length >= 2;
  const isQuadFamily = /متوازي\s*(?:ال)?أضلاع|مستطيل|مربع|معين|شبه\s*منحرف|شكل\s*رباعي/i.test(desc);
  const isTriangle = /مثلث|Δ/i.test(desc);
  const isMissingFourthVertex = isQuadFamily && points.length === 3 && /الرأس\s*(?:الرابع|الثالث|[A-Zأ-ي])|إحداثي(?:ي|ا)?\s*الرأس/i.test(desc);
  const isPointOnlyPrompt =
    !isCircleDiameter &&
    !isQuadFamily &&
    !isTriangle &&
    !/مضلع|قطعة\s*مستقيمة|ارسم\s*الشكل/i.test(desc) &&
    /الربع|محور|نقط(?:ة|تان|ه)|نقاط/i.test(desc);

  const orderedPoints =
    !isPointOnlyPrompt && !isMissingFourthVertex && points.length >= 3
      ? resolvePolygonCycle(points)
      : points;

  const allNonNegative = orderedPoints.every((p) => p.x >= 0 && p.y >= 0);
  const explicitFourQuad = /الأرباع|ربع\s*(?:أول|ثان|ثالث|رابع)|سالب|محور\s*(?:x|y|السينات|الصادات)/i.test(desc);
  const quadrantMode: "first_quadrant" | "four_quadrant" =
    !allNonNegative || explicitFourQuad ? "four_quadrant" : "first_quadrant";

  let maxX = Math.max(...orderedPoints.map((p) => p.x), quadrantMode === "first_quadrant" ? 5 : 4);
  let maxY = Math.max(...orderedPoints.map((p) => p.y), quadrantMode === "first_quadrant" ? 5 : 4);
  let minX = quadrantMode === "first_quadrant" ? 0 : Math.min(-4, ...orderedPoints.map((p) => p.x));
  let minY = quadrantMode === "first_quadrant" ? 0 : Math.min(-4, ...orderedPoints.map((p) => p.y));

  if (isCircleDiameter) {
    const cx = (orderedPoints[0].x + orderedPoints[1].x) / 2;
    const cy = (orderedPoints[0].y + orderedPoints[1].y) / 2;
    const r = Math.hypot(orderedPoints[1].x - orderedPoints[0].x, orderedPoints[1].y - orderedPoints[0].y) / 2;
    minX = Math.min(minX, cx - r);
    maxX = Math.max(maxX, cx + r);
    minY = Math.min(minY, cy - r);
    maxY = Math.max(maxY, cy + r);
  }

  const xRange: readonly [number, number] = [
    quadrantMode === "first_quadrant" ? 0 : Math.floor(minX - 1),
    Math.ceil(maxX + 1.5),
  ];
  const yRange: readonly [number, number] = [
    quadrantMode === "first_quadrant" ? 0 : Math.floor(minY - 1),
    Math.ceil(maxY + 1.5),
  ];

  const plottedVertices: CanonicalVertexNode[] = orderedPoints.map((pt, idx) => {
    const usesArabicName = /^[\u0621-\u064A]/.test(pt.name);
    const displayName = pt.name
      ? usesArabicName
        ? localizeGeometricVertexLabelSSOT(pt.name, notation)
        : pt.name
      : "";
    return {
      id: `${opts.figureId}_pt_${idx}`,
      label: displayName ? `${displayName}(${pt.x}, ${pt.y})` : `(${pt.x}, ${pt.y})`,
      position: { x: pt.x, y: pt.y },
    };
  });

  const wantsFractionTicks = /كسور|أنصاف|أرباع/.test(desc);
  const hasQuarterFrac =
    orderedPoints.some((p) => Math.abs(p.x * 4 - Math.round(p.x * 4)) < 1e-6 && Math.abs(p.x * 2 - Math.round(p.x * 2)) > 1e-4) ||
    orderedPoints.some((p) => Math.abs(p.y * 4 - Math.round(p.y * 4)) < 1e-6 && Math.abs(p.y * 2 - Math.round(p.y * 2)) > 1e-4);
  const hasHalfFrac =
    !hasQuarterFrac &&
    (orderedPoints.some((p) => Math.abs(p.x * 2 - Math.round(p.x * 2)) < 1e-6 && Math.abs(p.x - Math.round(p.x)) > 1e-4) ||
      orderedPoints.some((p) => Math.abs(p.y * 2 - Math.round(p.y * 2)) < 1e-6 && Math.abs(p.y - Math.round(p.y)) > 1e-4));
  const gridStep = hasQuarterFrac ? 0.25 : hasHalfFrac ? 0.5 : undefined;
  const minorSubdivisions = hasQuarterFrac ? 4 : hasHalfFrac ? 2 : undefined;

  const feet: CanonicalVertexNode[] = [];
  const segments: CanonicalSegmentNode[] = [];
  const circles: { id: string; centerVertexId: string; radius: number }[] = [];

  // مساقط منقطة فقط إذا كان هناك نقطة أو نقطتان في سؤال محاور/تعيين
  if (orderedPoints.length <= 2 && !isCircleDiameter) {
    plottedVertices.forEach((pv, i) => {
      const p = orderedPoints[i];
      if (Math.abs(p.y) > 1e-6) {
        const fx: CanonicalVertexNode = { id: `${opts.figureId}_fx_${i}`, label: "", hideVertexDot: true, position: { x: p.x, y: 0 } };
        feet.push(fx);
        segments.push({ id: `${opts.figureId}_dx_${i}`, fromVertexId: pv.id, toVertexId: fx.id, strokeStyle: "dashed" });
      }
      if (Math.abs(p.x) > 1e-6) {
        const fy: CanonicalVertexNode = { id: `${opts.figureId}_fy_${i}`, label: "", hideVertexDot: true, position: { x: 0, y: p.y } };
        feet.push(fy);
        segments.push({ id: `${opts.figureId}_dy_${i}`, fromVertexId: pv.id, toVertexId: fy.id, strokeStyle: "dashed" });
      }
    });
  }

  let polygons: readonly (readonly string[])[] = [];
  let shadedRegions: CanonicalGeometryFigureIR["shadedRegions"];

  if (isCircleDiameter) {
    const p1 = orderedPoints[0];
    const p2 = orderedPoints[1];
    const cx = (p1.x + p2.x) / 2;
    const cy = (p1.y + p2.y) / 2;
    const radius = Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2;
    const centerNode: CanonicalVertexNode = {
      id: `${opts.figureId}_center`,
      label: `${notation === "arabic" ? "م" : "M"}(؟, ؟)`,
      labelKind: "unknown",
      position: { x: cx, y: cy },
    };
    feet.push(centerNode);
    segments.push({ id: `${opts.figureId}_diam`, fromVertexId: plottedVertices[0].id, toVertexId: plottedVertices[1].id, strokeStyle: "solid" });
    circles.push({ id: `${opts.figureId}_circle`, centerVertexId: centerNode.id, radius });
  } else if (!isPointOnlyPrompt) {
    const baseGroup = plottedVertices.filter((_, idx) => !/['′]$/.test(orderedPoints[idx].name));
    const imageGroup = plottedVertices.filter((_, idx) => /['′]$/.test(orderedPoints[idx].name));
    const splitTransformGroups = baseGroup.length >= 2 && imageGroup.length >= 2;

    const connectGroup = (group: CanonicalVertexNode[], prefix: string, strokeStyle: "solid" | "dashed", closeCycle: boolean) => {
      if (group.length === 2) {
        segments.push({ id: `${opts.figureId}_${prefix}_0_1`, fromVertexId: group[0].id, toVertexId: group[1].id, strokeStyle });
      } else if (group.length >= 3) {
        const limit = closeCycle ? group.length : group.length - 1;
        for (let i = 0; i < limit; i += 1) {
          const next = (i + 1) % group.length;
          segments.push({ id: `${opts.figureId}_${prefix}_${i}`, fromVertexId: group[i].id, toVertexId: group[next].id, strokeStyle });
        }
      }
    };

    if (isMissingFourthVertex) {
      connectGroup(plottedVertices, "open", "solid", false);
      segments.push({ id: `${opts.figureId}_diag_02`, fromVertexId: plottedVertices[0].id, toVertexId: plottedVertices[2].id, strokeStyle: "dashed" });
    } else if (splitTransformGroups) {
      connectGroup(baseGroup, "base", "solid", true);
      connectGroup(imageGroup, "img", "dashed", true);
      polygons = [
        ...(baseGroup.length >= 3 ? [baseGroup.map((v) => v.id)] : []),
        ...(imageGroup.length >= 3 ? [imageGroup.map((v) => v.id)] : []),
      ];
      shadedRegions = [
        ...(baseGroup.length >= 3 ? [{ id: `${opts.figureId}_shade_base`, vertexIds: baseGroup.map((v) => v.id), fillColorHex: "#2563EB", fillOpacity: 0.1 }] : []),
        ...(imageGroup.length >= 3 ? [{ id: `${opts.figureId}_shade_img`, vertexIds: imageGroup.map((v) => v.id), fillColorHex: "#0D9488", fillOpacity: 0.12 }] : []),
      ];
    } else {
      connectGroup(plottedVertices, "edge", "solid", true);
      if (plottedVertices.length >= 3) {
        polygons = [plottedVertices.map((v) => v.id)];
        if (plottedVertices.length === 4 && /قطر|قطري|قطريه|تقاطع\s*القطرين/i.test(desc)) {
          segments.push(
            { id: `${opts.figureId}_diag1`, fromVertexId: plottedVertices[0].id, toVertexId: plottedVertices[2].id, strokeStyle: "dashed" },
            { id: `${opts.figureId}_diag2`, fromVertexId: plottedVertices[1].id, toVertexId: plottedVertices[3].id, strokeStyle: "dashed" }
          );
        }
      }
    }
  }

  return {
    figureId: opts.figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: `التمثيل البياني في المستوى الإحداثي للنقاط ${orderedPoints.map((p) => `${p.name}(${p.x}, ${p.y})`).join("، ")}`,
    notationLanguage: notation,
    coordinateGrid: {
      enabled: true,
      quadrantMode,
      xRange,
      yRange,
      ...(gridStep ? { step: gridStep } : {}),
      ...(minorSubdivisions ? { minorSubdivisions } : {}),
      tickFormat: wantsFractionTicks ? "fraction" : "decimal",
      showGridLines: true,
      showAxesArrows: true,
      showTickNumbers: true,
    },
    vertices: [...plottedVertices, ...feet],
    segments,
    angles: [],
    ...(circles.length > 0 ? { circles } : {}),
    polygons,
    ...(shadedRegions && shadedRegions.length > 0 ? { shadedRegions } : {}),
  };
}
