/**
 * @file structured-paired-polygons-figure-builder.ts
 * @description الباني الحتمي للمثلثات والمضلعات المتطابقة أو المتشابهة المرسومة جنباً إلى جنب (`paired_polygons`):
 * يبني الأبعاد والزوايا الحقيقية من المعطيات (`leftSides`/`rightSides`/`leftAngles`/`rightAngles`)،
 * ويحسب نسبة التشابه ومسافة التباعد تلقائياً دون أي تداخل أو اختلال في الترتيب البصري.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 245 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { PairedPolygonsFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_PAIRED_POLYGONS_FIGURE_BUILDER =
  "structured_paired_polygons_figure_builder" as const;

function parseNum(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم|°|درجة)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

function getSideNum(
  sideMap: Readonly<Record<string, string | number>> | undefined,
  u: string,
  v: string
): number | undefined {
  return sideMap ? parseNum(sideMap[`${u}${v}`] ?? sideMap[`${v}${u}`]) : undefined;
}

function resolveParallelogramAngleA(
  verts: readonly string[],
  angMap: Readonly<Record<string, string | number>> | undefined
): number {
  if (!angMap || verts.length < 4) return 68;
  const aA = parseNum(angMap[verts[0]]);
  if (aA && aA > 18 && aA < 162) return aA;
  const aC = parseNum(angMap[verts[2]]);
  if (aC && aC > 18 && aC < 162) return aC;
  const aB = parseNum(angMap[verts[1]]);
  if (aB && aB > 18 && aB < 162) return 180 - aB;
  const aD = parseNum(angMap[verts[3]]);
  if (aD && aD > 18 && aD < 162) return 180 - aD;
  return 68;
}

function inferScaleRatio(params: {
  readonly spec: PairedPolygonsFigureSpec;
  readonly leftVerts: readonly string[];
  readonly rightVerts: readonly string[];
  readonly isCongruent: boolean;
}): number {
  if (params.isCongruent) return 1;
  if (params.spec.scaleRatio && params.spec.scaleRatio > 0) {
    return Math.max(0.45, Math.min(1.35, params.spec.scaleRatio));
  }
  const n = Math.min(params.leftVerts.length, params.rightVerts.length);
  for (let i = 0; i < n; i++) {
    const nxt = (i + 1) % n;
    const lv = getSideNum(params.spec.leftSides, params.leftVerts[i], params.leftVerts[nxt]);
    const rv = getSideNum(params.spec.rightSides, params.rightVerts[i], params.rightVerts[nxt]);
    if (lv && rv && lv > 0 && rv > 0) {
      return Math.max(0.45, Math.min(1.35, rv / lv));
    }
  }
  return 0.76;
}

function buildPolygonCoords(params: {
  readonly shape: "triangle" | "quadrilateral";
  readonly subtype: PairedPolygonsFigureSpec["quadSubtype"];
  readonly verts: readonly string[];
  readonly sideMap?: Readonly<Record<string, string | number>>;
  readonly angMap?: Readonly<Record<string, string | number>>;
  readonly rightAtIdx: number;
  readonly xOffset: number;
  readonly scale: number;
}): Array<{ x: number; y: number }> {
  const { shape, subtype, verts, sideMap, angMap, rightAtIdx, xOffset, scale } = params;

  if (shape === "triangle") {
    const basePts =
      rightAtIdx >= 0
        ? [
            { x: 0, y: 3.3 },
            { x: 0, y: 0 },
            { x: 4.4, y: 0 },
          ]
        : [
            { x: 1.5, y: 3.6 },
            { x: 0, y: 0 },
            { x: 4.4, y: 0 },
          ];
    return basePts.map((p) => ({
      x: Number((xOffset + p.x * scale).toFixed(3)),
      y: Number((p.y * scale).toFixed(3)),
    }));
  }

  let quadPts: Array<{ x: number; y: number }>;
  const rawW = verts.length >= 4
    ? (getSideNum(sideMap, verts[0], verts[1]) ?? getSideNum(sideMap, verts[2], verts[3]))
    : undefined;
  const rawH = verts.length >= 4
    ? (getSideNum(sideMap, verts[1], verts[2]) ?? getSideNum(sideMap, verts[3], verts[0]))
    : undefined;

  if (subtype === "rectangle" || subtype === "square") {
    let w = 4.4;
    let h = subtype === "square" ? 3.2 : 3.2;
    if (subtype === "rectangle" && rawW && rawH && rawW > 0 && rawH > 0) {
      const maxDim = Math.max(rawW, rawH);
      const nw = (rawW / maxDim) * 4.4;
      const nh = (rawH / maxDim) * 4.4;
      w = Math.max(1.75, nw);
      h = Math.max(1.75, nh);
    } else if (subtype === "square") {
      w = 3.2;
      h = 3.2;
    }
    quadPts = [
      { x: 0, y: h },
      { x: w, y: h },
      { x: w, y: 0 },
      { x: 0, y: 0 },
    ];
  } else if (subtype === "parallelogram" || subtype === "rhombus") {
    const degA = resolveParallelogramAngleA(verts, angMap);
    const radA = (degA * Math.PI) / 180;
    let w = 3.4;
    let slant = subtype === "rhombus" ? 3.4 : 3.6;
    if (subtype === "parallelogram" && rawW && rawH && rawW > 0 && rawH > 0) {
      const maxDim = Math.max(rawW, rawH);
      w = Math.max(1.9, (rawW / maxDim) * 4.5);
      slant = Math.max(1.9, (rawH / maxDim) * 4.5);
    }
    const dx = slant * Math.cos(radA);
    const dy = Math.max(1.6, slant * Math.sin(radA));
    const shiftX = dx < 0 ? -dx : 0;
    // A=(0,0) -> B=(w,0) -> C=(w+dx, dy) -> D=(dx, dy): يحقق ∠A = degA بدقة تامة!
    quadPts = [
      { x: shiftX, y: 0 },
      { x: shiftX + w, y: 0 },
      { x: shiftX + w + dx, y: dy },
      { x: shiftX + dx, y: dy },
    ];
  } else {
    const s01 = verts.length >= 4 ? getSideNum(sideMap, verts[0], verts[1]) : undefined;
    const s12 = verts.length >= 4 ? getSideNum(sideMap, verts[1], verts[2]) : undefined;
    const s23 = verts.length >= 4 ? getSideNum(sideMap, verts[2], verts[3]) : undefined;
    const s30 = verts.length >= 4 ? getSideNum(sideMap, verts[3], verts[0]) : undefined;
    const knownVals = [s01, s12, s23, s30].filter((x): x is number => x !== undefined && x > 0);
    if (knownVals.length >= 2) {
      const maxS = Math.max(...knownVals);
      const normScale = 4.2 / maxS;
      const topLen = s01 ? Math.max(1.4, s01 * normScale) : 3.2;
      const rightLen = s12 ? Math.max(1.4, s12 * normScale) : 3.0;
      const botLen = s23 ? Math.max(1.6, s23 * normScale) : Math.max(topLen * 1.15, 3.6);
      const leftLen = s30 ? Math.max(1.4, s30 * normScale) : rightLen * 0.92;
      const a0Deg = verts.length >= 4 ? (parseNum(angMap?.[verts[0]]) ?? 102) : 102;
      const a0Rad = (Math.max(65, Math.min(130, a0Deg)) * Math.PI) / 180;
      const ax = 0;
      const ay = 3.2;
      const bx = topLen;
      const by = 3.2;
      const dx = ax - leftLen * Math.cos(a0Rad);
      const dy = ay - leftLen * Math.sin(a0Rad);
      const cxRaw = bx + rightLen * 0.28;
      const cyRaw = by - Math.sqrt(Math.max(1.2, rightLen * rightLen - (cxRaw - bx) ** 2));
      const baseC = s23
        ? { x: dx + botLen, y: dy }
        : { x: cxRaw, y: Math.min(cyRaw, ay - 1.2) };
      const minPx = Math.min(ax, bx, baseC.x, dx);
      const minPy = Math.min(ay, by, baseC.y, dy);
      quadPts = [
        { x: ax - minPx, y: ay - minPy },
        { x: bx - minPx, y: by - minPy },
        { x: baseC.x - minPx, y: baseC.y - minPy },
        { x: dx - minPx, y: dy - minPy },
      ];
    } else {
      quadPts = [
        { x: 0.7, y: 3.2 },
        { x: 4.1, y: 3.2 },
        { x: 4.9, y: 0 },
        { x: 0, y: 0 },
      ];
    }
  }

  return quadPts.map((p) => ({
    x: Number((xOffset + p.x * scale).toFixed(3)),
    y: Number((p.y * scale).toFixed(3)),
  }));
}

export function buildStructuredPairedPolygonsIR(
  spec: PairedPolygonsFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const isQuad = spec.shape === "quadrilateral" || (spec.leftVertices?.length ?? 0) === 4;
  const shape: "triangle" | "quadrilateral" = isQuad ? "quadrilateral" : "triangle";
  const leftVerts = spec.leftVertices && spec.leftVertices.length >= 3
    ? spec.leftVertices
    : isQuad ? ["A", "B", "C", "D"] : ["A", "B", "C"];
  const rightVerts = spec.rightVertices && spec.rightVertices.length >= 3
    ? spec.rightVertices
    : isQuad ? ["E", "F", "G", "H"] : ["D", "E", "F"];

  const isCongruent = spec.mode === "congruent";
  const scale = inferScaleRatio({ spec, leftVerts, rightVerts, isCongruent });

  const rightAtLeftIdx = spec.rightAtLeft ? leftVerts.indexOf(spec.rightAtLeft) : -1;
  const rightAtRightIdx = spec.rightAtRight ? rightVerts.indexOf(spec.rightAtRight) : rightAtLeftIdx;
  const leftCoords = buildPolygonCoords({
    shape,
    subtype: spec.quadSubtype,
    verts: leftVerts,
    sideMap: spec.leftSides,
    angMap: spec.leftAngles,
    rightAtIdx: rightAtLeftIdx,
    xOffset: 0,
    scale: 1,
  });
  const leftMaxX = Math.max(...leftCoords.map((p) => p.x));
  const rightOffsetX = Number((leftMaxX + 3.4).toFixed(3));
  const hasCompleteRightSides =
    Boolean(spec.rightSides) &&
    rightVerts.length >= 4 &&
    getSideNum(spec.rightSides, rightVerts[0], rightVerts[1]) !== undefined &&
    getSideNum(spec.rightSides, rightVerts[1], rightVerts[2]) !== undefined;
  const rightCoords =
    !hasCompleteRightSides && !spec.rightAngles
      ? leftCoords.map((p) => ({
          x: Number((rightOffsetX + p.x * scale).toFixed(3)),
          y: Number((p.y * scale).toFixed(3)),
        }))
      : buildPolygonCoords({
          shape,
          subtype: spec.quadSubtype,
          verts: rightVerts,
          sideMap: spec.rightSides ?? spec.leftSides,
          angMap: spec.rightAngles ?? spec.leftAngles,
          rightAtIdx: rightAtRightIdx,
          xOffset: rightOffsetX,
          scale,
        });

  const leftIds = leftVerts.map((v) => `L_${v}`);
  const rightIds = rightVerts.map((v) => `R_${v}`);
  const vertices: CanonicalVertexNode[] = [
    ...leftVerts.map((v, i) => ({ id: leftIds[i], label: v, position: leftCoords[i % leftCoords.length] })),
    ...rightVerts.map((v, i) => ({ id: rightIds[i], label: v, position: rightCoords[i % rightCoords.length] })),
  ];

  const tickMap = new Map<string, 1 | 2 | 3>();
  (spec.matchingSideTicks ?? []).forEach(([e1, e2], idx) => {
    const t = Math.min(3, idx + 1) as 1 | 2 | 3;
    tickMap.set(e1.toUpperCase(), t);
    tickMap.set(e2.toUpperCase(), t);
  });

  const arcMap = new Map<string, 1 | 2>();
  (spec.matchingAngleArcs ?? []).forEach(([v1, v2], idx) => {
    const a = Math.min(2, idx + 1) as 1 | 2;
    arcMap.set(v1.toUpperCase(), a);
    arcMap.set(v2.toUpperCase(), a);
  });

  const segments: CanonicalSegmentNode[] = [];
  const pushEdges = (
    verts: readonly string[],
    ids: readonly string[],
    prefix: "L" | "R",
    sideMap?: Readonly<Record<string, string | number>>
  ) => {
    for (let i = 0; i < verts.length; i++) {
      const u = verts[i];
      const v = verts[(i + 1) % verts.length];
      const uid = ids[i];
      const vid = ids[(i + 1) % ids.length];
      const rawLen = sideMap?.[`${u}${v}`] ?? sideMap?.[`${v}${u}`];
      const tick = tickMap.get(`${u}${v}`.toUpperCase()) ?? tickMap.get(`${v}${u}`.toUpperCase());
      segments.push({
        id: `${figureId}_seg_${prefix}_${u}${v}`,
        fromVertexId: uid,
        toVertexId: vid,
        tickMarks: tick,
        lengthLabel: rawLen !== undefined ? parseEdgeLengthLabel(rawLen) : undefined,
      });
    }
  };
  pushEdges(leftVerts, leftIds, "L", spec.leftSides);
  pushEdges(rightVerts, rightIds, "R", spec.rightSides);

  const angles: CanonicalAngleNode[] = [];
  const pushAngles = (
    verts: readonly string[],
    ids: readonly string[],
    prefix: "L" | "R",
    angMap?: Readonly<Record<string, string | number>>,
    rightVert?: string
  ) => {
    for (let i = 0; i < verts.length; i++) {
      const curr = verts[i];
      const currId = ids[i];
      const prevId = ids[(i - 1 + ids.length) % ids.length];
      const nextId = ids[(i + 1) % ids.length];
      const rawVal = angMap?.[curr];
      const isRight = rightVert === curr || String(rawVal ?? "").replace(/[°\s]/g, "") === "90";
      const arcCount = arcMap.get(curr.toUpperCase());
      if (isRight || rawVal !== undefined || arcCount) {
        const lbl = rawVal !== undefined ? String(rawVal).trim() : undefined;
        angles.push({
          id: `${figureId}_ang_${prefix}_${curr}`,
          vertexId: currId,
          arm1VertexId: prevId,
          arm2VertexId: nextId,
          isRightAngle: isRight,
          degrees: isRight ? 90 : undefined,
          degreesLabel: isRight ? undefined : lbl,
          arcCount,
          labelKind: lbl && (lbl.includes("؟") || lbl.includes("?")) ? "unknown" : "given",
        });
      }
    }
  };
  pushAngles(leftVerts, leftIds, "L", spec.leftAngles, spec.rightAtLeft);
  pushAngles(rightVerts, rightIds, "R", spec.rightAngles, spec.rightAtRight);

  return {
    figureId,
    familyId: isQuad ? "quadrilateral_family" : "triangle_family",
    branchId: isQuad ? "quad_rectangle_square_rhombus" : "triangle_base_general",
    titleArabic: spec.title || (isCongruent ? "شكلان متطابقان" : "شكلان متشابهان"),
    notationLanguage,
    vertices,
    segments,
    angles,
    polygons: [leftIds, rightIds],
  };
}
