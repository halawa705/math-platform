/**
 * @file structured-geometry-spec-normalizer.ts
 * @description مطبّع ذري لبطاقات الأشكال الهندسية المهيكلة القادمة من NotebookLM (`[شكل: {...}]`):
 * يرمم إحداثيات النقاط المحذوفة أثناء النسخ، ويدعم الإحداثيات النصية المحمية (`"A":"-3,0"`),
 * ويوحّد صيغ `geometry_scene` و`parallel_transversal` و`quadrilateral` و`triangle` و`polygon_regular`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_GEOMETRY_SPEC_NORMALIZER =
  "structured_geometry_spec_normalizer" as const;

export function repairStrippedGeometryPointFields(rawNormalized: string): {
  readonly repaired: string;
  readonly strippedPointsDetected: boolean;
} {
  const pointsKeyMatch = rawNormalized.match(/"points"\s*:\s*\{/);
  if (!pointsKeyMatch || pointsKeyMatch.index === undefined) {
    return { repaired: rawNormalized, strippedPointsDetected: false };
  }
  const openBraceIdx = rawNormalized.indexOf("{", pointsKeyMatch.index);
  if (openBraceIdx === -1) return { repaired: rawNormalized, strippedPointsDetected: false };

  let depth = 0;
  let inString = false;
  let escaped = false;
  let closeBraceIdx = -1;
  for (let i = openBraceIdx; i < rawNormalized.length; i++) {
    const ch = rawNormalized[i];
    if (escaped) { escaped = false; continue; }
    if (ch === "\\" && inString) { escaped = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) { closeBraceIdx = i; break; }
    }
  }
  if (closeBraceIdx === -1) return { repaired: rawNormalized, strippedPointsDetected: false };

  const block = rawNormalized.slice(openBraceIdx, closeBraceIdx + 1);
  let strippedPointsDetected = false;
  const fixedBlock = block.replace(/("(?:[^"\\]|\\.)+"\s*:\s*)(?=[},])/g, (_m, prefix: string) => {
    strippedPointsDetected = true;
    return `${prefix}null`;
  });

  if (!strippedPointsDetected) return { repaired: rawNormalized, strippedPointsDetected: false };
  return {
    repaired: `${rawNormalized.slice(0, openBraceIdx)}${fixedBlock}${rawNormalized.slice(closeBraceIdx + 1)}`,
    strippedPointsDetected: true,
  };
}

export function parsePointCoordFlexible(val: unknown): [number, number] | null {
  if (Array.isArray(val) && val.length >= 2) {
    const x = Number(toWesternNumeralsSSOT(String(val[0])).trim()), y = Number(toWesternNumeralsSSOT(String(val[1])).trim());
    return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
  }
  if (typeof val === "string") {
    const parts = toWesternNumeralsSSOT(val).replace(/[()\[\]\s]+/g, "").split(/[,،;]+/).filter(Boolean);
    if (parts.length === 2) {
      const x = Number(parts[0]), y = Number(parts[1]);
      return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
    }
  }
  if (val && typeof val === "object" && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    const x = Number(toWesternNumeralsSSOT(String(obj.x ?? "")).trim()), y = Number(toWesternNumeralsSSOT(String(obj.y ?? "")).trim());
    return obj.x !== undefined && obj.y !== undefined && Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
  }
  return null;
}

function normalizeSegmentList(raw: unknown): Record<string, unknown>[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Record<string, unknown>[] = [];
  for (const item of raw) {
    if (Array.isArray(item) && item.length >= 2) {
      const from = String(item[0] ?? "").trim();
      const to = String(item[1] ?? "").trim();
      if (from && to) {
        out.push({ from, to, ...(item[2] !== undefined ? { label: String(item[2]).trim() } : {}) });
      }
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const from = String(obj.from ?? "").trim();
      const to = String(obj.to ?? "").trim();
      if (from && to) out.push({ ...obj, from, to });
    }
  }
  return out;
}

function normalizeSceneAngles(raw: unknown): Record<string, unknown>[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Record<string, unknown>[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const a = item as Record<string, unknown>;
    const rays = Array.isArray(a.rays) ? a.rays : undefined;
    const arm1 = String(a.arm1 ?? rays?.[0] ?? "").trim();
    const arm2 = String(a.arm2 ?? rays?.[1] ?? "").trim();
    const vertex = String(a.vertex ?? "").trim();
    if (!vertex || !arm1 || !arm2) continue;
    const rawLabel = a.label !== undefined ? String(a.label).trim() : undefined;
    const isRight =
      Boolean(a.right) ||
      String(a.type ?? "").trim().toLowerCase() === "right" ||
      (rawLabel !== undefined && /^\s*90\s*(?:°|درجة)?\s*$/.test(toWesternNumeralsSSOT(rawLabel)));
    out.push({
      ...a,
      vertex,
      arm1,
      arm2,
      ...(isRight ? { right: true } : {}),
      label: isRight && (!rawLabel || /^\s*90\s*(?:°|درجة)?\s*$/.test(toWesternNumeralsSSOT(rawLabel))) ? undefined : rawLabel,
    });
  }
  return out;
}

function splitLinePairLabel(raw: string): readonly [string, string] {
  const s = raw.trim();
  if (/^[A-Za-z]{2}$/.test(s)) return [s[0], s[1]];
  const spaced = s.split(/\s+/).filter(Boolean);
  if (spaced.length === 2) return [spaced[0], spaced[1]];
  return [s, ""];
}

function normalizeQuadSubtype(raw: unknown): "rectangle" | "square" | "rhombus" | "parallelogram" | "trapezoid" | "general" {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "square" || /مربع/.test(s)) return "square";
  if (s === "rectangle" || /مستطيل/.test(s)) return "rectangle";
  if (s === "rhombus" || /معين/.test(s)) return "rhombus";
  if (s === "parallelogram" || /متوازي/.test(s)) return "parallelogram";
  if (s === "trapezoid" || /شبه\s*منحرف/.test(s)) return "trapezoid";
  return "general";
}

function inferParallelGivenDeg(angleLabels: Record<string, string>): number {
  for (const val of Object.values(angleLabels)) {
    const clean = toWesternNumeralsSSOT(String(val)).replace(/[°\s]/g, "");
    if (/^\d+(?:\.\d+)?$/.test(clean)) {
      const n = Number(clean);
      if (n > 10 && n < 170) return n;
    }
  }
  return 60;
}

export function normalizeRawStructuredGeometrySpec(rawRecord: Record<string, unknown>): {
  readonly record: Record<string, unknown>;
  readonly missingGeometryPoints: readonly string[];
} {
  const tpl = rawRecord.template;
  const missingGeometryPoints: string[] = [];

  if (tpl === "geometry_scene" || tpl === "geometry_points") {
    const points: Record<string, [number, number]> = {};
    if (rawRecord.points && typeof rawRecord.points === "object" && !Array.isArray(rawRecord.points)) {
      for (const [k, v] of Object.entries(rawRecord.points as Record<string, unknown>)) {
        const parsed = parsePointCoordFlexible(v);
        if (parsed) points[k.trim()] = parsed;
        else missingGeometryPoints.push(k.trim());
      }
    }
    const segments = normalizeSegmentList(rawRecord.segments);
    const angles = normalizeSceneAngles(rawRecord.angles);
    return {
      record: {
        ...rawRecord,
        points,
        ...(segments ? { segments } : {}),
        ...(angles ? { angles } : {}),
      },
      missingGeometryPoints,
    };
  }

  if (tpl === "parallel_transversal") {
    const lines = Array.isArray(rawRecord.lines) ? rawRecord.lines.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
    const line1Labels = rawRecord.line1Labels ?? (lines[0] ? splitLinePairLabel(lines[0]) : undefined);
    const line2Labels = rawRecord.line2Labels ?? (lines[1] ? splitLinePairLabel(lines[1]) : undefined);
    const transversalLabels =
      rawRecord.transversalLabels ??
      (typeof rawRecord.transversal === "string" && rawRecord.transversal.trim()
        ? splitLinePairLabel(rawRecord.transversal)
        : undefined);
    const angleLabels: Record<string, string> = {};
    for (const src of [rawRecord.angles, rawRecord.angleLabels]) {
      if (src && typeof src === "object" && !Array.isArray(src)) {
        for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
          if (v !== undefined && v !== null) angleLabels[k.trim()] = String(v).trim();
        }
      }
    }
    const rawDeg = Number(rawRecord.givenAngleDeg);
    const givenAngleDeg = Number.isFinite(rawDeg) && rawDeg > 5 && rawDeg < 175 ? rawDeg : inferParallelGivenDeg(angleLabels);
    return {
      record: {
        ...rawRecord,
        givenAngleDeg,
        ...(line1Labels ? { line1Labels } : {}),
        ...(line2Labels ? { line2Labels } : {}),
        ...(transversalLabels ? { transversalLabels } : {}),
        ...(Object.keys(angleLabels).length > 0 ? { angleLabels } : {}),
      },
      missingGeometryPoints,
    };
  }

  if (tpl === "quadrilateral") {
    const subtype = normalizeQuadSubtype(rawRecord.subtype ?? rawRecord.type);
    const mergedSides: Record<string, number | string> = {
      ...(rawRecord.lengths && typeof rawRecord.lengths === "object" ? (rawRecord.lengths as Record<string, number | string>) : {}),
      ...(rawRecord.sides && typeof rawRecord.sides === "object" ? (rawRecord.sides as Record<string, number | string>) : {}),
    };
    const rawDiags = rawRecord.diagonals;
    const diagonalPairs = Array.isArray(rawDiags) ? rawDiags.map((d) => String(d ?? "").trim()).filter(Boolean) : undefined;
    const diagonals = Array.isArray(rawDiags) ? rawDiags.length > 0 : Boolean(rawDiags);
    const extraSegmentPairs: [string, string][] = [];
    const extraSegments: Record<string, unknown>[] = Array.isArray(rawRecord.extraSegments) ? [...(rawRecord.extraSegments as Record<string, unknown>[])] : [];
    if (Array.isArray(rawRecord.segments)) {
      for (const item of rawRecord.segments) {
        if (Array.isArray(item) && item.length >= 2) {
          extraSegmentPairs.push([String(item[0]).trim(), String(item[1]).trim()]);
        } else if (item && typeof item === "object") {
          extraSegments.push(item as Record<string, unknown>);
        }
      }
    }
    return {
      record: {
        ...rawRecord,
        subtype,
        diagonals,
        ...(Object.keys(mergedSides).length > 0 ? { sides: mergedSides } : {}),
        ...(diagonalPairs && diagonalPairs.length > 0 ? { diagonalPairs } : {}),
        ...(typeof rawRecord.intersection === "string" ? { intersection: rawRecord.intersection.trim() } : {}),
        ...(extraSegmentPairs.length > 0 ? { extraSegmentPairs } : {}),
        ...(extraSegments.length > 0 ? { extraSegments } : {}),
      },
      missingGeometryPoints,
    };
  }

  if (tpl === "triangle") {
    const extRaw = typeof rawRecord.exterior_ray === "string" ? rawRecord.exterior_ray.trim() : "";
    const exteriorAt = rawRecord.exteriorAt ?? (extRaw.length >= 1 ? extRaw[0] : undefined);
    const exteriorRayTip = rawRecord.exteriorRayTip ?? (extRaw.length >= 2 ? extRaw[1] : undefined);
    const triVertSet = new Set(Array.isArray(rawRecord.vertices) ? rawRecord.vertices.map((v) => String(v)) : ["A", "B", "C"]);
    let parallelCut = rawRecord.parallelCut;
    const extraSegments = Array.isArray(rawRecord.extraSegments) ? [...(rawRecord.extraSegments as Record<string, unknown>[])] : [];
    if (Array.isArray(rawRecord.segments)) {
      if (rawRecord.segments.length === 1 && Array.isArray(rawRecord.segments[0]) && rawRecord.segments[0].length === 2) {
        const [p1, p2] = [String(rawRecord.segments[0][0]).trim(), String(rawRecord.segments[0][1]).trim()];
        if (p1 && p2 && !triVertSet.has(p1) && !triVertSet.has(p2) && !parallelCut) {
          parallelCut = [p1, p2];
        } else if (p1 && p2) {
          extraSegments.push({ from: p1, to: p2 });
        }
      } else {
        extraSegments.push(...(normalizeSegmentList(rawRecord.segments) ?? []));
      }
    }
    return {
      record: {
        ...rawRecord,
        ...(exteriorAt ? { exteriorAt } : {}),
        ...(exteriorRayTip ? { exteriorRayTip } : {}),
        ...(parallelCut ? { parallelCut } : {}),
        ...(extraSegments.length > 0 ? { extraSegments } : {}),
      },
      missingGeometryPoints,
    };
  }

  if (tpl === "polygon_regular") {
    const rawCount = rawRecord.sidesCount ?? rawRecord.sides;
    const sidesCount = Number(toWesternNumeralsSSOT(String(rawCount ?? "")).trim());
    return {
      record: {
        ...rawRecord,
        ...(Number.isInteger(sidesCount) ? { sidesCount } : {}),
        ...(typeof rawRecord.exterior_ray === "string" ? { exteriorRay: rawRecord.exterior_ray.trim() } : {}),
        ...(Array.isArray(rawRecord.attached_square) ? { attachedSquare: rawRecord.attached_square.map((x) => String(x).trim()) } : {}),
        ...(Array.isArray(rawRecord.extensions) ? { extensions: rawRecord.extensions } : {}),
      },
      missingGeometryPoints,
    };
  }

  return { record: rawRecord, missingGeometryPoints };
}
