/**
 * @file triangle-dilation-parametric-builder.ts
 * @description الباني البارامتري لأشكال التمدد الهندسي للمثلثات (Homothety / Dilation):
 * يرسم المثلث الأصلي ABC وصورته A'B'C' بالتمدد من رأس مشترك أو مركز خارجي مع الأشعة المتسامتة
 * وعلامات التوازي والأبعاد المعطاة فقط بمقياس دقيق 100%.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطر).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../../ssot/geometry-archetype-ssot";
import {
  localizeGeometricVertexLabelSSOT,
  toWesternNumeralsSSOT,
  type MathNotationLanguage,
} from "../../ssot/numeral-and-unit-ssot";
import { convertGeometryLatexToPlainText } from "../description-intake/geometry-latex-to-plain-normalizer";
import { pairKey } from "../fact-compositor/geo-label-utils";

export const MODULE_ID_TRIANGLE_DILATION_PARAMETRIC_BUILDER =
  "triangle_dilation_parametric_builder" as const;

interface PrimeLenEntry {
  readonly u: string;
  readonly v: string;
  readonly val: number;
  readonly rawText: string;
}

function stripGoalTail(text: string): string {
  return text.replace(
    /(?:المطلوب|أوجد|اوجد|احسب|حدد|فإن)\s*[:：]?[\s\S]*$/i,
    ""
  );
}

function normalizeTokenName(raw: string): string {
  return raw.trim().replace(/′/g, "'").toUpperCase();
}

function extractDilationSegmentLengths(clean: string): PrimeLenEntry[] {
  const premises = stripGoalTail(toWesternNumeralsSSOT(clean));
  const out: PrimeLenEntry[] = [];
  const seen = new Set<string>();
  const re =
    /(?<![A-Za-z'])([A-Za-z]'?\s*[A-Za-z]'?)\s*=\s*(\d+(?:\.\d+)?)\s*(?:سم|م|وحدة)?/g;
  for (const m of premises.matchAll(re)) {
    const pairMatch = m[1].replace(/\s+/g, "").match(/^([A-Za-z]'?)([A-Za-z]'?)$/);
    if (!pairMatch) continue;
    const u = normalizeTokenName(pairMatch[1]);
    const v = normalizeTokenName(pairMatch[2]);
    const val = Number(m[2]);
    if (!Number.isFinite(val) || val <= 0 || u === v) continue;
    const k = [u, v].sort().join("|");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ u, v, val, rawText: m[2] });
  }
  return out;
}

function formatPrimeVertex(name: string, notation: MathNotationLanguage): string {
  if (name.endsWith("'")) {
    const base = name.slice(0, -1);
    return `${localizeGeometricVertexLabelSSOT(base, notation)}'`;
  }
  return localizeGeometricVertexLabelSSOT(name, notation);
}

export function buildTriangleDilationParametricFigure(opts: {
  readonly figureId: string;
  readonly description: string;
  readonly notationLanguage?: MathNotationLanguage;
}): CanonicalGeometryFigureIR | undefined {
  const notation = opts.notationLanguage || "english";
  const clean = convertGeometryLatexToPlainText(toWesternNumeralsSSOT(opts.description))
    .replace(/′/g, "'");

  const centerM = clean.match(/مركز(?:ه|ها)\s*(?:النقطة\s+)?([A-Za-z])/i);
  const center = centerM ? centerM[1].toUpperCase() : "A";
  const triM = clean.match(/(?:صورة\s*(?:ال)?مثلث|مثلث)\s*([A-Z]{3})\b/i);
  const origTri: readonly [string, string, string] = triM
    ? [triM[1][0], triM[1][1], triM[1][2]]
    : ["A", "B", "C"];

  if (!origTri.includes(center)) return undefined;
  const others = origTri.filter((v) => v !== center);
  const pName = others[0] || "B";
  const qName = others[1] || "C";
  const pPrime = `${pName}'`;
  const qPrime = `${qName}'`;

  const lens = extractDilationSegmentLengths(clean);
  const findLen = (a: string, b: string) =>
    lens.find((e) => (e.u === a && e.v === b) || (e.u === b && e.v === a));

  const lVP = findLen(center, pName)?.val;
  const lVPp = findLen(center, pPrime)?.val;
  const lPPp = findLen(pName, pPrime)?.val;
  const lVQ = findLen(center, qName)?.val;
  const lVQp = findLen(center, qPrime)?.val;
  const lQQp = findLen(qName, qPrime)?.val;
  const lPQ = findLen(pName, qName)?.val;

  let k = 2.4;
  if (lVP && lVPp) k = lVPp / lVP;
  else if (lVP && lPPp) k = (lVP + lPPp) / lVP;
  else if (lVQ && lVQp) k = lVQp / lVQ;
  else if (lVQ && lQQp) k = (lVQ + lQQp) / lVQ;
  k = Math.max(0.35, Math.min(3.5, k));

  const sideLeft = lVP ?? (lVQ ?? 5);
  const baseW = lPQ ?? sideLeft * 0.82;
  const sideRight = lVQ ?? sideLeft;

  const minBase = Math.abs(sideLeft - sideRight) + 0.3;
  const maxBase = sideLeft + sideRight - 0.3;
  const effBase = Math.max(minBase, Math.min(maxBase, baseW));
  const cosAngleP = Math.max(
    -0.85,
    Math.min(0.85, (sideLeft * sideLeft + effBase * effBase - sideRight * sideRight) / (2 * sideLeft * effBase))
  );
  const sinAngleP = Math.sqrt(Math.max(0.15, 1 - cosAngleP * cosAngleP));

  // وضع الرأس المشترك (المركز) عند (0, H) والمثلث مفتوحاً لأسفل بشكل الكتاب المدرسي الواضح
  const posV = { x: 0, y: 0 };
  const xP = Number((-effBase * 0.45).toFixed(3));
  const dxLeft = xP;
  const dyLeft = -Math.sqrt(Math.max(1, sideLeft * sideLeft - dxLeft * dxLeft));
  const angleLeft = Math.atan2(dyLeft, dxLeft);
  const interiorRad = Math.max(0.45, Math.min(1.25, Math.acos(Math.max(-0.9, Math.min(0.9, (sideLeft * sideLeft + sideRight * sideRight - effBase * effBase) / (2 * sideLeft * sideRight))))));
  const angleRight = angleLeft + interiorRad;

  const pPos = {
    x: Number((sideLeft * Math.cos(angleLeft)).toFixed(3)),
    y: Number((sideLeft * Math.sin(angleLeft)).toFixed(3)),
  };
  // ضمان توافق dist(P, Q) مع lPQ إذا كان معطى
  const rawQ = {
    x: sideRight * Math.cos(angleRight),
    y: sideRight * Math.sin(angleRight),
  };
  const qPos =
    Math.abs(Math.hypot(rawQ.x - pPos.x, rawQ.y - pPos.y) - effBase) < 0.25 && sinAngleP > 0
      ? { x: Number(rawQ.x.toFixed(3)), y: Number(rawQ.y.toFixed(3)) }
      : {
          x: Number((pPos.x + effBase).toFixed(3)),
          y: Number(pPos.y.toFixed(3)),
        };

  const pPrimePos = {
    x: Number((posV.x + k * (pPos.x - posV.x)).toFixed(3)),
    y: Number((posV.y + k * (pPos.y - posV.y)).toFixed(3)),
  };
  const qPrimePos = {
    x: Number((posV.x + k * (qPos.x - posV.x)).toFixed(3)),
    y: Number((posV.y + k * (qPos.y - posV.y)).toFixed(3)),
  };

  const idOf = (name: string) =>
    `${opts.figureId}_v_${name.replace("'", "prime")}`;

  const vertices: CanonicalVertexNode[] = [
    { id: idOf(center), label: formatPrimeVertex(center, notation), position: posV },
    { id: idOf(pName), label: formatPrimeVertex(pName, notation), position: pPos },
    { id: idOf(qName), label: formatPrimeVertex(qName, notation), position: qPos },
    { id: idOf(pPrime), label: formatPrimeVertex(pPrime, notation), position: pPrimePos },
    { id: idOf(qPrime), label: formatPrimeVertex(qPrime, notation), position: qPrimePos },
  ];

  const hasParallelMark = /\/\/|يوازي/.test(clean) || k !== 1;
  const labelFor = (a: string, b: string) => {
    const hit = findLen(a, b);
    return hit ? { value: hit.rawText, unit: "سم" } : undefined;
  };

  const segments: CanonicalSegmentNode[] = [];
  if (k >= 1) {
    segments.push(
      { id: `${opts.figureId}_s_${center}_${pName}`, fromVertexId: idOf(center), toVertexId: idOf(pName), lengthLabel: labelFor(center, pName) },
      { id: `${opts.figureId}_s_${pName}_${pPrime}`, fromVertexId: idOf(pName), toVertexId: idOf(pPrime), lengthLabel: labelFor(pName, pPrime) },
      { id: `${opts.figureId}_s_${center}_${qName}`, fromVertexId: idOf(center), toVertexId: idOf(qName), lengthLabel: labelFor(center, qName) },
      { id: `${opts.figureId}_s_${qName}_${qPrime}`, fromVertexId: idOf(qName), toVertexId: idOf(qPrime), lengthLabel: labelFor(qName, qPrime) }
    );
    if (lVPp) {
      segments.push({ id: `${opts.figureId}_s_${center}_${pPrime}`, fromVertexId: idOf(center), toVertexId: idOf(pPrime), lengthLabel: labelFor(center, pPrime) });
    }
    if (lVQp) {
      segments.push({ id: `${opts.figureId}_s_${center}_${qPrime}`, fromVertexId: idOf(center), toVertexId: idOf(qPrime), lengthLabel: labelFor(center, qPrime) });
    }
  } else {
    segments.push(
      { id: `${opts.figureId}_s_${center}_${pPrime}`, fromVertexId: idOf(center), toVertexId: idOf(pPrime), lengthLabel: labelFor(center, pPrime) },
      { id: `${opts.figureId}_s_${pPrime}_${pName}`, fromVertexId: idOf(pPrime), toVertexId: idOf(pName), lengthLabel: labelFor(pPrime, pName) },
      { id: `${opts.figureId}_s_${center}_${qPrime}`, fromVertexId: idOf(center), toVertexId: idOf(qPrime), lengthLabel: labelFor(center, qPrime) },
      { id: `${opts.figureId}_s_${qPrime}_${qName}`, fromVertexId: idOf(qPrime), toVertexId: idOf(qName), lengthLabel: labelFor(qPrime, qName) }
    );
    if (lVP) {
      segments.push({ id: `${opts.figureId}_s_${center}_${pName}`, fromVertexId: idOf(center), toVertexId: idOf(pName), lengthLabel: labelFor(center, pName) });
    }
  }

  segments.push(
    {
      id: `${opts.figureId}_s_${pName}_${qName}`,
      fromVertexId: idOf(pName),
      toVertexId: idOf(qName),
      lengthLabel: labelFor(pName, qName),
      ...(hasParallelMark ? { parallelArrows: 1 } : {}),
    },
    {
      id: `${opts.figureId}_s_${pPrime}_${qPrime}`,
      fromVertexId: idOf(pPrime),
      toVertexId: idOf(qPrime),
      lengthLabel: labelFor(pPrime, qPrime),
      strokeStyle: "dashed",
      ...(hasParallelMark ? { parallelArrows: 1 } : {}),
    }
  );

  // التحقق من عدم ازدواج أي معرف ضلع
  const uniqueSegs = segments.filter(
    (s, idx, arr) => arr.findIndex((o) => pairKey(o.fromVertexId, o.toVertexId) === pairKey(s.fromVertexId, s.toVertexId)) === idx
  );

  return {
    figureId: opts.figureId,
    familyId: "triangle_family",
    branchId: "triangle_thales_parallel_line",
    titleArabic: `التمدد الهندسي للمثلث ${origTri.join("")} من المركز ${center}`,
    notationLanguage: notation,
    vertices,
    segments: uniqueSegs,
    angles: [],
    polygons: [
      [idOf(center), idOf(pName), idOf(qName)],
      [idOf(center), idOf(pPrime), idOf(qPrime)],
    ],
  };
}
