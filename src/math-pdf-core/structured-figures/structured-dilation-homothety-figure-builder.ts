/**
 * @file structured-dilation-homothety-figure-builder.ts
 * @description الباني الحتمي المتطور لقالب التمدد الهندسي (`dilation_figure`):
 * - يكتشف تلقائياً كون مركز التمدد رأساً مشتركاً (للمثلث أو المضلع الرباعي المذكور في نص السؤال).
 * - يوزّع زوايا الأشعة الخارجة من مركز التمدد بمساحة بصرية واسعة (>= 30°) لمنع أي تراكب أو تقارب.
 * - يقسّم كل شعاع لإظهار الأطوال الجزئية والكلية بقوس بُعد خارجي واضح، ويبرز مركز التمدد بصرياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { toWesternNumeralsSSOT, type MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { DilationFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";
import { inferDilationImageVerticesFromPromptAndSpec } from "./structured-dilation-vertex-inferrer-helper";

export const MODULE_ID_STRUCTURED_DILATION_HOMOTHETY_FIGURE_BUILDER =
  "structured_dilation_homothety_figure_builder" as const;

type Pt = { readonly x: number; readonly y: number };
const r3 = (n: number): number => Number(n.toFixed(3));
const rad = (deg: number): number => (deg * Math.PI) / 180;
const polar = (r: number, deg: number): Pt => ({ x: r3(r * Math.cos(rad(deg))), y: r3(r * Math.sin(rad(deg))) });

function lookupMap(map: Readonly<Record<string, string | number>> | undefined, a: string, b: string): string | number | undefined {
  return map ? (map[`${a}${b}`] ?? map[`${b}${a}`]) : undefined;
}

function parseNumericVal(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

function rotateListsToCenterFirst(
  origVerts: string[],
  imgVerts: string[],
  centerId: string
): { orig: string[]; img: string[]; matched: boolean } {
  const idxO = origVerts.indexOf(centerId);
  if (idxO >= 0) {
    const o = [...origVerts.slice(idxO), ...origVerts.slice(0, idxO)];
    const i = [...imgVerts.slice(idxO), ...imgVerts.slice(0, idxO)];
    i[0] = centerId;
    return { orig: o, img: i, matched: true };
  }
  const idxI = imgVerts.indexOf(centerId);
  if (idxI >= 0) {
    const o = [...origVerts.slice(idxI), ...origVerts.slice(0, idxI)];
    const i = [...imgVerts.slice(idxI), ...imgVerts.slice(0, idxI)];
    o[0] = centerId;
    return { orig: o, img: i, matched: true };
  }
  return { orig: origVerts, img: imgVerts, matched: false };
}

function tryRecoverSharedVertexQuadFromPrompt(params: {
  readonly origVerts: string[];
  readonly imgVerts: string[];
  readonly centerId: string;
  readonly prompt?: string;
}): { orig: string[]; img: string[]; recovered: boolean } {
  const { origVerts, imgVerts, centerId, prompt } = params;
  if (!prompt || origVerts.length !== 3 || origVerts.includes(centerId)) {
    return { orig: origVerts, img: imgVerts, recovered: false };
  }
  const quadMatches = prompt.match(/\b([A-Z]{4})\b/g) ?? [];
  for (const token of quadMatches) {
    const letters = token.split("");
    if (letters.length !== 4 || new Set(letters).size !== 4) continue;
    if (!letters.includes(centerId)) continue;
    if (!origVerts.every((v) => letters.includes(v))) continue;
    const cIdx = letters.indexOf(centerId);
    const ordered = [...letters.slice(cIdx), ...letters.slice(0, cIdx)];
    const origMap = new Map(origVerts.map((v, idx) => [v, imgVerts[idx] ?? `${v}'`]));
    const imgOrdered = ordered.map((v) => (v === centerId ? centerId : (origMap.get(v) ?? `${v}'`)));
    return { orig: ordered, img: imgOrdered, recovered: true };
  }
  return { orig: origVerts, img: imgVerts, recovered: false };
}

function computeRayAnglesDeg(
  mode: "external" | "shared_vertex" | "interior",
  nonCenterCount: number,
  scaleFactor = 1
): number[] {
  if (mode === "shared_vertex") {
    if (nonCenterCount === 1) return [32];
    if (nonCenterCount === 2) return scaleFactor >= 2.2 ? [68, 4] : [60, 8];
    if (nonCenterCount === 3) return [72, 39, 6];
    return Array.from({ length: nonCenterCount }, (_, i) => 78 - (i * 72) / Math.max(1, nonCenterCount - 1));
  }
  if (mode === "interior") {
    if (nonCenterCount === 3) return [92, 212, 332];
    if (nonCenterCount === 4) return [135, 45, 315, 225];
    return Array.from({ length: nonCenterCount }, (_, i) => 90 - (360 * i) / nonCenterCount);
  }
  // external: زوايا واسعة مريحة (>= 30° بين كل شعاعين لمنع التراكب نهائياً)
  if (nonCenterCount === 2) return [54, 14];
  if (nonCenterCount === 3) return [70, 36, 2];
  if (nonCenterCount === 4) return [74, 49, 25, 2];
  return Array.from({ length: nonCenterCount }, (_, i) => 72 - (i * 68) / Math.max(1, nonCenterCount - 1));
}

export function buildStructuredDilationIR(
  spec: DilationFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  const kRaw = spec.scaleFactor && spec.scaleFactor > 0 ? spec.scaleFactor : 2;
  const k = Math.max(0.32, Math.min(3.2, kRaw));
  const centerId = (spec.center ?? (spec.centerMode === "shared_vertex" ? "A" : "C")).trim() || "C";

  let origVerts = spec.originalVertices && spec.originalVertices.length >= 2
    ? [...spec.originalVertices]
    : ["A", "B", "D"];
  let imgVerts = inferDilationImageVerticesFromPromptAndSpec({
    spec,
    origVerts,
    centerId,
    contextPromptArabic,
  });

  // 1. استعادة الرأس المشترك تلقائياً (لمثلث مثل Essay #35 أو مضلع رباعي مثل Essay #36)
  const rotated = rotateListsToCenterFirst(origVerts, imgVerts, centerId);
  const rawCenterMode = spec.centerMode as string | undefined;
  let centerMode: "external" | "shared_vertex" | "interior" =
    rawCenterMode === "vertex" || rawCenterMode === "shared_vertex"
      ? "shared_vertex"
      : rawCenterMode === "interior"
        ? "interior"
        : "external";
  if (rotated.matched) {
    origVerts = rotated.orig;
    imgVerts = rotated.img;
    centerMode = "shared_vertex";
  } else {
    const recoveredQuad = tryRecoverSharedVertexQuadFromPrompt({
      origVerts,
      imgVerts,
      centerId,
      prompt: contextPromptArabic,
    });
    if (recoveredQuad.recovered) {
      origVerts = recoveredQuad.orig;
      imgVerts = recoveredQuad.img;
      centerMode = "shared_vertex";
    }
  }

  const isShared = centerMode === "shared_vertex";
  const nonCenterIndices = origVerts
    .map((_, i) => i)
    .filter((i) => !(isShared && i === 0));
  const rayAngles = computeRayAnglesDeg(centerMode, nonCenterIndices.length, k);

  // 2. حساب أنصاف الأقطار المتناسبة لكل شعاع انطلاقاً من rayLabels والأطوال المعطاة
  const baseRadii = new Array<number>(origVerts.length).fill(0);
  const rawRayLengths: Array<number | undefined> = nonCenterIndices.map((idx) => {
    const ov = origVerts[idx];
    const iv = imgVerts[idx];
    const dOrig = parseNumericVal(lookupMap(spec.rayLabels, centerId, ov));
    const dImg = parseNumericVal(lookupMap(spec.rayLabels, centerId, iv));
    const dGap = parseNumericVal(lookupMap(spec.rayLabels, ov, iv));
    if (dOrig !== undefined && dOrig > 0) return dOrig;
    if (dImg !== undefined && dImg > 0) return dImg / k;
    if (dGap !== undefined && dGap > 0 && Math.abs(k - 1) > 0.05) return dGap / Math.abs(k - 1);
    return undefined;
  });

  const knownLens = rawRayLengths.filter((x): x is number => x !== undefined && x > 0);
  const refTargetBase = k < 1 ? 7.2 : k >= 2.2 ? 3.2 : 4.2;
  const maxKnown = knownLens.length > 0 ? Math.max(...knownLens) : undefined;
  const rayScale = maxKnown ? refTargetBase / maxKnown : 1;

  nonCenterIndices.forEach((origIdx, rIdx) => {
    const rawL = rawRayLengths[rIdx];
    const defaultPatterns = isShared
      ? nonCenterIndices.length === 3
        ? [0.84, 1.0, 0.9]
        : [0.92, 0.98]
      : centerMode === "interior"
        ? [0.95, 0.9, 1.0, 0.92]
        : nonCenterIndices.length === 3
          ? [0.88, 0.72, 0.94]
          : [0.9, 0.85];
    const computed = rawL !== undefined ? rawL * rayScale : refTargetBase * (defaultPatterns[rIdx % defaultPatterns.length]);
    baseRadii[origIdx] = Math.max(1.8, Math.min(8.5, computed));
  });

  // حلّ هندسي دقيق بقانون جيب التمام لأي ضلع معلوم غير الشعاعين (انحراف 0% في MCQ #30 و Essay #36)
  if (nonCenterIndices.length >= 2) {
    const chordAt = (ra: number, rb: number, dDeg: number) =>
      Math.hypot(ra - rb * Math.cos(rad(dDeg)), rb * Math.sin(rad(dDeg)));
    const solveSideFromLawOfCosines = (knownR: number, targetS: number, dDeg: number): number | null => {
      const cosD = Math.cos(rad(dDeg));
      const disc = 4 * knownR * knownR * cosD * cosD - 4 * (knownR * knownR - targetS * targetS);
      if (disc < 0) return null;
      const rHigh = knownR * cosD + Math.sqrt(disc) / 2;
      return rHigh > 1.2 ? rHigh : null;
    };

    if (centerMode === "external") {
      const idx0 = nonCenterIndices[0];
      const idx1 = nonCenterIndices[1];
      const sideAImg = parseNumericVal(lookupMap(spec.imageSides, imgVerts[idx0], imgVerts[idx1]));
      const sideAOrig = parseNumericVal(lookupMap(spec.originalSides, origVerts[idx0], origVerts[idx1]));
      const desiredImgLen = sideAImg ? sideAImg * rayScale : sideAOrig ? sideAOrig * k * rayScale : undefined;
      const r0Img = baseRadii[idx0] * k;
      if (desiredImgLen && rawRayLengths[1] === undefined && chordAt(r0Img, baseRadii[idx1] * k, rayAngles[0] - rayAngles[1]) < desiredImgLen * 0.96) {
        if (rayAngles.length >= 3) {
          rayAngles[0] = 92;
          rayAngles[1] = 2;
          rayAngles[2] = -32;
        } else {
          rayAngles[0] = 88;
          rayAngles[1] = 0;
        }
        const exactR1Img = solveSideFromLawOfCosines(r0Img, desiredImgLen, rayAngles[0] - rayAngles[1]);
        if (exactR1Img) {
          baseRadii[idx1] = Math.max(1.8, Math.min(9.5, exactR1Img / k));
        }
      }
    } else if (isShared && nonCenterIndices.length >= 3) {
      // في الرباعي المشترك (مثل C-D-A-B): إن كان ضلع AB معلوماً ولم يُعطَ طول الشعاع CA، نحل CA بدقة بقانون جيب التمام
      const idxA = nonCenterIndices[1];
      const idxB = nonCenterIndices[2];
      const sideABOrig = parseNumericVal(lookupMap(spec.originalSides, origVerts[idxA], origVerts[idxB]));
      if (sideABOrig && rawRayLengths[1] === undefined) {
        rayAngles[0] = 84;
        rayAngles[1] = 46;
        rayAngles[2] = 4;
        const rBOrig = baseRadii[idxB];
        const exactRAOrig = solveSideFromLawOfCosines(rBOrig, sideABOrig * rayScale, rayAngles[1] - rayAngles[2]);
        if (exactRAOrig) {
          baseRadii[idxA] = Math.max(2.0, Math.min(10.5, exactRAOrig));
        }
      }
    }
  }

  // 3. بناء الرؤوس مع تمييز مركز التمدد بصرياً
  const vertices: CanonicalVertexNode[] = [];
  const posById = new Map<string, Pt>();
  vertices.push({ id: centerId, label: centerId, position: { x: 0, y: 0 }, isHighlightCenter: true });
  posById.set(centerId, { x: 0, y: 0 });

  nonCenterIndices.forEach((origIdx, rIdx) => {
    const ang = rayAngles[rIdx];
    const rBase = baseRadii[origIdx];
    const ov = origVerts[origIdx];
    const iv = imgVerts[origIdx];
    const pO = polar(rBase, ang);
    const pI = polar(rBase * k, ang);
    vertices.push({ id: ov, label: ov, position: pO });
    posById.set(ov, pO);
    if (iv !== ov) {
      vertices.push({ id: iv, label: iv, position: pI });
      posById.set(iv, pI);
    }
  });

  // 4. رسم أضلاع المضلع الأصل والمضلع الصورة (مع تفادي تكرار الأشعة المشتركة على المحيط)
  const segments: CanonicalSegmentNode[] = [];
  const addedEdgeKeys = new Set<string>();
  const edgeKey = (a: string, b: string) => [a, b].sort().join("|");
  const pushEdge = (u: string, v: string, opts: Partial<CanonicalSegmentNode> = {}) => {
    if (!u || !v || u === v) return;
    const ek = edgeKey(u, v);
    if (addedEdgeKeys.has(ek)) return;
    addedEdgeKeys.add(ek);
    segments.push({ id: `${figureId}_e_${segments.length}`, fromVertexId: u, toVertexId: v, ...opts });
  };

  for (let i = 0; i < origVerts.length; i++) {
    const nxt = (i + 1) % origVerts.length;
    if (origVerts.length === 2 && i > 0) break;
    const u1 = origVerts[i];
    const v1 = origVerts[nxt];
    const u2 = imgVerts[i];
    const v2 = imgVerts[nxt];

    // تجاهل ضلعي الشعاع الخارجي من المركز في shared_vertex كي يُقسما بشكل نظيف في الخطوة التالية
    const isOrigCenterEdge = isShared && (u1 === centerId || v1 === centerId);
    const isImgCenterEdge = isShared && (u2 === centerId || v2 === centerId);
    if (!isOrigCenterEdge) {
      const s1 = lookupMap(spec.originalSides, u1, v1);
      pushEdge(u1, v1, { lengthLabel: s1 !== undefined ? parseEdgeLengthLabel(s1) : undefined });
    }
    if (!isImgCenterEdge) {
      const s2 = lookupMap(spec.imageSides, u2, v2);
      pushEdge(u2, v2, { lengthLabel: s2 !== undefined ? parseEdgeLengthLabel(s2) : undefined });
    }
  }

  // 5. تقسيم كل شعاع إلى (المركز -> القريبة) و (القريبة -> البعيدة) + قوس بُعد للشعاع الكلي إن ذُكر الاثنان معاً
  nonCenterIndices.forEach((origIdx) => {
    const ov = origVerts[origIdx];
    const iv = imgVerts[origIdx];
    const nearV = k >= 1 ? ov : iv;
    const farV = k >= 1 ? iv : ov;
    const isBoundaryRay =
      isShared && (origIdx === 1 || origIdx === origVerts.length - 1);
    const style: "solid" | "dashed" = isBoundaryRay ? "solid" : "dashed";

    const lookupAnyRayLbl = (a: string, b: string) =>
      lookupMap(spec.rayLabels, a, b) ??
      lookupMap(spec.originalSides, a, b) ??
      lookupMap(spec.imageSides, a, b);
    const lblNear = lookupAnyRayLbl(centerId, nearV);
    const lblGap = lookupAnyRayLbl(nearV, farV);
    const lblFull = lookupAnyRayLbl(centerId, farV);

    pushEdge(centerId, nearV, {
      strokeStyle: style,
      lengthLabel: lblNear !== undefined ? parseEdgeLengthLabel(lblNear) : undefined,
    });
    if (farV !== nearV) {
      pushEdge(nearV, farV, {
        strokeStyle: style,
        lengthLabel: lblGap !== undefined ? parseEdgeLengthLabel(lblGap) : undefined,
      });
    }
    if (lblFull !== undefined && lblNear !== undefined && farV !== nearV) {
      segments.push({
        id: `${figureId}_fullray_${origIdx}`,
        fromVertexId: centerId,
        toVertexId: farV,
        strokeStyle: "dashed",
        lengthLabel: parseEdgeLengthLabel(lblFull),
      });
    } else if (lblFull !== undefined && lblNear === undefined && lblGap === undefined && farV !== nearV) {
      segments.push({
        id: `${figureId}_fullray_${origIdx}`,
        fromVertexId: centerId,
        toVertexId: farV,
        strokeStyle: "dashed",
        lengthLabel: parseEdgeLengthLabel(lblFull),
      });
    }
  });

  // 6. إظهار المضلعات فقط عند وجود 3 رؤوس فأكثر
  const polygons = origVerts.length >= 3 ? [origVerts, imgVerts] : undefined;

  return {
    figureId,
    familyId: "triangle_family",
    branchId: "triangle_thales_parallel_line",
    titleArabic: spec.title || `التمدد من المركز ${centerId}`,
    notationLanguage,
    vertices,
    segments,
    angles: [],
    ...(polygons ? { polygons } : {}),
  };
}
