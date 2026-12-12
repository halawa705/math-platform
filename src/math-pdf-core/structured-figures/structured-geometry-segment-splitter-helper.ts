/**
 * @file structured-geometry-segment-splitter-helper.ts
 * @description مساعد ذري مشترك لتقسيم القطع والأضلاع المتسامتة وإسناد التسميات وعلامات التساوي والتوازي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { CanonicalSegmentNode, Point2DCoordinate } from "../ssot/geometry-archetype-ssot";

export const MODULE_ID_STRUCTURED_GEOMETRY_SEGMENT_SPLITTER_HELPER =
  "structured_geometry_segment_splitter_helper" as const;

export const geomPairKey = (a: string, b: string): string =>
  [a.toUpperCase(), b.toUpperCase()].sort().join("|");

const EXPLICIT_LENGTH_UNIT_RE = /(?:سم|سنتيمتر|متر|مم|ملم|كم|cm|mm|km|\d\s*م(?:\s|$|،|\.))$/i;
const PROMPT_HAS_LENGTH_UNIT_RE = /(?:سم|سنتيمتر|متر|مم|ملم|كم|cm|mm|km|\d\s*م(?:\s|$|،|\.))(?=$|\s|،|\.|²|³)/i;
const SYMBOLIC_OR_UNKNOWN_LEN_RE = /[a-zA-Z\u0621-\u064A√؟?]/;

export function resolveSideDefaultUnit(params: {
  readonly value: string;
  readonly explicitUnit?: string;
  readonly contextPromptArabic?: string;
}): string | undefined {
  if (params.explicitUnit) return params.explicitUnit;
  const trimmed = params.value.trim();
  if (!trimmed || EXPLICIT_LENGTH_UNIT_RE.test(trimmed) || SYMBOLIC_OR_UNKNOWN_LEN_RE.test(trimmed)) {
    return undefined;
  }
  if (params.contextPromptArabic !== undefined && !PROMPT_HAS_LENGTH_UNIT_RE.test(params.contextPromptArabic)) {
    return undefined;
  }
  return "سم";
}

export function parseEdgeLengthLabel(
  raw: number | string | undefined
): { value: string; unit?: string; labelKind: "given" | "unknown" } | undefined {
  if (raw === undefined) return undefined;
  const s = String(raw).trim();
  if (!s) return undefined;
  const unitM = s.match(/(سم²|سم|م|مم|كم)\s*$/);
  const unit = unitM ? unitM[1] : undefined;
  const value = unit ? s.slice(0, unitM!.index).trim() : s;
  const isUnknown = value.includes("؟") || value.includes("?");
  return { value, ...(unit && !isUnknown ? { unit } : {}), labelKind: isUnknown ? "unknown" : "given" };
}

export function splitCollinearSegmentsByWantedEdges(params: {
  readonly figureId: string;
  readonly prefix: string;
  readonly segments: CanonicalSegmentNode[];
  readonly posMap: ReadonlyMap<string, Point2DCoordinate>;
  readonly wantedEdges: ReadonlySet<string>;
}): void {
  const { figureId, prefix, segments, posMap, wantedEdges } = params;
  const hasSeg = (a: string, b: string) =>
    segments.some((s) => geomPairKey(s.fromVertexId, s.toVertexId) === geomPairKey(a, b));

  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    const p1 = posMap.get(seg.fromVertexId);
    const p2 = posMap.get(seg.toVertexId);
    if (!p1 || !p2) continue;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const fullLen = Math.hypot(dx, dy) || 1;
    const onLine = Array.from(posMap.entries())
      .filter(([id, p]) => {
        if (id === seg.fromVertexId || id === seg.toVertexId) return false;
        const d1 = Math.hypot(p.x - p1.x, p.y - p1.y);
        const cross = Math.abs((p.x - p1.x) * dy - (p.y - p1.y) * dx) / (fullLen * Math.max(d1, 1e-4));
        const t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / (fullLen * fullLen);
        return cross < 0.015 && t > 0.02 && t < 0.98;
      })
      .map(([id, p]) => ({ id, t: ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / (fullLen * fullLen) }))
      .sort((a, b) => a.t - b.t);

    if (onLine.length === 0) continue;
    const chain = [seg.fromVertexId, ...onLine.map((o) => o.id), seg.toVertexId];
    if (!chain.slice(0, -1).some((u, idx) => wantedEdges.has(geomPairKey(u, chain[idx + 1])))) continue;
    if (!seg.lengthLabel) segments.splice(i, 1);
    for (let k = 0; k < chain.length - 1; k++) {
      const a = chain[k];
      const b = chain[k + 1];
      if (!hasSeg(a, b)) {
        segments.push({
          id: `${figureId}_${prefix}_${a}${b}_${segments.length}`,
          fromVertexId: a,
          toVertexId: b,
          strokeStyle: seg.strokeStyle,
          parallelArrows: seg.parallelArrows,
        });
      }
    }
  }
}

export function annotateSegmentsTicksParallelAndLabels(params: {
  readonly segments: CanonicalSegmentNode[];
  readonly sides?: Readonly<Record<string, number | string>>;
  readonly equalSegmentGroups?: readonly (readonly string[])[];
  readonly parallelGroups?: readonly (readonly [string, string])[];
  readonly asked?: string;
}): void {
  const { segments, sides, equalSegmentGroups, parallelGroups, asked } = params;
  const tickByPair = new Map<string, 1 | 2 | 3>();
  (equalSegmentGroups ?? []).forEach((grp, idx) => {
    const t = Math.min(3, idx + 1) as 1 | 2 | 3;
    for (const e of grp) if (e.length === 2) tickByPair.set(geomPairKey(e[0], e[1]), t);
  });
  const parallelSet = new Set((parallelGroups ?? []).map(([a, b]) => geomPairKey(a, b)));
  const singleAsked = asked && !/[،+,]/.test(asked) ? asked.match(/\b([A-Za-z]{2})\s*=\s*؟/)?.[1] : undefined;
  const askedPair = singleAsked ? geomPairKey(singleAsked[0], singleAsked[1]) : null;

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const pk = geomPairKey(s.fromVertexId, s.toVertexId);
    const rawVal = sides ? (sides[`${s.fromVertexId}${s.toVertexId}`] ?? sides[`${s.toVertexId}${s.fromVertexId}`]) : undefined;
    const lbl = parseEdgeLengthLabel(rawVal);
    segments[i] = {
      ...s,
      ...(tickByPair.has(pk) && !s.tickMarks ? { tickMarks: tickByPair.get(pk) } : {}),
      ...(parallelSet.has(pk) && !s.parallelArrows ? { parallelArrows: 1 } : {}),
      ...(lbl && !s.lengthLabel ? { lengthLabel: lbl } : !s.lengthLabel && askedPair === pk ? { lengthLabel: { value: "؟", labelKind: "unknown" } } : {}),
    };
  }
}
