/**
 * @file structured-geometry-aliases-normalizer.ts
 * @description محلل وموحد ذري للخانات الهندسية البديلة القادمة من NotebookLM (`labels`, `right_angles`, `equal_segments`, `parallel`, `points_on_sides`, ونوع الرباعي من السياق).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 230 سطراً).
 */

import type { QuadrilateralFigureSpec } from "./structured-figure-spec-ssot";

export const MODULE_ID_STRUCTURED_GEOMETRY_ALIASES_NORMALIZER =
  "structured_geometry_aliases_normalizer" as const;

export interface ParsedLabelsBuckets {
  readonly sides: Record<string, string>;
  readonly angles: Record<string, string>;
  readonly perimeterLabel?: string;
  readonly squareLabels: ReadonlyArray<{ readonly edge: string; readonly label: string }>;
}

export function cleanAngleKeyToken(raw: string): string {
  return raw.replace(/[∠△Δ()]/g, "").replace(/\s+/g, "").trim();
}

export function parseLabelsMapToSidesAnglesMeta(rawLabels: unknown): ParsedLabelsBuckets {
  const sides: Record<string, string> = {};
  const angles: Record<string, string> = {};
  const squareLabels: Array<{ edge: string; label: string }> = [];
  let perimeterLabel: string | undefined;

  if (!rawLabels || typeof rawLabels !== "object" || Array.isArray(rawLabels)) {
    return { sides, angles, squareLabels };
  }

  for (const [rawKey, rawVal] of Object.entries(rawLabels as Record<string, unknown>)) {
    if (rawVal === undefined || rawVal === null) continue;
    const key = rawKey.trim();
    const val = String(rawVal).trim();
    if (!key || !val) continue;

    if (/^محيط(?:\s|$)/i.test(key)) {
      const target = key.replace(/^محيط\s*/i, "").trim();
      perimeterLabel = target ? `محيط ${target} = ${val}` : `المحيط = ${val}`;
      continue;
    }

    const sqMatch = key.match(/مربع[^A-Za-zأ-ي]*على\s*([A-Za-zأ-يـ]{2,4})/i);
    if (sqMatch?.[1]) {
      squareLabels.push({ edge: sqMatch[1].trim(), label: val });
      continue;
    }

    if (key.includes("∠") || /^زاوية(?:\s|$)/i.test(key)) {
      const cleaned = cleanAngleKeyToken(key.replace(/^زاوية\s*/i, ""));
      if (cleaned) angles[cleaned] = val;
      continue;
    }

    const compactEdge = key.replace(/[\s_]+/g, "");
    if (/^[A-Za-zأ-يـ]{2,3}$/.test(compactEdge)) {
      sides[compactEdge] = val;
    }
  }

  return {
    sides,
    angles,
    ...(perimeterLabel ? { perimeterLabel } : {}),
    squareLabels,
  };
}

export function normalizeRightAnglesList(
  rawRightAngle: unknown,
  rawRightAngles: unknown,
  rawRightAt: unknown
): string[] {
  const out: string[] = [];
  const pushItem = (item: unknown) => {
    if (typeof item !== "string") return;
    const cleaned = cleanAngleKeyToken(item);
    if (cleaned && !out.includes(cleaned)) out.push(cleaned);
  };
  pushItem(rawRightAt);
  pushItem(rawRightAngle);
  if (Array.isArray(rawRightAngles)) {
    rawRightAngles.forEach(pushItem);
  } else {
    pushItem(rawRightAngles);
  }
  return out;
}

export function normalizeEqualGroups(
  rawEqualSides: unknown,
  rawEqualSegments: unknown
): string[][] {
  const groups: string[][] = [];
  const ingest = (raw: unknown) => {
    if (!Array.isArray(raw) || raw.length === 0) return;
    if (raw.every((x) => typeof x === "string")) {
      const grp = raw.map((x) => cleanAngleKeyToken(String(x))).filter(Boolean);
      if (grp.length >= 2) groups.push(grp);
      return;
    }
    for (const item of raw) {
      if (Array.isArray(item)) {
        const grp = item.map((x) => cleanAngleKeyToken(String(x))).filter(Boolean);
        if (grp.length >= 2) groups.push(grp);
      }
    }
  };
  ingest(rawEqualSides);
  ingest(rawEqualSegments);
  return groups;
}

export function normalizeParallelPairs(rawParallel: unknown): Array<readonly [string, string]> {
  if (!Array.isArray(rawParallel)) return [];
  const pairs: Array<readonly [string, string]> = [];
  for (const item of rawParallel) {
    if (Array.isArray(item) && item.length >= 2) {
      const a = String(item[0] ?? "").trim();
      const b = String(item[1] ?? "").trim();
      if (a && b) pairs.push([a, b]);
    } else if (typeof item === "string" && item.trim().length >= 2) {
      const s = item.trim();
      pairs.push([s[0], s.slice(1)]);
    }
  }
  return pairs;
}

export function normalizePointsOnMap(rawMap: unknown): Record<string, string[]> | undefined {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) return undefined;
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
    const key = k.trim();
    if (!key) continue;
    if (Array.isArray(v)) {
      const pts = v.map((x) => String(x ?? "").trim()).filter(Boolean);
      if (pts.length > 0) out[key] = pts;
    } else if (typeof v === "string" && v.trim()) {
      out[key] = v.split(/[,،\s]+/).map((s) => s.trim()).filter(Boolean);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeMidpointsRecord(rawMidpoints: unknown): Record<string, string> | undefined {
  if (!rawMidpoints || typeof rawMidpoints !== "object" || Array.isArray(rawMidpoints)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawMidpoints as Record<string, unknown>)) {
    const edge = k.trim();
    const pt = String(v ?? "").trim();
    if (edge && pt) out[edge] = pt;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeStringRecord(rawMap: unknown, stripAngleSign = false): Record<string, string> | undefined {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
    if (v === undefined || v === null) continue;
    const key = stripAngleSign ? cleanAngleKeyToken(k) : k.trim();
    const val = String(v).trim();
    if (key && val) out[key] = val;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function inferQuadSubtypeFromContext(params: {
  readonly rawSubtype: unknown;
  readonly rightAngles: readonly string[];
  readonly parallelGroups: ReadonlyArray<readonly [string, string]>;
  readonly equalGroups: ReadonlyArray<readonly string[]>;
  readonly contextPromptArabic?: string;
}): QuadrilateralFigureSpec["subtype"] {
  const s = String(params.rawSubtype ?? "").trim().toLowerCase();
  if (s === "square" || /مربع/.test(s)) return "square";
  if (s === "rectangle" || /مستطيل/.test(s)) return "rectangle";
  if (s === "rhombus" || /معين/.test(s)) return "rhombus";
  if (s === "parallelogram" || /متوازي/.test(s)) return "parallelogram";
  if (s === "trapezoid" || /شبه\s*منحرف/.test(s)) return "trapezoid";
  if (s === "general") return "general";

  const ctx = params.contextPromptArabic || "";
  if (/شكل\s*رباعي/.test(ctx)) return "general";
  if (/(?:^|\s)مربع(?:\s|$|[،.])|\b[A-Z]{4}\s+مربع\b|مربع\s+[A-Z]{4}/.test(ctx)) return "square";
  if (/مستطيل|مستطيلة/.test(ctx)) return "rectangle";
  if (/متوازي\s*أضلاع/.test(ctx)) return "parallelogram";
  if (/شبه\s*منحرف/.test(ctx)) return "trapezoid";
  if (/(?:^|\s)معين(?:\s|$|[،.])/.test(ctx)) return "rhombus";

  if (params.rightAngles.length >= 4) return "rectangle";
  if (params.parallelGroups.length >= 4 && params.equalGroups.length >= 1) return "parallelogram";
  if (params.parallelGroups.length === 2 && params.equalGroups.some((g) => g.length === 2)) {
    const pPair = params.parallelGroups.map(([a, b]) => [a, b].sort().join("")).sort().join("|");
    const hasSameEqualPair = params.equalGroups.some(
      (g) => g.length === 2 && g.every((e) => e.length === 2) && g.map((e) => e.split("").sort().join("")).sort().join("|") === pPair
    );
    if (hasSameEqualPair) return "parallelogram";
  }
  return "general";
}
