/**
 * @file structured-circular-sector-figure-builder.ts
 * @description الباني الحتمي المتجهي لقالب القطاع الدائري والقطعة الدائرية والحلقة الدائرية (`circular_sector`)
 * لمنهج الثالث الإعدادي (ترم ٢) والأول الثانوي (ترم ٢) مع دعم الأرقام المشرقية/الغربية و`polylabel`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import polylabel from "polylabel";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  localizeGeometricVertexLabelSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { CircularSectorFigureSpec } from "./structured-curriculum-expansion-spec-types";

export const MODULE_ID_STRUCTURED_CIRCULAR_SECTOR_FIGURE_BUILDER =
  "structured_circular_sector_figure_builder" as const;

const degToRad = (d: number) => (d * Math.PI) / 180;
const r1 = (n: number) => Number(n.toFixed(1));

export function buildStructuredCircularSectorIR(
  spec: CircularSectorFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage = "english",
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  const mode = spec.mode ?? "sector";
  const w = 230;
  const h = 165;
  const cx = 115;
  const cy = 84;
  const R = 58;
  const fmt = (s: string | number) => formatNumeralsByModeSSOT(String(s), numeralMode);
  const vLbl = (s: string) => localizeGeometricVertexLabelSSOT(s, notationLanguage);
  const centerLbl = vLbl(spec.center?.trim() || "M");
  const isShaded = spec.shaded !== false;
  const parts: string[] = [];

  if (mode === "annulus") {
    const outerVal = spec.radius && spec.radius > 0 ? spec.radius : 10;
    const innerVal = spec.innerRadius && spec.innerRadius > 0 && spec.innerRadius < outerVal ? spec.innerRadius : outerVal * 0.55;
    const rIn = Math.max(16, Math.min(R - 10, (innerVal / outerVal) * R));
    const fillAttr = isShaded ? `fill="#0D9488" fill-opacity="0.22" fill-rule="evenodd"` : `fill="none"`;
    const outerPath = `M ${cx - R} ${cy} A ${R} ${R} 0 1 0 ${cx + R} ${cy} A ${R} ${R} 0 1 0 ${cx - R} ${cy} Z`;
    const innerPath = `M ${cx - rIn} ${cy} A ${rIn} ${rIn} 0 1 1 ${cx + rIn} ${cy} A ${rIn} ${rIn} 0 1 1 ${cx - rIn} ${cy} Z`;
    parts.push(`<path d="${outerPath} ${innerPath}" ${fillAttr} stroke="#0F172A" stroke-width="1.8" />`);
    // Radii lines
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${r1(cx + rIn)}" y2="${cy}" stroke="#0F172A" stroke-width="1.4" />`);
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${r1(cx - R * Math.cos(degToRad(35)))}" y2="${r1(cy - R * Math.sin(degToRad(35)))}" stroke="#0D9488" stroke-width="1.5" />`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="2.6" fill="#0F172A" />`);
    parts.push(`<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0F172A">${centerLbl}</text>`);

    const innerLbl = spec.innerRadiusLabel !== undefined ? fmt(spec.innerRadiusLabel) : spec.innerRadius !== undefined ? `${fmt(spec.innerRadius)} سم` : "";
    const outerLbl = spec.radiusLabel !== undefined ? fmt(spec.radiusLabel) : spec.radius !== undefined ? `${fmt(spec.radius)} سم` : "";
    if (innerLbl) {
      parts.push(`<text x="${r1(cx + rIn / 2)}" y="${cy - 5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${innerLbl}</text>`);
    }
    if (outerLbl) {
      const lx = r1(cx - R * 0.56 * Math.cos(degToRad(35)) - 6);
      const ly = r1(cy - R * 0.56 * Math.sin(degToRad(35)) - 5);
      parts.push(`<text x="${lx}" y="${ly}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0D9488" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${outerLbl}</text>`);
    }
  } else {
    const rawAng = spec.angleDeg && spec.angleDeg > 5 && spec.angleDeg < 355 ? spec.angleDeg : 90;
    const half = degToRad(rawAng / 2);
    const startRad = Math.PI / 2 - half;
    const endRad = Math.PI / 2 + half;
    const ax = r1(cx + R * Math.cos(startRad));
    const ay = r1(cy - R * Math.sin(startRad));
    const bx = r1(cx + R * Math.cos(endRad));
    const by = r1(cy - R * Math.sin(endRad));
    const largeArc = rawAng > 180 ? 1 : 0;

    if (spec.showFullCircle !== false) {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#94A3B8" stroke-width="1.15" stroke-dasharray="4,3" />`);
    }

    if (mode === "sector") {
      const d = `M ${cx} ${cy} L ${ax} ${ay} A ${R} ${R} 0 ${largeArc} 0 ${bx} ${by} Z`;
      parts.push(`<path d="${d}" fill="${isShaded ? "#0D9488" : "none"}" fill-opacity="${isShaded ? "0.18" : "0"}" stroke="#0F172A" stroke-width="1.85" stroke-linejoin="round" />`);
    } else {
      // segment
      const dSeg = `M ${ax} ${ay} A ${R} ${R} 0 ${largeArc} 0 ${bx} ${by} Z`;
      parts.push(`<path d="${dSeg}" fill="${isShaded ? "#0D9488" : "none"}" fill-opacity="${isShaded ? "0.24" : "0"}" stroke="#0F172A" stroke-width="1.85" stroke-linejoin="round" />`);
      parts.push(`<line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="#0F172A" stroke-width="1.35" stroke-dasharray="3,2.5" />`);
      parts.push(`<line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" stroke="#0F172A" stroke-width="1.35" stroke-dasharray="3,2.5" />`);
    }

    // Angle indicator
    if (Math.abs(rawAng - 90) < 0.8) {
      const s = 10;
      const p1x = cx + s * Math.cos(startRad);
      const p1y = cy - s * Math.sin(startRad);
      const p2x = cx + s * Math.cos(endRad);
      const p2y = cy - s * Math.sin(endRad);
      const px = cx + s * (Math.cos(startRad) + Math.cos(endRad));
      const py = cy - s * (Math.sin(startRad) + Math.sin(endRad));
      parts.push(`<path d="M ${r1(p1x)} ${r1(p1y)} L ${r1(px)} ${r1(py)} L ${r1(p2x)} ${r1(p2y)}" fill="none" stroke="#0D9488" stroke-width="1.4" />`);
    } else {
      const ar = 17;
      const s1x = r1(cx + ar * Math.cos(startRad));
      const s1y = r1(cy - ar * Math.sin(startRad));
      const s2x = r1(cx + ar * Math.cos(endRad));
      const s2y = r1(cy - ar * Math.sin(endRad));
      parts.push(`<path d="M ${s1x} ${s1y} A ${ar} ${ar} 0 ${largeArc} 0 ${s2x} ${s2y}" fill="none" stroke="#0D9488" stroke-width="1.4" />`);
    }

    const angTxt = spec.angleLabel !== undefined ? fmt(spec.angleLabel) : `${fmt(rawAng)}°`;
    const angY = Math.abs(rawAng - 90) < 0.8 ? cy - 22 : cy - 24;
    parts.push(`<text x="${cx}" y="${angY}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0D9488" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${angTxt}</text>`);

    // Center & Rim points
    const [eA, eB] = spec.chordEndpoints ?? ["A", "B"];
    parts.push(`<circle cx="${cx}" cy="${cy}" r="2.4" fill="#0F172A" />`);
    parts.push(`<circle cx="${ax}" cy="${ay}" r="2.2" fill="#0F172A" />`);
    parts.push(`<circle cx="${bx}" cy="${by}" r="2.2" fill="#0F172A" />`);
    parts.push(`<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0F172A">${centerLbl}</text>`);
    parts.push(`<text x="${r1(ax + 10 * Math.cos(startRad))}" y="${r1(ay - 10 * Math.sin(startRad) + 3)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0D9488">${vLbl(eA)}</text>`);
    parts.push(`<text x="${r1(bx + 10 * Math.cos(endRad))}" y="${r1(by - 10 * Math.sin(endRad) + 3)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0D9488">${vLbl(eB)}</text>`);

    // Radius label
    const radTxt = spec.radiusLabel !== undefined ? fmt(spec.radiusLabel) : spec.radius !== undefined ? `${fmt(spec.radius)} سم` : "";
    if (radTxt) {
      const mx = r1((cx + ax) / 2 + 12 * Math.sin(startRad));
      const my = r1((cy + ay) / 2 + 12 * Math.cos(startRad));
      parts.push(`<text x="${mx}" y="${my}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${radTxt}</text>`);
    }

    // Arc label
    if (spec.arcLabel !== undefined) {
      parts.push(`<text x="${cx}" y="${r1(cy - R - 8)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0D9488" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${fmt(spec.arcLabel)}</text>`);
    }

    // Chord label
    if (mode === "segment" && spec.chordLabel !== undefined) {
      parts.push(`<text x="${cx}" y="${r1((ay + by) / 2 + 12)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${fmt(spec.chordLabel)}</text>`);
    }

    // Optional shaded region label via polylabel
    if (spec.regionLabel) {
      const polyRing: Array<[number, number]> = mode === "sector" ? [[cx, cy]] : [];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = startRad + ((endRad - startRad) * i) / steps;
        polyRing.push([cx + R * Math.cos(t), cy - R * Math.sin(t)]);
      }
      polyRing.push(polyRing[0]);
      const bestPt = polylabel([polyRing], 1.0);
      parts.push(`<text x="${r1(bestPt[0])}" y="${r1(bestPt[1] + 3)}" text-anchor="middle" font-size="8.8" font-weight="800" fill="#0F172A" paint-order="stroke" stroke="#FFFFFF" stroke-width="2.5">${fmt(spec.regionLabel)}</text>`);
    }
  }

  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" style="max-height:100%;direction:ltr" class="w-full h-auto select-none">${parts.join("")}</svg>`;

  return {
    figureId,
    familyId: "circle_family",
    branchId: "circle_base_radius_chord",
    titleArabic: spec.title || (mode === "annulus" ? "حلقة دائرية" : mode === "segment" ? "قطعة دائرية" : "قطاع دائري"),
    notationLanguage,
    vertices: [{ id: "M", label: centerLbl, position: { x: 0, y: 0 } }],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}
