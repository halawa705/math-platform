/**
 * @file structured-geometry-spec-normalizer.ts
 * @description مطبّع ذري لبطاقات الأشكال الهندسية المهيكلة القادمة من NotebookLM (`[شكل: {...}]`):
 * يرمم إحداثيات النقاط المحذوفة أثناء النسخ، ويدعم الإحداثيات النصية المحمية (`"A":"-3,0"`),
 * ويوحّد صيغ `geometry_scene` و`parallel_transversal` و`quadrilateral` و`triangle` و`polygon_regular`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import {
  normalizeEqualGroups,
  normalizeParallelPairs,
  normalizePointsOnMap,
  normalizeRightAnglesList,
  normalizeStringRecord,
} from "./structured-geometry-aliases-normalizer";
import {
  normalizePolygonRegularSpecRecord,
  normalizeQuadrilateralSpecRecord,
  normalizeTriangleSpecRecord,
} from "./structured-geometry-template-normalizers";
import { normalizeExtendedGeometryTemplateRecord } from "./structured-extended-geometry-normalizer";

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

function inferParallelGivenDeg(angleLabels: Record<string, string>): number | undefined {
  for (const val of Object.values(angleLabels)) {
    const clean = toWesternNumeralsSSOT(String(val)).replace(/[°\s]/g, "");
    if (/^\d+(?:\.\d+)?$/.test(clean)) {
      const n = Number(clean);
      if (n > 10 && n < 170) return n;
    }
  }
  return undefined;
}

const BASE_SHAPE_MAP: Readonly<Record<string, string>> = {
  "مثلث": "triangle", "قائم": "triangle", "متساوي الساقين": "triangle", "متساوي الأضلاع": "triangle",
  "مربع": "square", "مستطيل": "rectangle", "متوازي أضلاع": "parallelogram", "متوازي": "parallelogram",
  "معين": "rhombus", "شبه منحرف": "trapezoid", "رباعي": "quadrilateral", "خماسي": "polygon_regular",
  "سداسي": "polygon_regular", "مضلع منتظم": "polygon_regular", "دائرة": "circle",
};

function normalizeSceneBaseSeed(rawBase: unknown): Record<string, unknown> | undefined {
  if (!rawBase || typeof rawBase !== "object" || Array.isArray(rawBase)) return undefined;
  const obj = rawBase as Record<string, unknown>;
  const rawShape = String(obj.shape ?? obj.type ?? "").trim();
  const low = rawShape.toLowerCase();
  const shape = BASE_SHAPE_MAP[rawShape] ?? BASE_SHAPE_MAP[low] ?? (low === "quad" ? "quadrilateral" : low);
  if (!shape) return undefined;
  const rawVerts = obj.vertices;
  const vertices = Array.isArray(rawVerts)
    ? rawVerts.map((v) => String(v ?? "").trim()).filter(Boolean)
    : typeof rawVerts === "string" && /^[A-Za-z]{3,12}$/.test(rawVerts.trim())
      ? rawVerts.trim().split("")
      : undefined;
  const sidesCount =
    typeof obj.sidesCount === "number" ? obj.sidesCount : rawShape.includes("خماسي") ? 5 : rawShape.includes("سداسي") ? 6 : undefined;
  return {
    ...obj,
    shape,
    ...(vertices && vertices.length > 0 ? { vertices } : {}),
    ...(sidesCount ? { sidesCount } : {}),
  };
}

export function normalizeRawStructuredGeometrySpec(
  rawRecord: Record<string, unknown>,
  contextPromptArabic?: string
): {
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
    const base = normalizeSceneBaseSeed(rawRecord.base);
    const segments = normalizeSegmentList(rawRecord.segments);
    const angles = normalizeSceneAngles(rawRecord.angles);
    const labels = normalizeStringRecord(rawRecord.labels);
    const rightAngles = normalizeRightAnglesList(rawRecord.right_angle, rawRecord.right_angles, undefined);
    const equalSegmentGroups = normalizeEqualGroups(rawRecord.equal_sides, rawRecord.equal_segments);
    const parallelGroups = normalizeParallelPairs(rawRecord.parallel);
    const interiorAngles = normalizeStringRecord(rawRecord.interior_angles, true);
    const exteriorAngles = normalizeStringRecord(rawRecord.exterior_angles, true);
    const asked = typeof (rawRecord.asked ?? rawRecord.unknown) === "string" ? String(rawRecord.asked ?? rawRecord.unknown).trim() : undefined;
    return {
      record: {
        ...rawRecord,
        points,
        ...(base ? { base } : {}),
        ...(segments ? { segments } : {}),
        ...(angles ? { angles } : {}),
        ...(labels ? { labels } : {}),
        ...(rightAngles.length > 0 ? { rightAngles } : {}),
        ...(equalSegmentGroups.length > 0 ? { equalSegmentGroups } : {}),
        ...(parallelGroups.length > 0 ? { parallelGroups } : {}),
        ...(interiorAngles ? { interiorAngles } : {}),
        ...(exteriorAngles ? { exteriorAngles } : {}),
        ...(asked ? { asked } : {}),
        ...(Object.keys(points).length >= 2 ? { isSchematicInput: true } : {}),
      },
      missingGeometryPoints,
    };
  }

  if (tpl === "parallel_transversal") {
    const lines = Array.isArray(rawRecord.lines) ? rawRecord.lines.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
    const transversals = normalizePointsOnMap(rawRecord.transversals);
    const equalSegmentGroups = normalizeEqualGroups(rawRecord.equal_sides, rawRecord.equal_segments);
    const segmentLabels = normalizeStringRecord(rawRecord.labels);
    const asked = typeof (rawRecord.asked ?? rawRecord.unknown) === "string" ? String(rawRecord.asked ?? rawRecord.unknown).trim() : undefined;
    const isMultiThales = Boolean(transversals && Object.keys(transversals).length > 0) || lines.length >= 3;
    const rawDeg = Number(rawRecord.givenAngleDeg);
    const explicitGivenDeg =
      rawRecord.givenAngleDeg !== undefined && Number.isFinite(rawDeg) && rawDeg > 5 && rawDeg < 175
        ? rawDeg
        : undefined;
    if (isMultiThales) {
      return {
        record: {
          ...rawRecord,
          ...(explicitGivenDeg !== undefined ? { givenAngleDeg: explicitGivenDeg } : {}),
          parallelLineLabels: lines,
          ...(transversals ? { transversals } : {}),
          ...(equalSegmentGroups.length > 0 ? { equalSegmentGroups } : {}),
          ...(segmentLabels ? { segmentLabels } : {}),
          ...(asked ? { asked } : {}),
        },
        missingGeometryPoints,
      };
    }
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
    const givenAngleDeg = explicitGivenDeg ?? inferParallelGivenDeg(angleLabels);
    return {
      record: {
        ...rawRecord,
        ...(givenAngleDeg !== undefined ? { givenAngleDeg } : {}),
        ...(line1Labels ? { line1Labels } : {}),
        ...(line2Labels ? { line2Labels } : {}),
        ...(transversalLabels ? { transversalLabels } : {}),
        ...(Object.keys(angleLabels).length > 0 ? { angleLabels } : {}),
      },
      missingGeometryPoints,
    };
  }

  if (tpl === "quadrilateral") {
    return { record: normalizeQuadrilateralSpecRecord(rawRecord, contextPromptArabic), missingGeometryPoints };
  }
  if (tpl === "triangle") {
    return { record: normalizeTriangleSpecRecord(rawRecord, normalizeSegmentList, contextPromptArabic), missingGeometryPoints };
  }
  if (tpl === "polygon_regular") {
    return { record: normalizePolygonRegularSpecRecord(rawRecord), missingGeometryPoints };
  }

  return { record: normalizeExtendedGeometryTemplateRecord(rawRecord), missingGeometryPoints };
}
