/**
 * @file structured-venn-sets-figure-builder.ts
 * @description الباني المتجهي لأشكال فن للمجموعات (`venn_diagram` — 1ع):
 * يدعم مجموعة واحدة أو مجموعتين أو 3 مجموعات مع تعقيم XML، دعم الأرقام الشرقية والغربية، والتظليل وجميع مناطق الـ 3 مجموعات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 205 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { VennDiagramFigureSpec } from "./structured-extended-geometry-spec-types";

export const MODULE_ID_STRUCTURED_VENN_SETS_FIGURE_BUILDER =
  "structured_venn_sets_figure_builder" as const;

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatRegionVal(
  v: string | readonly (string | number)[] | undefined,
  numeralMode: NumeralDisplayMode
): string {
  if (v === undefined) return "";
  const raw = Array.isArray(v) ? v.join("، ") : String(v).trim();
  return escXml(formatNumeralsByModeSSOT(raw, numeralMode));
}

function pickRegionFontSize(txt: string, isCenter = false): number {
  const len = txt.trim().length;
  if (len <= 4) return 16;
  if (len <= 7) return isCenter ? 13.5 : 14.5;
  if (len <= 11) return isCenter ? 12.5 : 13;
  return 12;
}

export function buildStructuredVennDiagramIR(
  spec: VennDiagramFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = notationLanguage === "arabic" ? "eastern" : "western"
): CanonicalGeometryFigureIR {
  const setsCount =
    spec.setsCount ??
    ((spec.setLabels?.length ?? 0) >= 3 ? 3 : (spec.setLabels?.length ?? 0) === 1 ? 1 : 2);
  const relation = spec.relation ?? "intersecting";
  const labels = (
    spec.setLabels ?? (setsCount === 3 ? ["A", "B", "C"] : setsCount === 1 ? ["X"] : ["X", "Y"])
  ).map((l) => escXml(String(l)));
  const univ = escXml(spec.universalLabel ?? (notationLanguage === "arabic" ? "ش" : "U"));
  const r = spec.regions ?? ({} as Record<string, string | readonly (string | number)[] | undefined>);
  const rAny = r as Readonly<Record<string, string | readonly (string | number)[] | undefined>>;
  const w = setsCount === 1 ? 220 : setsCount === 3 ? 256 : 248;
  const h =
    setsCount === 1
      ? spec.title ? 168 : 148
      : setsCount === 3
        ? spec.title ? 216 : 196
        : spec.title ? 172 : 152;
  const parts: string[] = [];

  if (spec.title) {
    parts.push(
      `<text x="${w / 2}" y="17" text-anchor="middle" font-size="13.5" font-weight="800" fill="#0F172A">${escXml(formatNumeralsByModeSSOT(spec.title, numeralMode))}</text>`
    );
  }
  const topY = spec.title ? 24 : 8;
  const boxH = h - topY - 8;
  const fillCol = "#BFDBFE";
  if (spec.shade === "complement") {
    parts.push(`<rect x="8" y="${topY}" width="${w - 16}" height="${boxH}" rx="10" fill="${fillCol}" fill-opacity="0.65" stroke="#334155" stroke-width="1.6" />`);
  } else {
    parts.push(`<rect x="8" y="${topY}" width="${w - 16}" height="${boxH}" rx="10" fill="#FFFFFF" stroke="#334155" stroke-width="1.6" />`);
  }
  parts.push(`<text x="18" y="${topY + 19}" font-size="13.5" font-weight="900" fill="#0F172A">${univ}</text>`);

  if (setsCount === 1) {
    const cx = 110, cy = topY + boxH / 2 + 8, rad = 52;
    const fill = spec.shade === "union" || spec.shade === "left_only" ? fillCol : spec.shade === "complement" ? "#FFFFFF" : "none";
    const insideTxt = formatRegionVal(r.leftOnly ?? r.inside, numeralMode);
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" fill-opacity="${fill === "none" ? 0 : 0.72}" stroke="#1D4ED8" stroke-width="2" />`,
      `<text x="${cx}" y="${cy - rad - 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#1D4ED8">${labels[0] ?? "X"}</text>`,
      `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="${pickRegionFontSize(insideTxt)}" font-weight="800" direction="ltr" unicode-bidi="isolate" fill="#0F172A">${insideTxt}</text>`
    );
  } else if (setsCount === 2) {
    const cy = topY + boxH / 2 + 8;
    const c1 = relation === "disjoint" ? { x: 74, y: cy, r: 46 } : relation === "subset" ? { x: 124, y: cy, r: 58 } : { x: 88, y: cy, r: 54 };
    const c2 = relation === "disjoint" ? { x: 174, y: cy, r: 46 } : relation === "subset" ? { x: 134, y: cy + 4, r: 34 } : { x: 160, y: cy, r: 54 };

    let defs = `<clipPath id="${figureId}_va"><circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" /></clipPath>`;
    if (spec.shade === "intersection") {
      parts.push(`<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="${fillCol}" fill-opacity="0.75" clip-path="url(#${figureId}_va)" />`);
    } else if (spec.shade === "union") {
      parts.push(
        `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="${fillCol}" fill-opacity="0.68" />`,
        `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="${fillCol}" fill-opacity="0.68" />`
      );
    } else if (spec.shade === "left_only") {
      defs += `<mask id="${figureId}_vm1"><rect x="0" y="0" width="${w}" height="${h}" fill="white" /><circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="black" /></mask>`;
      parts.push(`<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="${fillCol}" fill-opacity="0.75" mask="url(#${figureId}_vm1)" />`);
    } else if (spec.shade === "right_only") {
      defs += `<mask id="${figureId}_vm2"><rect x="0" y="0" width="${w}" height="${h}" fill="white" /><circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="black" /></mask>`;
      parts.push(`<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="${fillCol}" fill-opacity="0.75" mask="url(#${figureId}_vm2)" />`);
    } else if (spec.shade === "complement") {
      parts.push(
        `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="#FFFFFF" />`,
        `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="#FFFFFF" />`
      );
    }
    if (defs) parts.unshift(`<defs>${defs}</defs>`);

    parts.push(
      `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="none" stroke="#1D4ED8" stroke-width="2" />`,
      `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="none" stroke="#0D9488" stroke-width="2" />`,
      `<text x="${c1.x - (relation === "subset" ? 34 : 14)}" y="${c1.y - c1.r - 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#1D4ED8">${labels[0] ?? "X"}</text>`,
      `<text x="${c2.x + (relation === "subset" ? 0 : 14)}" y="${c2.y - c2.r - 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#0D9488">${labels[1] ?? "Y"}</text>`
    );

    const lTxt = formatRegionVal(r.leftOnly, numeralMode);
    const mTxt = formatRegionVal(r.both ?? r.intersection, numeralMode);
    const rTxt = formatRegionVal(r.rightOnly, numeralMode);
    const lX = relation === "disjoint" ? c1.x : relation === "subset" ? 80 : 63;
    const mX = relation === "subset" ? c2.x : 124;
    const rX = relation === "disjoint" ? c2.x : 185;
    if (lTxt) parts.push(`<text x="${lX}" y="${cy + 5}" text-anchor="middle" font-size="${pickRegionFontSize(lTxt)}" font-weight="900" direction="ltr" unicode-bidi="isolate" fill="#0F172A">${lTxt}</text>`);
    if (mTxt && relation !== "disjoint") parts.push(`<text x="${mX}" y="${cy + 5}" text-anchor="middle" font-size="${pickRegionFontSize(mTxt, true)}" font-weight="900" direction="ltr" unicode-bidi="isolate" fill="#0F172A">${mTxt}</text>`);
    if (rTxt) parts.push(`<text x="${rX}" y="${cy + 5}" text-anchor="middle" font-size="${pickRegionFontSize(rTxt)}" font-weight="900" direction="ltr" unicode-bidi="isolate" fill="#0F172A">${rTxt}</text>`);
  } else {
    const c1 = { x: 96, y: topY + 62, r: 46 };
    const c2 = { x: 160, y: topY + 62, r: 46 };
    const c3 = { x: 128, y: topY + 108, r: 46 };
    const defs3 = [
      `<clipPath id="${figureId}_v3a"><circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" /></clipPath>`,
      `<clipPath id="${figureId}_v3b"><circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" /></clipPath>`,
      `<mask id="${figureId}_v3l"><rect x="0" y="0" width="${w}" height="${h}" fill="white" /><circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="black" /><circle cx="${c3.x}" cy="${c3.y}" r="${c3.r}" fill="black" /></mask>`,
    ].join("");
    parts.unshift(`<defs>${defs3}</defs>`);

    if (spec.shade === "intersection") {
      parts.push(
        `<g clip-path="url(#${figureId}_v3a)"><g clip-path="url(#${figureId}_v3b)"><circle cx="${c3.x}" cy="${c3.y}" r="${c3.r}" fill="${fillCol}" fill-opacity="0.82" /></g></g>`
      );
    } else if (spec.shade === "left_only") {
      parts.push(`<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="${fillCol}" fill-opacity="0.78" mask="url(#${figureId}_v3l)" />`);
    } else if (spec.shade === "complement") {
      parts.push(
        `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="#FFFFFF" />`,
        `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="#FFFFFF" />`,
        `<circle cx="${c3.x}" cy="${c3.y}" r="${c3.r}" fill="#FFFFFF" />`
      );
    }

    parts.push(
      `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="${spec.shade === "union" ? fillCol : "none"}" fill-opacity="0.55" stroke="#1D4ED8" stroke-width="1.9" />`,
      `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="${spec.shade === "union" ? fillCol : "none"}" fill-opacity="0.55" stroke="#0D9488" stroke-width="1.9" />`,
      `<circle cx="${c3.x}" cy="${c3.y}" r="${c3.r}" fill="${spec.shade === "union" ? fillCol : "none"}" fill-opacity="0.55" stroke="#B45309" stroke-width="1.9" />`,
      `<text x="${c1.x - 42}" y="${c1.y - 34}" font-size="14.5" font-weight="900" fill="#1D4ED8">${labels[0] ?? "A"}</text>`,
      `<text x="${c2.x + 34}" y="${c2.y - 34}" font-size="14.5" font-weight="900" fill="#0D9488">${labels[1] ?? "B"}</text>`,
      `<text x="${c3.x}" y="${c3.y + c3.r + 16}" text-anchor="middle" font-size="14.5" font-weight="900" fill="#B45309">${labels[2] ?? "C"}</text>`
    );

    const draw3 = (val: string | readonly (string | number)[] | undefined, x: number, y: number, center = false) => {
      const txt = formatRegionVal(val, numeralMode);
      if (txt) {
        parts.push(`<text x="${x}" y="${y}" text-anchor="middle" font-size="${pickRegionFontSize(txt, center)}" font-weight="900" direction="ltr" unicode-bidi="isolate" fill="#0F172A">${txt}</text>`);
      }
    };
    draw3(r.leftOnly, 72, topY + 52);
    draw3(r.rightOnly, 184, topY + 52);
    draw3(rAny.thirdOnly ?? rAny.bottomOnly, 128, topY + 138);
    draw3(rAny.abOnly ?? r.both, 128, topY + 46);
    draw3(rAny.acOnly, 96, topY + 95);
    draw3(rAny.bcOnly, 160, topY + 95);
    draw3(r.allThree ?? r.intersection, 128, topY + 79, true);
  }

  const outTxt = formatRegionVal(r.outside, numeralMode);
  if (outTxt) parts.push(`<text x="${w - 18}" y="${topY + boxH - 10}" text-anchor="end" font-size="13" font-weight="800" direction="ltr" unicode-bidi="isolate" fill="#334155">${outTxt}</text>`);

  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${w} ${h}" class="w-full h-auto select-none" style="background:#ffffff">${parts.join("")}</svg>`;
  return {
    figureId,
    familyId: "statistics_family",
    branchId: "stats_frequency_distribution_table",
    titleArabic: spec.title || "مخطط فن",
    notationLanguage,
    vertices: [],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}
