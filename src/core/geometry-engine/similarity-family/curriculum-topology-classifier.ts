/**
 * @file curriculum-topology-classifier.ts
 * @description مصنّف الهيئات المنهجية المصرية لمسائل المثلثات والتشابه والتطابق (المرحلة 3):
 * يصنّف المسألة حتمياً إلى إحدى الهيئات القياسية الثماني بناءً على تقاطع مجموعات الرؤوس
 * والعلاقات الهندسية (توازٍ، تعامد إقليدس، تقاطع مقص، تطابق زوايا عكسية).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 270 سطراً).
 */

import { convertGeometryLatexToPlainText } from "../description-intake/geometry-latex-to-plain-normalizer";
import { restructureGeometryClauses } from "../description-intake/geometry-clause-restructurer";
import { extractOrderedSimilarityTriangles } from "../description-intake/problem-geometry-context-extractor";
import { normalizeLabelKey } from "../fact-compositor/geo-label-utils";
import { parseGeoFactString } from "../fact-compositor/geo-fact-parser";
import type { GeoFact } from "../fact-compositor/geo-fact-types";
import {
  detectExtendedPrep3SimilarityTopology,
  type ExtendedPrep3Topology,
} from "./prep3-extended-topology-detector";

export const MODULE_ID_CURRICULUM_TOPOLOGY_CLASSIFIER =
  "curriculum_topology_classifier" as const;

export type CurriculumGeometryTopology =
  | ExtendedPrep3Topology
  | "disjoint_two_triangles"
  | "thales_parallel_in_triangle"
  | "antiparallel_in_triangle"
  | "hourglass_intersecting_chords"
  | "shared_vertex_secant_triangle"
  | "adjacent_ray_bisector_triangles"
  | "euclid_right_triangle_altitude"
  | "applied_shadow_height_triangles"
  | "unknown_topology";

export interface TopologyClassificationResult {
  readonly topology: CurriculumGeometryTopology;
  readonly confidence: number;
  readonly sharedVertices: readonly string[];
  readonly primaryTri?: readonly string[];
  readonly secondaryTri?: readonly string[];
  readonly intersectionPoint?: string;
  readonly altitudePoint?: string;
  readonly notes: readonly string[];
}

const APPLIED_SHADOW_RE =
  /سارية|عمود\s*إنارة|شجرة|رجل.*ظله?|برج|ارتفاع\s*مبنى|مئذنة|ظل\s*شجرة|مسائل\s*الظل/i;

const EUCLID_RE =
  /إقليدس|اقليدس|عمود.*من\s*رأس\s*القائمة|قائم.*وعمود\s*ساقط\s*على\s*الوتر|مسقط.*على\s*الوتر/i;

const HOURGLASS_KEYWORDS_RE =
  /∩|مقص|فراشة|متقابل(?:ان|تان|ين|ة)?\s*بالرأس|قطران\s*يتقاطعان|يتقاطعان\s*(?:في|عند)/i;

/**
 * يصنّف المسألة الهندسية إلى إحدى الهيئات القياسية الثماني.
 */
export function classifyCurriculumGeometryTopology(
  rawInput: string | readonly GeoFact[]
): TopologyClassificationResult {
  // تحويل المدخل إلى نص وحقائق
  const text =
    typeof rawInput === "string"
      ? convertGeometryLatexToPlainText(rawInput)
      : rawInput.map((f) => JSON.stringify(f)).join(" ");
  const premisesText = text.replace(
    /(?:المطلوب|أثبت\s*أن|اثبت\s*ان|إثبات\s*أن|اثبات\s*ان|برهن\s*أن|أوجد|اوجد|احسب)\s*[:：]?[\s\S]*$/i,
    ""
  );
  const facts =
    typeof rawInput === "string"
      ? restructureGeometryClauses(text)
          .split(/\s*[;؛\n،,]+\s*/)
          .map((c) => parseGeoFactString(c.trim()))
          .filter((f): f is GeoFact => f !== null)
      : [...rawInput];

  // 0. الهيئات الممتدة للصف الثالث الإعدادي (التمدد الهندسي، تشابه المضلعات الرباعية، قاطعا الدائرة)
  const extTopology = detectExtendedPrep3SimilarityTopology(text);
  if (extTopology) {
    return {
      topology: extTopology,
      confidence: 0.96,
      sharedVertices: [],
      notes: [`هيئة 3ع متخصصة: ${extTopology}`],
    };
  }

  // 1. فحص مسائل الظل والارتفاع الحياتية
  if (APPLIED_SHADOW_RE.test(text)) {
    return {
      topology: "applied_shadow_height_triangles",
      confidence: 0.95,
      sharedVertices: [],
      notes: ["مسألة تشابه تطبيقية حياتية (ظل وارتفاع أو عمود إنارة)."],
    };
  }

  // 2. فحص تقاطع القطعتين في نقطة (الساعة الرملية / المقص / الفراشة) مع استثناء المتوسطات والمضلعات
  const isMedianOrPolygonCtx = /متوسط|منتصف|خماسي|سداسي|سباعي|ثماني|مضلع\s*منتظم|مثلثاً\s*كبيراً/i.test(premisesText);
  const intersectFacts = facts.filter(
    (f): f is Extract<GeoFact, { k: "intersect" }> => f.k === "intersect"
  );
  if (intersectFacts.length > 0 && !isMedianOrPolygonCtx) {
    const inter = intersectFacts[0];
    return {
      topology: "hourglass_intersecting_chords",
      confidence: 0.95,
      sharedVertices: [inter.p],
      intersectionPoint: inter.p,
      notes: [`تقاطع قطعتين في النقطة ${inter.p} (هيئة الساعة الرملية / المقص).`],
    };
  }

  if (HOURGLASS_KEYWORDS_RE.test(premisesText) && !isMedianOrPolygonCtx) {
    const mP =
      premisesText.match(
        /(?:[A-Za-z]{2}\s*∩\s*[A-Za-z]{2}\s*=|يتقاطعان\s*(?:في|عند)|متقابل(?:ان|تان|ين|ة)?\s*بالرأس)\s*(?:في|عند)?\s*(?:النقطة\s+)?\{?\s*([A-Za-z]|[أ-ي]ـ?)\s*\}?/i
      ) || premisesText.match(/∩\s*[A-Za-z]{2}\s*=\s*\{?\s*([A-Za-z]|[أ-ي]ـ?)\s*\}?/i);
    const p = mP ? normalizeLabelKey(mP[1]) : "M";
    return {
      topology: "hourglass_intersecting_chords",
      confidence: 0.92,
      sharedVertices: [p],
      intersectionPoint: p,
      notes: [`تقابل بالرأس أو مقص متقاطع عند النقطة ${p}.`],
    };
  }

  // 3. فحص تشابه إقليدس (مثلث قائم مع عمود ساقط من رأس القائمة على الوتر)
  const perpFacts = facts.filter((f): f is Extract<GeoFact, { k: "perp" }> => f.k === "perp");
  const hasEuclidKeyword = EUCLID_RE.test(text);
  const altitudeFoot = perpFacts.find(
    (p) => p.foot || text.includes(`${p.a[0]} ⊥`) || text.includes(`${p.a[1]} ⊥`)
  );

  if (hasEuclidKeyword || (perpFacts.length > 0 && /قائم/i.test(text) && altitudeFoot && (hasEuclidKeyword || !/متساوي\s*الساقين|متوسط/i.test(text)))) {
    const altM =
      text.match(/(?:العمود|عمود)?\s*([A-Za-z]{2}|(?:[أ-ي]ـ?\s*){2})\s*⊥/i) ||
      text.match(/العمود\s*([A-Za-z]{2})/i);
    const altPt =
      altitudeFoot?.foot ||
      altitudeFoot?.a[1] ||
      (altM ? normalizeLabelKey(altM[1].replace(/\s+/g, "").slice(-1)) : hasEuclidKeyword ? "D" : undefined);
    const rightApexM = text.match(/قائم(?:\s*الزاوية)?\s*(?:في|عند)\s*([A-Za-z]|[أ-ي]ـ?)/i);
    const apex = rightApexM ? normalizeLabelKey(rightApexM[1]) : "A";
    const mainTriM = premisesText.match(/(?:مثلث|Δ)\s*([A-Za-z]{3})/i);
    const o = mainTriM ? [mainTriM[1][0], mainTriM[1][1], mainTriM[1][2]].filter((l) => l !== apex) : [];
    const primaryTri: readonly [string, string, string] = o.length === 2 ? [apex, o[0], o[1]] : [apex, "B", "C"];

    return {
      topology: "euclid_right_triangle_altitude",
      confidence: 0.92,
      sharedVertices: altitudeFoot ? [altitudeFoot.a[0], altitudeFoot.a[1]] : altPt ? [altPt] : [],
      altitudePoint: altPt,
      primaryTri,
      notes: ["تشابه المثلث القائم الزاوية وتطبيقات نظرية إقليدس."],
    };
  }

  // 3.5 فحص المثلث المتداخل لطاليس أو القاطع العكسي (من المعطيات أولاً لمنع التباس مثلث المطلوب)
  const cutEntries = [
    ...Array.from(premisesText.matchAll(/([A-Za-z])\s*(?:∈|ينتمي|منتصف|على)\s*([A-Za-z]{2})/gi)).map((m) => ({
      cut: m[1].toUpperCase(),
      seg: m[2].toUpperCase(),
    })),
    ...Array.from(premisesText.matchAll(/يقطع\s+([A-Za-z]{2})\s+في\s+([A-Za-z])/gi)).map((m) => ({
      cut: m[2].toUpperCase(),
      seg: m[1].toUpperCase(),
    })),
  ];
  const cuts = cutEntries.map((c) => c.cut);
  const isNestedCut =
    cuts.length >= 2 &&
    (!isMedianOrPolygonCtx || /تشابه|~|\/\/|يوازي|توازي|رباعي\s*دائري/i.test(text));
  const hasParallel = facts.some((f) => f.k === "parallel") || /\/\/|يوازي|توازي/.test(premisesText);
  const hasAntiparallelAngle =
    /∠\s*([A-Za-z]{3})\s*=\s*(?:∠\s*)?([A-Za-z]{1,3})|m\s*\(\s*∠\s*([A-Za-z]{3})\s*\)\s*=\s*m\s*\(\s*∠\s*([A-Za-z]{1,3})\s*\)|ق\s*\(\s*∠\s*([A-Za-z]{3})\s*\)\s*=\s*ق\s*\(\s*∠\s*([A-Za-z]{1,3})\s*\)/i.test(premisesText);
  const hasNestedSidePieces = cutEntries.length >= 2 && /Δ\s*[A-Z]{3}\s*~\s*Δ\s*[A-Z]{3}|تشابه|رباعي\s*دائري/i.test(text);

  if (isNestedCut && (hasParallel || hasAntiparallelAngle || hasNestedSidePieces)) {
    const mainTriM = premisesText.match(/(?:مثلث|Δ)\s*([A-Za-z]{3})/i);
    const rawTri: readonly [string, string, string] = mainTriM
      ? [mainTriM[1][0], mainTriM[1][1], mainTriM[1][2]]
      : ["A", "B", "C"];
    const sharedSideVert = rawTri.find((v) => cutEntries[0].seg.includes(v) && cutEntries[1].seg.includes(v)) ?? rawTri[0];
    const others = rawTri.filter((v) => v !== sharedSideVert);
    const orderedMainTri: readonly [string, string, string] = [sharedSideVert, others[0] || "B", others[1] || "C"];
    return {
      topology: hasParallel && !hasAntiparallelAngle ? "thales_parallel_in_triangle" : "antiparallel_in_triangle",
      confidence: 0.95,
      sharedVertices: [sharedSideVert],
      primaryTri: orderedMainTri,
      secondaryTri: [sharedSideVert, cuts[0] || "D", cuts[1] || "E"] as const,
      notes: [hasParallel && !hasAntiparallelAngle ? "توازٍ داخل المثلث بنظرية طاليس." : "قاطع عكسي داخل المثلث."],
    };
  }

  // 4. فحص علاقة تشابه أو تطابق صريحة مع ترتيب الرؤوس
  const simFact = facts.find(
    (f): f is Extract<GeoFact, { k: "similarity" | "congruence" }> =>
      f.k === "similarity" || f.k === "congruence"
  );
  const sim =
    extractOrderedSimilarityTriangles(text) ||
    (simFact ? { tri1: simFact.tri1, tri2: simFact.tri2, isCongruence: simFact.k === "congruence" } : null);

  if (sim) {
    const t1Set = new Set(sim.tri1);
    const shared = sim.tri2.filter((v) => t1Set.has(v));

    // الحالة أ: صفر رؤوس مشتركة ({A,B,C} ∩ {D,E,F} = ∅)
    if (shared.length === 0) {
      return { topology: "disjoint_two_triangles", confidence: 0.98, sharedVertices: [], primaryTri: sim.tri1, secondaryTri: sim.tri2, notes: [`مثلثان منفصلان: Δ${sim.tri1.join("")} و Δ${sim.tri2.join("")}.`] };
    }

    // الحالة ب: رأس مشترك واحد (مثل A)
    if (shared.length === 1) {
      const commonApex = shared[0];
      if (HOURGLASS_KEYWORDS_RE.test(premisesText) && !isMedianOrPolygonCtx) {
        return { topology: "hourglass_intersecting_chords", confidence: 0.95, sharedVertices: [commonApex], primaryTri: sim.tri1, secondaryTri: sim.tri2, intersectionPoint: commonApex, notes: [`مقص متقاطع عند ${commonApex}.`] };
      }

      const isApexFirstInBoth = sim.tri1[0] === commonApex && sim.tri2[0] === commonApex;
      const isApexLastInBoth = sim.tri1[sim.tri1.length - 1] === commonApex && sim.tri2[sim.tri2.length - 1] === commonApex;
      const hasParallelFact = facts.some((f) => f.k === "parallel") || /\/\/|يوازي|توازي/.test(premisesText);
      const isAntiparallelOrder =
        /ADE\s*~\s*ACB|ACB\s*~\s*ADE/i.test(text) ||
        /غير\s*مواز|معكوس|عكسي/i.test(text) ||
        (sim.tri1[0] === commonApex &&
          sim.tri2[0] === commonApex &&
          ((sim.tri1[1] === "D" && sim.tri2[1] === "C") || (sim.tri1[1] === "E" && sim.tri2[1] === "B") || (sim.tri1[1] === "X" && sim.tri2[1] === "C")));

      if (isAntiparallelOrder) {
        return { topology: "antiparallel_in_triangle", confidence: 0.95, sharedVertices: [commonApex], primaryTri: sim.tri1, secondaryTri: sim.tri2, notes: [`قاطع عكسي عند ${commonApex}.`] };
      }
      return { topology: "thales_parallel_in_triangle", confidence: isApexFirstInBoth || isApexLastInBoth || hasParallelFact ? 0.95 : 0.85, sharedVertices: [commonApex], primaryTri: sim.tri1, secondaryTri: sim.tri2, notes: [`طاليس عند ${commonApex}.`] };
    }

    // الحالة ج: رأسان مشتركان والرابع على الضلع (مثل ΔABC ~ ΔDBA)
    if (shared.length === 2) {
      return { topology: "shared_vertex_secant_triangle", confidence: 0.94, sharedVertices: shared, primaryTri: sim.tri1, secondaryTri: sim.tri2, notes: [`مثلثان يشتركان في ضلع/رأسين: (${shared.join("، ")}).`] };
    }
  }

  // 5. فحص التوازي لطاليس عند وجود نص صريح
  if ((facts.some((f) => f.k === "parallel") || /\/\/|يوازي/.test(text)) && /طاليس/i.test(text)) {
    return { topology: "thales_parallel_in_triangle", confidence: 0.88, sharedVertices: [], notes: ["توازي طاليس."] };
  }

  // 6. فحص منصف زاوية يربط بين مثلثين متجاورين
  const bisectorFact = facts.find((f): f is Extract<GeoFact, { k: "bisector" }> => f.k === "bisector");
  if (bisectorFact && /ينصف|منصف\s*الزاوية/.test(text)) {
    return { topology: "adjacent_ray_bisector_triangles", confidence: 0.85, sharedVertices: [bisectorFact.vertex], notes: ["منصف زاوية يربط مثلثين متجاورين."] };
  }

  // 7. مثلثان متشابهان بدون علاقة ترتيبية صريحة
  if (/مثلثان\s*متشابهان|مثلثين\s*متشابهين|تشابه\s*مثلثين/i.test(text)) {
    return { topology: "disjoint_two_triangles", confidence: 0.85, sharedVertices: [], notes: ["مثلثان متشابهان منفصلان."] };
  }

  return { topology: "unknown_topology", confidence: 0.0, sharedVertices: [], notes: ["لم يتم التعرف على هيئة هندسية قياسية."] };
}
