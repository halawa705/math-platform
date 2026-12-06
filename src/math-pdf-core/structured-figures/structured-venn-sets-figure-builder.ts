/**
 * @file structured-venn-sets-figure-builder.ts
 * @description الباني المتجهي لأشكال فن للمجموعات (`venn_diagram` — 1ع):
 * يدعم مجموعة واحدة أو مجموعتين (متقاطعتين / متباعدتين / جزئية) أو 3 مجموعات متقاطعة مع التظليل وملصقات المناطق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { VennDiagramFigureSpec } from "./structured-extended-geometry-spec-types";

export const MODULE_ID_STRUCTURED_VENN_SETS_FIGURE_BUILDER =
  "structured_venn_sets_figure_builder" as const;

function formatRegionVal(v: string | readonly (string | number)[] | undefined): string {
  if (v === undefined) return "";
  if (Array.isArray(v)) return v.join("، ");
  return String(v).trim();
}

export function buildStructuredVennDiagramIR(
  spec: VennDiagramFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const setsCount = spec.setsCount ?? ((spec.setLabels?.length ?? 0) >= 3 ? 3 : (spec.setLabels?.length ?? 0) === 1 ? 1 : 2);
  const relation = spec.relation ?? "intersecting";
  const labels = spec.setLabels ?? (setsCount === 3 ? ["A", "B", "C"] : setsCount === 1 ? ["X"] : ["X", "Y"]);
  const univ = spec.universalLabel ?? (notationLanguage === "arabic" ? "ش" : "U");
  const r = spec.regions ?? {};
  const w = 310;
  const h = setsCount === 3 ? 215 : 180;
  const parts: string[] = [];

  if (spec.title) {
    parts.push(`<text x="${w / 2}" y="16" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0F172A">${spec.title}</text>`);
  }
  const topY = spec.title ? 24 : 10;
  const boxH = h - topY - 10;
  const fillCol = "#BFDBFE";
  if (spec.shade === "complement") {
    parts.push(`<rect x="14" y="${topY}" width="${w - 28}" height="${boxH}" rx="10" fill="${fillCol}" fill-opacity="0.65" stroke="#334155" stroke-width="1.5" />`);
  } else {
    parts.push(`<rect x="14" y="${topY}" width="${w - 28}" height="${boxH}" rx="10" fill="#FFFFFF" stroke="#334155" stroke-width="1.5" />`);
  }
  parts.push(`<text x="26" y="${topY + 17}" font-size="11" font-weight="900" fill="#0F172A">${univ}</text>`);

  if (setsCount === 1) {
    const cx = 155, cy = topY + boxH / 2 + 4, rad = 52;
    const fill = spec.shade === "union" || spec.shade === "left_only" ? fillCol : spec.shade === "complement" ? "#FFFFFF" : "none";
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" fill-opacity="${fill === "none" ? 0 : 0.72}" stroke="#1D4ED8" stroke-width="1.8" />`,
      `<text x="${cx}" y="${cy - rad - 5}" text-anchor="middle" font-size="11.5" font-weight="900" fill="#1D4ED8">${labels[0] ?? "X"}</text>`,
      `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0F172A">${formatRegionVal(r.leftOnly ?? r.inside)}</text>`
    );
  } else if (setsCount === 2) {
    const cy = topY + boxH / 2 + 6;
    const c1 = relation === "disjoint" ? { x: 102, y: cy, r: 44 } : relation === "subset" ? { x: 155, y: cy, r: 58 } : { x: 122, y: cy, r: 52 };
    const c2 = relation === "disjoint" ? { x: 208, y: cy, r: 44 } : relation === "subset" ? { x: 162, y: cy + 4, r: 32 } : { x: 188, y: cy, r: 52 };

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
      `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="none" stroke="#1D4ED8" stroke-width="1.8" />`,
      `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="none" stroke="#0D9488" stroke-width="1.8" />`,
      `<text x="${c1.x - (relation === "subset" ? 36 : 16)}" y="${c1.y - c1.r - 4}" text-anchor="middle" font-size="11.5" font-weight="900" fill="#1D4ED8">${labels[0] ?? "X"}</text>`,
      `<text x="${c2.x + (relation === "subset" ? 0 : 16)}" y="${c2.y - c2.r - 4}" text-anchor="middle" font-size="11.5" font-weight="900" fill="#0D9488">${labels[1] ?? "Y"}</text>`
    );

    const lTxt = formatRegionVal(r.leftOnly);
    const mTxt = formatRegionVal(r.both ?? r.intersection);
    const rTxt = formatRegionVal(r.rightOnly);
    if (lTxt) parts.push(`<text x="${relation === "disjoint" ? c1.x : relation === "subset" ? 114 : 98}" y="${cy + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#0F172A">${lTxt}</text>`);
    if (mTxt && relation !== "disjoint") parts.push(`<text x="${relation === "subset" ? c2.x : 155}" y="${cy + 4}" text-anchor="middle" font-size="10" font-weight="900" fill="#0F172A">${mTxt}</text>`);
    if (rTxt) parts.push(`<text x="${relation === "disjoint" ? c2.x : 212}" y="${cy + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#0F172A">${rTxt}</text>`);
  } else {
    const c1 = { x: 128, y: topY + 62, r: 44 };
    const c2 = { x: 182, y: topY + 62, r: 44 };
    const c3 = { x: 155, y: topY + 106, r: 44 };
    parts.push(
      `<circle cx="${c1.x}" cy="${c1.y}" r="${c1.r}" fill="${spec.shade === "union" ? fillCol : "none"}" fill-opacity="0.55" stroke="#1D4ED8" stroke-width="1.7" />`,
      `<circle cx="${c2.x}" cy="${c2.y}" r="${c2.r}" fill="${spec.shade === "union" ? fillCol : "none"}" fill-opacity="0.55" stroke="#0D9488" stroke-width="1.7" />`,
      `<circle cx="${c3.x}" cy="${c3.y}" r="${c3.r}" fill="${spec.shade === "union" ? fillCol : "none"}" fill-opacity="0.55" stroke="#B45309" stroke-width="1.7" />`,
      `<text x="${c1.x - 42}" y="${c1.y - 32}" font-size="11" font-weight="900" fill="#1D4ED8">${labels[0] ?? "A"}</text>`,
      `<text x="${c2.x + 34}" y="${c2.y - 32}" font-size="11" font-weight="900" fill="#0D9488">${labels[1] ?? "B"}</text>`,
      `<text x="${c3.x}" y="${c3.y + c3.r + 13}" text-anchor="middle" font-size="11" font-weight="900" fill="#B45309">${labels[2] ?? "C"}</text>`
    );
    const allTxt = formatRegionVal(r.allThree ?? r.intersection);
    if (allTxt) parts.push(`<text x="155" y="${topY + 80}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">${allTxt}</text>`);
  }

  const outTxt = formatRegionVal(r.outside);
  if (outTxt) parts.push(`<text x="${w - 28}" y="${topY + boxH - 12}" text-anchor="end" font-size="9.5" font-weight="700" fill="#334155">${outTxt}</text>`);

  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="w-full h-auto select-none" style="background:#ffffff">${parts.join("")}</svg>`;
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
