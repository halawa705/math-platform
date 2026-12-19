/**
 * @file cartesian-graph-prompt-triangle-enricher.ts
 * @description إثراء تلقائي لرسوم المستوى الإحداثي المهيكلة (`cartesian_graph`) باستنتاج نقاط التقاطع
 * ورأس المنحنى ونقطة الأصل والمثلث المذكور في نص السؤال ورسمه دون تسريب الإحداثيات المجهولة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type {
  CartesianGraphSpec,
  GraphPointSpec,
  GraphPolygonSpec,
} from "../ssot/cartesian-graph-spec-ssot";

export const MODULE_ID_CARTESIAN_GRAPH_PROMPT_TRIANGLE_ENRICHER =
  "cartesian_graph_prompt_triangle_enricher" as const;

interface PointXY {
  readonly x: number;
  readonly y: number;
}

const EPS = 1e-4;

function normalizePromptForGraphParsing(raw: string): string {
  return raw
    .replace(/\\overline\{([^}]+)\}/g, "$1")
    .replace(/\\(?:triangle|bigtriangleup)/g, "△")
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, " ")
    .replace(/\\(?:quad|qquad|,|;)/g, " ")
    .replace(/[،]/g, "، ")
    .replace(/\s+/g, " ")
    .trim();
}

function samePoint(a: PointXY, b: PointXY): boolean {
  return Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) < EPS;
}

function triangleAreaDouble(a: PointXY, b: PointXY, c: PointXY): number {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
}

function isLetterUsedInCoord(bound: Map<string, PointXY>, pt: PointXY): boolean {
  for (const val of bound.values()) {
    if (samePoint(val, pt)) return true;
  }
  return false;
}

function extractMentionedTriangles(prompt: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const re = /(?:△|المثلث|مثلث)\s*([A-Z]{3})\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(prompt)) !== null) {
    const tri = m[1];
    const key = tri.split("").sort().join("");
    if (!seen.has(key)) {
      seen.add(key);
      result.push(tri);
    }
  }
  return result;
}

export function enrichCartesianGraphFromPrompt(
  graph: CartesianGraphSpec,
  contextPromptArabic?: string
): CartesianGraphSpec {
  if (!contextPromptArabic || graph.functions.length === 0) return graph;
  const hasExistingPoints = graph.points.length > 0;
  const hasExistingPolygons = (graph.polygons?.length ?? 0) > 0;
  if (hasExistingPoints && hasExistingPolygons) return graph;

  const prompt = normalizePromptForGraphParsing(contextPromptArabic);
  const quadFn = graph.functions.find((fn) => fn.kind === "quadratic" && Math.abs(fn.a) > 1e-9);
  const linFn = graph.functions.find((fn) => fn.kind === "linear" && Math.abs(fn.a) > 1e-9);
  if (!quadFn && !linFn) return graph;

  const origin: PointXY = { x: 0, y: 0 };
  let vertex: PointXY | undefined;
  let yIntercept: PointXY | undefined;
  let xLeft: PointXY | undefined;
  let xRight: PointXY | undefined;
  let xInterceptLinear: PointXY | undefined;

  if (quadFn) {
    const { a, b, c } = quadFn;
    const vx = -b / (2 * a);
    const vy = c - (b * b) / (4 * a);
    vertex = { x: Number(vx.toFixed(4)), y: Number(vy.toFixed(4)) };
    yIntercept = { x: 0, y: Number(c.toFixed(4)) };
    const disc = b * b - 4 * a * c;
    if (disc >= -1e-7) {
      const sq = Math.sqrt(Math.max(0, disc));
      const r1 = (-b - sq) / (2 * a);
      const r2 = (-b + sq) / (2 * a);
      xLeft = { x: Number(Math.min(r1, r2).toFixed(4)), y: 0 };
      xRight = { x: Number(Math.max(r1, r2).toFixed(4)), y: 0 };
    }
  } else if (linFn) {
    yIntercept = { x: 0, y: Number(linFn.b.toFixed(4)) };
    xInterceptLinear = { x: Number((-linFn.b / linFn.a).toFixed(4)), y: 0 };
  }

  const bound = new Map<string, PointXY>();
  const triangles = extractMentionedTriangles(prompt);
  const mentionedLetters = new Set<string>(triangles.flatMap((t) => t.split("")));

  // 1) Explicit prompt coordinates like A(6, 0)
  const explicitRe = /\b([A-Z])\s*\(\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  const maxSpanX = Math.max(8, Math.abs(graph.xMax - graph.xMin) * 1.6);
  const maxSpanY = Math.max(8, Math.abs(graph.yMax - graph.yMin) * 1.6);
  let em: RegExpExecArray | null;
  while ((em = explicitRe.exec(prompt)) !== null) {
    const label = em[1];
    const x = Number(em[2]);
    const y = Number(em[3]);
    if (
      Number.isFinite(x) &&
      Number.isFinite(y) &&
      x >= graph.xMin - maxSpanX &&
      x <= graph.xMax + maxSpanX &&
      y >= graph.yMin - maxSpanY &&
      y <= graph.yMax + maxSpanY
    ) {
      bound.set(label, { x, y });
    }
  }

  // 2) Origin binding
  const originMatch = prompt.match(/نقطة\s*الأصل\s*([A-Z])\b/);
  if (originMatch?.[1] && !bound.has(originMatch[1])) {
    bound.set(originMatch[1], origin);
  }
  const hasOriginSegment = /\bO[A-Z]\b|\b[A-Z]O\b/.test(prompt);
  if (!bound.has("O") && (mentionedLetters.has("O") || hasOriginSegment)) {
    bound.set("O", origin);
  }

  // 3) Vertex binding (quadratic)
  if (vertex) {
    const vertexMatch = prompt.match(
      /(?:رأس\s*المنحنى|رأسه|نقطة\s*الرأس|رأس\s*الدالة)\s*(?:هو|هي|النقطة)?\s*([A-Z])\b/
    );
    if (vertexMatch?.[1] && !bound.has(vertexMatch[1])) {
      bound.set(vertexMatch[1], vertex);
    }
    const hasVertexSegment = /\bV[A-Z]\b|\b[A-Z]V\b/.test(prompt);
    if (!bound.has("V") && (mentionedLetters.has("V") || hasVertexSegment)) {
      bound.set("V", vertex);
    }
  }

  // 4) Y-intercept binding
  if (yIntercept) {
    const yIntMatch = prompt.match(
      /(?:يقطع|تقطع|تقاطع(?:ه|ها)?)\s*(?:مع\s*)?محور\s*(?:y|الصادات|ص)\s*(?:في|عند)\s*(?:النقطة\s*)?([A-Z])\b/i
    );
    if (yIntMatch?.[1] && !bound.has(yIntMatch[1])) {
      bound.set(yIntMatch[1], yIntercept);
    }
  }

  // 5) Pair of X-intercepts (quadratic)
  if (xLeft && xRight && Math.abs(xRight.x - xLeft.x) > EPS) {
    const xPairMatch = prompt.match(
      /(?:يقطع|تقطع|تقاطع(?:ه|ها)?)\s*(?:مع\s*)?محور\s*(?:x|السينات|س)\s*(?:في|عند)\s*(?:النقطتين\s*)?([A-Z])\s*(?:و|،|,)\s*([A-Z])\b/i
    );
    if (xPairMatch?.[1] && xPairMatch?.[2] && xPairMatch[1] !== xPairMatch[2]) {
      const p1 = xPairMatch[1];
      const p2 = xPairMatch[2];
      const swapped =
        new RegExp(`${p1}\\s*(?:تقع\\s*)?(?:على\\s*)?يمين\\s*${p2}`).test(prompt) ||
        new RegExp(`${p2}\\s*(?:تقع\\s*)?(?:على\\s*)?يسار\\s*${p1}`).test(prompt);
      const firstPt = swapped ? xRight : xLeft;
      const secondPt = swapped ? xLeft : xRight;
      if (!bound.has(p1)) bound.set(p1, firstPt);
      if (!bound.has(p2)) bound.set(p2, secondPt);
    }
  }

  // 6) Single X-intercept binding
  const xSingleMatch = prompt.match(
    /(?:يقطع|تقطع)\s*(?:مع\s*)?محور\s*(?:x|السينات|س)\s*(?:في|عند)\s*(?:النقطة\s*)?([A-Z])\b(?!\s*(?:و|،|,)\s*[A-Z]\b)/i
  );
  if (xSingleMatch?.[1] && !bound.has(xSingleMatch[1])) {
    const target = linFn
      ? xInterceptLinear
      : xRight && !samePoint(xRight, origin)
        ? xRight
        : xLeft && !samePoint(xLeft, origin)
          ? xLeft
          : undefined;
    if (target) bound.set(xSingleMatch[1], target);
  }

  // 7) Triangle letter fallback for any still-unbound triangle vertices
  for (const tri of triangles) {
    const unbound = tri.split("").filter((ch) => !bound.has(ch));
    if (unbound.length === 0 || unbound.length > 3) continue;

    if (linFn) {
      const sorted = [...unbound].sort((a, b) => (a === "A" ? -1 : b === "A" ? 1 : a === "B" ? -1 : 1));
      for (const ch of sorted) {
        if (yIntercept && !isLetterUsedInCoord(bound, yIntercept)) bound.set(ch, yIntercept);
        else if (xInterceptLinear && !isLetterUsedInCoord(bound, xInterceptLinear)) bound.set(ch, xInterceptLinear);
        else if (!isLetterUsedInCoord(bound, origin)) bound.set(ch, origin);
      }
    } else if (quadFn) {
      const candidates: PointXY[] = [];
      if (xLeft && !isLetterUsedInCoord(bound, xLeft)) candidates.push(xLeft);
      if (xRight && !isLetterUsedInCoord(bound, xRight)) candidates.push(xRight);
      if (vertex && !isLetterUsedInCoord(bound, vertex)) candidates.push(vertex);
      if (yIntercept && !isLetterUsedInCoord(bound, yIntercept)) candidates.push(yIntercept);
      for (const ch of unbound) {
        const nextPt = candidates.shift();
        if (nextPt) bound.set(ch, nextPt);
      }
    }
  }

  if (bound.size === 0) return graph;

  // Merge points (preserve existing points, hide coordinates on synthesized landmarks)
  const mergedPoints: GraphPointSpec[] = [...graph.points];
  for (const [label, pt] of bound.entries()) {
    const alreadyExists = mergedPoints.some(
      (p) => p.label === label || samePoint(p, pt)
    );
    if (!alreadyExists) {
      mergedPoints.push({ x: pt.x, y: pt.y, label, style: "solid", hideCoordinates: true });
    }
  }

  // Merge shaded triangle polygons when not already supplied
  const mergedPolygons: GraphPolygonSpec[] = hasExistingPolygons ? [...(graph.polygons ?? [])] : [];
  if (!hasExistingPolygons) {
    for (const tri of triangles) {
      const [l1, l2, l3] = tri.split("");
      const p1 = bound.get(l1);
      const p2 = bound.get(l2);
      const p3 = bound.get(l3);
      if (p1 && p2 && p3 && triangleAreaDouble(p1, p2, p3) > EPS) {
        mergedPolygons.push({
          vertices: [
            { x: p1.x, y: p1.y, label: l1 },
            { x: p2.x, y: p2.y, label: l2 },
            { x: p3.x, y: p3.y, label: l3 },
          ],
          fillColor: "#0ea5e9",
          fillOpacity: 0.14,
          strokeColor: "#0369a1",
        });
      }
    }
  }

  // Expand viewport only if an added point lies outside current bounds
  let { xMin, xMax, yMin, yMax } = graph;
  for (const pt of mergedPoints) {
    if (pt.x < xMin) xMin = Math.floor(pt.x) - 1;
    if (pt.x > xMax) xMax = Math.ceil(pt.x) + 1;
    if (pt.y < yMin) yMin = Math.floor(pt.y) - 1;
    if (pt.y > yMax) yMax = Math.ceil(pt.y) + 1;
  }

  return {
    ...graph,
    xMin,
    xMax,
    yMin,
    yMax,
    points: mergedPoints,
    polygons: mergedPolygons.length > 0 ? mergedPolygons : graph.polygons,
  };
}
