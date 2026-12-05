/**
 * @file structured-geometry-constraint-parser.ts
 * @description محلل القيود الهندسية من النص العربي وبطاقة الشكل (`//` التوازي، `⊥` التعامد، الاستقامة، ودرجات الزوايا)،
 * وإثراء القطع بأسهم التوازي دون تسريب المطلوب إثباته.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_GEOMETRY_CONSTRAINT_PARSER =
  "structured_geometry_constraint_parser" as const;

export type PointTuple = [number, number];
export interface SceneSegLike {
  readonly from: string;
  readonly to: string;
  readonly parallel?: 1 | 2;
  readonly [k: string]: unknown;
}
export interface SceneAngLike {
  readonly vertex: string;
  readonly arm1: string;
  readonly arm2: string;
  readonly right?: boolean;
  readonly label?: string;
  readonly mark?: "dot" | "cross" | "arc";
  readonly [k: string]: unknown;
}

export function cleanPromptForConstraints(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/\\(?:overrightarrow|overleftrightarrow|overline|vec|bar|text|mathrm)\{([^}]*)\}/g, "$1")
    .replace(/\\parallel/g, " // ")
    .replace(/\\perp/g, " ⊥ ")
    .replace(/\\in/g, " ∈ ")
    .replace(/\\angle/g, "∠")
    .replace(/\\\(|\\\)|\\\[|\\\]/g, " ")
    .replace(/[$*{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitGivensTail(clean: string): { givens: string; asked: string } {
  const m = clean.match(/\b(?:أوجد|احسب|أثبت|برهن|بي[ّ]ن|هل|ما\s+قيمة|ما\s+قياس|فما|فأوجد)\b/);
  if (!m || m.index === undefined) return { givens: clean, asked: "" };
  return { givens: clean.slice(0, m.index), asked: clean.slice(m.index) };
}

export function parseParallelChains(text: string): string[][] {
  const chains: string[][] = [];
  const re = /([A-Z]{2})(?:\s*(?:\/\/|\|\||∥|يوازي)\s*([A-Z]{2}))+/g;
  for (const m of text.matchAll(re)) {
    const items = m[0]
      .split(/\s*(?:\/\/|\|\||∥|يوازي)\s*/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{2}$/.test(s));
    if (items.length >= 2) chains.push(items);
  }
  return chains;
}

export function parsePerpPairs(text: string): Array<readonly [string, string]> {
  const out: Array<readonly [string, string]> = [];
  const re = /([A-Z]{2})\s*(?:⊥|عمودي\s+على)\s*([A-Z]{2})/g;
  for (const m of text.matchAll(re)) {
    out.push([m[1].toUpperCase(), m[2].toUpperCase()]);
  }
  return out;
}

export function parseConstraintAngleDeg(a?: SceneAngLike): number | undefined {
  if (!a) return undefined;
  if (a.right) return 90;
  if (!a.label) return undefined;
  const c = toWesternNumeralsSSOT(a.label).replace(/[°\s]/g, "");
  return /^\d+(?:\.\d+)?$/.test(c) ? Number(c) : undefined;
}

export function matchesEdge(seg: SceneSegLike, pair: string): boolean {
  const p = pair.toUpperCase();
  const f = seg.from.toUpperCase(), t = seg.to.toUpperCase();
  return (f === p[0] && t === p[1]) || (f === p[1] && t === p[0]);
}

export function addParallelMarks(segs: readonly SceneSegLike[], chains: readonly string[][]): SceneSegLike[] {
  if (chains.length === 0) return [...segs];
  const pairLevel = new Map<string, 1 | 2>();
  chains.forEach((chain, idx) => {
    const lvl: 1 | 2 = idx === 0 ? 1 : 2;
    for (const pair of chain) {
      const k = pair.split("").sort().join("");
      if (!pairLevel.has(k)) pairLevel.set(k, lvl);
    }
  });
  return segs.map((s) => {
    const k = [s.from.toUpperCase(), s.to.toUpperCase()].sort().join("");
    const lvl = pairLevel.get(k);
    return lvl ? { ...s, parallel: lvl } : s;
  });
}

export function ensureSegment(segs: SceneSegLike[], from: string, to: string, parallel?: 1 | 2): void {
  const exists = segs.some((s) => matchesEdge(s, `${from}${to}`));
  if (!exists) segs.push({ from, to, ...(parallel ? { parallel } : {}) });
}
