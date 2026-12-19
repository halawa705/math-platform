/**
 * @file structured-trapezoid-coordinates-solver.ts
 * @description حلال إحداثيات شبه المنحرف وشبه المنحرف القائم الزاوية الحتمي:
 * يدعم اتجاهي القاعدتين المتوازيتين (`AB // CD` أو `AD // BC`) والزاوية القائمة عند أي رأس (A/B/C/D)
 * بزاوية 90.0° دقيقة وحساب الارتفاع بفيثاغورس عند معلومية أحد الساقين.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 180 سطراً).
 */

import type { Point2DCoordinate } from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_STRUCTURED_TRAPEZOID_COORDINATES_SOLVER =
  "structured_trapezoid_coordinates_solver" as const;

export type TrapezoidParallelBasePair = "AB_CD" | "AD_BC";

const r3 = (n: number): number => Number(n.toFixed(3));
const edgePairKey = (a: string, b: string): string => [a.toUpperCase(), b.toUpperCase()].sort().join("|");

function hasParallelTextPair(prompt: string, u1: string, u2: string, v1: string, v2: string): boolean {
  const clean = prompt.replace(/\\overline\{?|\}?|\\parallel/g, (m) => (m.includes("parallel") ? "//" : ""));
  const e1 = `(?:${u1}${u2}|${u2}${u1})`;
  const e2 = `(?:${v1}${v2}|${v2}${v1})`;
  return new RegExp(`(?:${e1}\\s*(?://|∥)\\s*${e2}|${e2}\\s*(?://|∥)\\s*${e1})`, "i").test(clean);
}

function parseNum(raw: number | string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم|°|درجة)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

export function detectTrapezoidParallelBasePair(params: {
  readonly vertices: readonly [string, string, string, string];
  readonly parallelGroups?: readonly (readonly [string, string])[];
  readonly contextPromptArabic?: string;
  readonly sides?: Readonly<Record<string, number | string>>;
}): TrapezoidParallelBasePair {
  const [vA, vB, vC, vD] = params.vertices;
  const pAD = edgePairKey(vA, vD);
  const pBC = edgePairKey(vB, vC);
  const pAB = edgePairKey(vA, vB);
  const pCD = edgePairKey(vC, vD);

  const parKeys = new Set((params.parallelGroups ?? []).map(([x, y]) => edgePairKey(x, y)));
  if (parKeys.has(pAD) && parKeys.has(pBC)) return "AD_BC";
  if (parKeys.has(pAB) && parKeys.has(pCD)) return "AB_CD";

  const prompt = params.contextPromptArabic ?? "";
  if (prompt) {
    if (hasParallelTextPair(prompt, vA, vD, vB, vC)) return "AD_BC";
    if (hasParallelTextPair(prompt, vA, vB, vC, vD)) return "AB_CD";
  }

  const getS = (a: string, b: string) =>
    params.sides ? parseNum(params.sides[`${a}${b}`] ?? params.sides[`${b}${a}`]) : undefined;
  const sAD = getS(vA, vD);
  const sBC = getS(vB, vC);
  const sCD = getS(vC, vD);
  if (sAD !== undefined && sBC !== undefined && sCD === undefined) {
    return "AD_BC";
  }

  return "AB_CD";
}

export function collectTrapezoidRightVertices(params: {
  readonly vertices: readonly [string, string, string, string];
  readonly rightAngles?: readonly string[];
  readonly angles?: Readonly<Record<string, number | string>>;
  readonly contextPromptArabic?: string;
}): ReadonlySet<string> {
  const [vA, vB, vC, vD] = params.vertices;
  const allowed = new Set([vA, vB, vC, vD]);
  const out = new Set<string>();

  for (const r of params.rightAngles ?? []) {
    const t = r.trim();
    if (t.length === 1 && allowed.has(t)) out.add(t);
    else if (t.length === 3 && allowed.has(t[1])) out.add(t[1]);
  }
  for (const [k, v] of Object.entries(params.angles ?? {})) {
    const num = parseNum(v);
    if (num !== 90) continue;
    const key = k.trim();
    if (key.length === 1 && allowed.has(key)) out.add(key);
    else if (key.length === 3 && allowed.has(key[1])) out.add(key[1]);
  }
  const prompt = params.contextPromptArabic ?? "";
  if (prompt) {
    const re = new RegExp(`(?:m\\s*\\(\\s*(?:\\\\angle|∠)\\s*([${vA}${vB}${vC}${vD}])\\s*\\)|(?:زاوية|∠)\\s*([${vA}${vB}${vC}${vD}]))\\s*=\\s*90`, "gi");
    let m: RegExpExecArray | null;
    while ((m = re.exec(prompt)) !== null) {
      const ch = (m[1] || m[2] || "").toUpperCase();
      if (allowed.has(ch)) out.add(ch);
    }
  }
  return out;
}

export function solveCanonicalTrapezoidCoordinates(params: {
  readonly parallelBasePair: TrapezoidParallelBasePair;
  readonly w: number;
  readonly h: number;
  readonly sAB?: number;
  readonly sBC?: number;
  readonly sCD?: number;
  readonly sDA?: number;
  readonly rightVerts?: ReadonlySet<string>;
  readonly vertices?: readonly [string, string, string, string];
}): readonly [Point2DCoordinate, Point2DCoordinate, Point2DCoordinate, Point2DCoordinate] {
  const { parallelBasePair, w, h, sAB, sBC, sCD, sDA, rightVerts } = params;
  const [vA, vB, vC, vD] = params.vertices ?? ["A", "B", "C", "D"];
  const isR = (v: string) => Boolean(rightVerts?.has(v));

  if (parallelBasePair === "AD_BC") {
    const baseBottom = sBC ?? (sDA ? r3(sDA * 1.6) : Math.max(w, 8));
    const baseTop = sDA ?? r3(baseBottom * 0.6);

    if (isR(vB) || isR(vA)) {
      const height = sAB ?? h ?? Math.max(2.5, r3(Math.abs(baseBottom - baseTop) * 0.75 || baseBottom * 0.4));
      return [
        { x: 0, y: r3(height) },
        { x: 0, y: 0 },
        { x: r3(baseBottom), y: 0 },
        { x: r3(baseTop), y: r3(height) },
      ];
    }

    if (isR(vC) || isR(vD)) {
      const height = sCD ?? h ?? Math.max(2.5, r3(Math.abs(baseBottom - baseTop) * 0.75 || baseBottom * 0.4));
      return [
        { x: r3(baseBottom - baseTop), y: r3(height) },
        { x: 0, y: 0 },
        { x: r3(baseBottom), y: 0 },
        { x: r3(baseBottom), y: r3(height) },
      ];
    }

    const inset = (baseBottom - baseTop) / 2;
    const leg = sAB ?? sCD;
    const exactH =
      leg !== undefined && leg > Math.abs(inset) + 0.25
        ? Math.sqrt(leg * leg - inset * inset)
        : Math.max(2.6, Math.min(baseBottom * 0.65, h || baseBottom * 0.45));
    return [
      { x: r3(inset), y: r3(exactH) },
      { x: 0, y: 0 },
      { x: r3(baseBottom), y: 0 },
      { x: r3(baseBottom - inset), y: r3(exactH) },
    ];
  }

  // AB // CD (الأفقية القياسية: A=(0,0), B=(baseBottom,0))
  const baseBottom = sAB ?? w;
  const baseTop = sCD ?? r3(baseBottom * 0.6);

  if (isR(vA) || isR(vD)) {
    const height = sDA ?? h ?? Math.max(2.5, r3(baseBottom * 0.5));
    return [
      { x: 0, y: 0 },
      { x: r3(baseBottom), y: 0 },
      { x: r3(baseTop), y: r3(height) },
      { x: 0, y: r3(height) },
    ];
  }

  if (isR(vB) || isR(vC)) {
    const height = sBC ?? h ?? Math.max(2.5, r3(baseBottom * 0.5));
    return [
      { x: 0, y: 0 },
      { x: r3(baseBottom), y: 0 },
      { x: r3(baseBottom), y: r3(height) },
      { x: r3(baseBottom - baseTop), y: r3(height) },
    ];
  }

  const inset = (baseBottom - baseTop) / 2;
  const leg = sDA ?? sBC;
  const exactH =
    leg !== undefined && leg > Math.abs(inset) + 0.25
      ? Math.sqrt(leg * leg - inset * inset)
      : Math.max(2.4, h);
  return [
    { x: 0, y: 0 },
    { x: r3(baseBottom), y: 0 },
    { x: r3(baseBottom - inset), y: r3(exactH) },
    { x: r3(inset), y: r3(exactH) },
  ];
}
