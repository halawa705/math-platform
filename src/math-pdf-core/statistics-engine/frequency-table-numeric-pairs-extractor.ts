/**
 * @file frequency-table-numeric-pairs-extractor.ts
 * @description مستخرج ذري لأزواج (القيمة، التكرار) العددية من بطاقة JSON لجدول تكراري (`frequency_table`)
 * بجميع أشكاله (عمودي، أفقي في headers، أو أفقي في rows) لدعم بناء جدول الانحراف المعياري الحتمي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 90 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_FREQUENCY_TABLE_NUMERIC_PAIRS_EXTRACTOR =
  "frequency_table_numeric_pairs_extractor" as const;

function toNumStrict(raw: unknown): number | null {
  const s = toWesternNumeralsSSOT(String(raw ?? "")).replace(/\s+/g, "");
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function extractFrequencyPairsFromStructuredTag(
  combinedSource: string
): { readonly xs: number[]; readonly fs: number[] } | null {
  if (!combinedSource || !/["']template["']\s*:\s*["']frequency_table["']/i.test(combinedSource)) {
    return null;
  }
  const jsonM = combinedSource.match(/\{[\s\S]*"template"\s*:\s*"frequency_table"[\s\S]*\}/i);
  if (!jsonM) return null;

  try {
    const parsed = JSON.parse(jsonM[0]) as { headers?: unknown[]; rows?: unknown[][] };
    const headers = Array.isArray(parsed.headers) ? parsed.headers : [];
    const rows = Array.isArray(parsed.rows) ? parsed.rows.filter(Array.isArray) : [];

    let pairs: Array<[unknown, unknown]> = [];
    if (headers.length >= 4 && rows.length >= 1 && rows[0].length >= headers.length - 1) {
      const offset = rows[0].length === headers.length ? 1 : 0;
      pairs = headers.slice(1).map((h, i) => [h, rows[0][i + offset]]);
    } else if (rows.length >= 2 && rows.length <= 3 && rows[0].length >= 4 && headers.length <= 3) {
      const startCol =
        headers[0] && String(rows[0][0] ?? "").trim() === String(headers[0]).trim() ? 1 :
        toNumStrict(rows[0][0]) === null && toNumStrict(rows[0][1]) !== null ? 1 : 0;
      for (let c = startCol; c < rows[0].length; c++) pairs.push([rows[0][c], rows[1][c]]);
    } else {
      pairs = rows.map((r) => [r[0], r[1]]);
    }

    const xs: number[] = [];
    const fs: number[] = [];
    for (const [rawX, rawF] of pairs) {
      if (/^المجموع/i.test(String(rawX ?? "").trim())) continue;
      const x = toNumStrict(rawX);
      const f = toNumStrict(rawF);
      if (x === null || f === null || f < 0) {
        return null;
      }
      xs.push(x);
      fs.push(f);
    }
    return xs.length >= 2 ? { xs, fs } : null;
  } catch {
    return null;
  }
}
