/**
 * @file structured-stats-spec-normalizer.ts
 * @description مطبّع ذري لبيانات القوالب الإحصائية القادمة من NotebookLM (`[شكل: {...}]`):
 * يدعم الصيغة المحمية بالتنصيص (`"values":"1,2,3"`, `"leaves":"0,1,4"`) لحمايتها من حذف زر النسخ في NotebookLM،
 * بالإضافة إلى المصفوفات التقليدية `[1,2,3]` وتوحيد أسماء الحقول البديلة (`stems`/`rows`، `y_min`/`yMin`).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_STATS_SPEC_NORMALIZER =
  "structured_stats_spec_normalizer" as const;

export function parseNumericArrayFlexible(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === "number") return item;
        if (typeof item === "string") {
          const cleaned = toWesternNumeralsSSOT(item).replace(/[%٪°\s]/g, "");
          const n = Number(cleaned);
          return cleaned.length > 0 && Number.isFinite(n) ? n : NaN;
        }
        return NaN;
      })
      .filter((n) => Number.isFinite(n));
  }
  if (typeof raw === "string") {
    return toWesternNumeralsSSOT(raw)
      .split(/[,،;؛\s]+/)
      .map((part) => part.replace(/[%٪°\s]/g, ""))
      .filter((part) => part.length > 0)
      .map((part) => Number(part))
      .filter((n) => Number.isFinite(n));
  }
  return [];
}

export function parseStringArrayFlexible(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,،;؛]+/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [];
}

function parseStemLeavesFlexible(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .flatMap((item) =>
        toWesternNumeralsSSOT(String(item ?? ""))
          .split(/[,،;؛\s]+/)
          .map((part) => part.trim())
      )
      .filter(Boolean);
  }
  if (typeof raw === "string") {
    return toWesternNumeralsSSOT(raw)
      .split(/[,،;؛\s]+/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [];
}

function parseCountsRecord(raw: unknown): Record<string, number> | undefined {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) out[k] = n;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  if (typeof raw === "string") {
    const out: Record<string, number> = {};
    for (const part of raw.split(/[,،;؛]+/)) {
      const [k, v] = part.split(/[:=]/).map((s) => toWesternNumeralsSSOT(s ?? "").trim());
      const n = Number(v);
      if (k && Number.isFinite(n) && n >= 0) out[k] = n;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return undefined;
}

export interface PartialStatsFigureSpec {
  readonly template: "pie_chart" | "bar_chart" | "stem_and_leaf" | "dot_plot" | "box_plot" | "histogram";
  readonly title?: string;
  readonly labels: readonly string[];
  readonly keyArabic?: string;
  readonly stems?: readonly string[];
  readonly yMin?: number;
}

export function extractPartialStatsSpec(record: Record<string, unknown>): PartialStatsFigureSpec | undefined {
  const tpl = record.template;
  if (
    tpl !== "pie_chart" && tpl !== "bar_chart" && tpl !== "stem_and_leaf" &&
    tpl !== "dot_plot" && tpl !== "box_plot" && tpl !== "histogram"
  ) {
    return undefined;
  }
  const title = typeof record.title === "string" && record.title.trim() ? record.title.trim() : undefined;
  if (tpl === "stem_and_leaf") {
    const rawStems = Array.isArray(record.rows) ? record.rows : Array.isArray(record.stems) ? record.stems : [];
    const stems = rawStems
      .map((s) => String((s as Record<string, unknown>)?.stem ?? s ?? "").trim())
      .filter(Boolean);
    const keyArabic = typeof record.key === "string" && record.key.trim() ? record.key.trim() : undefined;
    return { template: "stem_and_leaf", title, labels: stems, stems, keyArabic };
  }
  const labels = parseStringArrayFlexible(record.labels ?? record.categories);
  const yMin = typeof record.y_min === "number" ? record.y_min : typeof record.yMin === "number" ? record.yMin : undefined;
  if ((tpl === "pie_chart" || tpl === "bar_chart") && labels.length < 2) return undefined;
  return { template: tpl, title, labels, ...(yMin !== undefined ? { yMin } : {}) };
}

export function normalizeFrequencyTableFields(
  rawHeaders: unknown,
  rawRows: unknown
): { readonly headers: string[]; readonly rows: Array<Array<string | number>> } {
  const headers = Array.isArray(rawHeaders)
    ? rawHeaders.map((h) => String(h ?? "").trim())
    : [];
  const rows: Array<Array<string | number>> = Array.isArray(rawRows)
    ? rawRows
        .filter((r): r is unknown[] => Array.isArray(r))
        .map((r) => r.map((c) => (typeof c === "number" ? c : String(c ?? "").trim())))
    : [];

  // الشكل B: جدول أفقي وضع صف العناوين في headers وباقي الصفوف في rows (يدعم أي عدد صفوف >= 1)
  if (headers.length >= 4 && rows.length >= 1 && rows[0].length >= headers.length - 1) {
    const firstRowHasHeader = rows[0].length === headers.length;
    const normHeaders = [
      headers[0] || "المجموعات",
      ...rows.map((r, rIdx) => {
        const hasHdr = r.length === headers.length;
        return hasHdr ? String(r[0] || `الصف ${rIdx + 1}`) : (rIdx === 0 ? "التكرار" : `التكرار ${rIdx + 1}`);
      }),
    ];
    const normRows = headers.slice(1).map((lbl, idx) => [
      lbl,
      ...rows.map((r) => {
        const offset = r.length === headers.length ? 1 : 0;
        return r[idx + offset] ?? "";
      }),
    ]);
    return { headers: normHeaders, rows: normRows };
  }

  // الشكل C: جدول أفقي من صفّين أو أكثر داخل rows (يدعم أي عدد صفوف)
  if (rows.length >= 2 && rows.length <= 6 && rows[0].length >= 4 && headers.length <= 3) {
    const firstCell0 = String(rows[0][0] ?? "").trim();
    const row0StartsWithHeader =
      (headers[0] && firstCell0 === headers[0]) ||
      (/^[A-Za-z\u0600-\u06FF\s()]+$/.test(firstCell0) && !/^\d/.test(firstCell0) && !/^[-–]/.test(firstCell0) && /\d/.test(String(rows[0][1] ?? "")));
    const startCol = row0StartsWithHeader ? 1 : 0;
    const normHeaders = row0StartsWithHeader
      ? rows.map((r, rIdx) => String(r[0] ?? headers[rIdx] ?? (rIdx === 0 ? "المجموعات" : rIdx === 1 ? "التكرار" : `التكرار ${rIdx}`)))
      : rows.map((_, rIdx) => headers[rIdx] || (rIdx === 0 ? "المجموعات" : rIdx === 1 ? "التكرار" : `التكرار ${rIdx}`));
    const colCount = rows[0].length;
    const normRows: Array<Array<string | number>> = [];
    for (let c = startCol; c < colCount; c++) {
      normRows.push(rows.map((r) => r[c] ?? ""));
    }
    return { headers: normHeaders, rows: normRows };
  }

  return { headers, rows };
}

export function normalizeRawStructuredStatsSpec(record: Record<string, unknown>): Record<string, unknown> {
  if (record.template === "frequency_table") {
    const { headers, rows } = normalizeFrequencyTableFields(record.headers, record.rows);
    return { ...record, headers, rows };
  }

  if (record.template === "box_plot") {
    const primaryLabel = typeof record.label === "string" ? record.label : typeof record.primaryLabel === "string" ? record.primaryLabel : undefined;
    const rawS2 = (record.series2 ?? record.secondarySeries) as Record<string, unknown> | undefined;
    const numOrSame = (v: unknown): number => (typeof v === "number" ? v : Number(toWesternNumeralsSSOT(String(v ?? ""))));
    const series2 =
      rawS2 && typeof rawS2 === "object" && !Array.isArray(rawS2)
        ? {
            ...rawS2,
            min: numOrSame(rawS2.min ?? rawS2.minVal),
            q1: numOrSame(rawS2.q1 ?? rawS2.q1Val),
            median: numOrSame(rawS2.median ?? rawS2.medianVal),
            q3: numOrSame(rawS2.q3 ?? rawS2.q3Val),
            max: numOrSame(rawS2.max ?? rawS2.maxVal),
            ...(typeof rawS2.label === "string" ? { label: rawS2.label } : typeof rawS2.labelArabic === "string" ? { label: rawS2.labelArabic } : {}),
          }
        : undefined;
    return {
      ...record,
      ...(primaryLabel !== undefined ? { label: primaryLabel } : {}),
      ...(series2 ? { series2 } : {}),
    };
  }

  if (record.template === "pie_chart" && (!Array.isArray(record.slices) || record.slices.length === 0)) {
    const labels = parseStringArrayFlexible(record.labels ?? record.categories);
    const values = parseNumericArrayFlexible(record.values);
    if (labels.length > 0 && values.length === labels.length) {
      return { ...record, slices: labels.map((label, idx) => ({ label, value: values[idx] })) };
    }
  }

  if (record.template === "bar_chart") {
    const categories = parseStringArrayFlexible(record.categories ?? record.labels);
    const values = parseNumericArrayFlexible(record.values);
    const series2Values = record.series2Values !== undefined ? parseNumericArrayFlexible(record.series2Values) : undefined;
    const rawYMin = record.yMin ?? record.y_min;
    const yMin = typeof rawYMin === "number" && Number.isFinite(rawYMin) ? rawYMin : undefined;
    return {
      ...record,
      ...(categories.length > 0 ? { categories } : {}),
      ...(values.length > 0 || Array.isArray(record.values) ? { values } : {}),
      ...(series2Values && series2Values.length > 0 ? { series2Values } : {}),
      ...(yMin !== undefined ? { yMin } : {}),
    };
  }

  if (record.template === "dot_plot") {
    const values = parseNumericArrayFlexible(record.values);
    const counts = parseCountsRecord(record.counts);
    return {
      ...record,
      ...(values.length > 0 || Array.isArray(record.values) ? { values } : {}),
      ...(counts ? { counts } : {}),
    };
  }

  if (record.template === "stem_and_leaf") {
    if (typeof record.stems === "string") {
      const rows = record.stems
        .split(/[;؛]+/)
        .map((chunk) => {
          const [stemPart, leavesPart] = chunk.split("|");
          if (!stemPart || leavesPart === undefined) return null;
          return {
            stem: toWesternNumeralsSSOT(stemPart).trim(),
            leaves: parseStemLeavesFlexible(leavesPart),
          };
        })
        .filter((r): r is { stem: string; leaves: string[] } => Boolean(r && r.stem.length > 0 && r.leaves.length > 0));
      if (rows.length > 0) return { ...record, rows };
    }
    const rawRows = Array.isArray(record.rows) ? record.rows : Array.isArray(record.stems) ? record.stems : [];
    const rows = rawRows
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
      .map((r) => ({
        stem: toWesternNumeralsSSOT(String(r.stem ?? "")).trim(),
        leaves: parseStemLeavesFlexible(r.leaves),
      }))
      .filter((r) => r.stem.length > 0);
    return { ...record, rows };
  }

  if ((record.template === "histogram" || record.template === "frequency_polygon") && (!Array.isArray(record.bins) || record.bins.length === 0)) {
    const labels = parseStringArrayFlexible(record.labels ?? record.categories);
    const values = parseNumericArrayFlexible(record.values ?? record.frequencies ?? record.counts);
    if (labels.length > 0 && values.length === labels.length) {
      return { ...record, bins: labels.map((label, idx) => ({ label, frequency: values[idx] })) };
    }
  }

  return record;
}
