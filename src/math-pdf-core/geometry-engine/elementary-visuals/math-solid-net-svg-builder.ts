/**
 * @file math-solid-net-svg-builder.ts
 * @description راسم متجهي حتمي لشبكات وفرد المجسمات (المكعب، متوازي المستطيلات، الهرم الرباعي، المنشور الثلاثي) كـ Vector SVG نقي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_SOLID_NET_SVG_BUILDER =
  "math_solid_net_svg_builder" as const;

export interface MathSolidNetOptions {
  readonly solid: "cube" | "cuboid" | "square_pyramid" | "triangular_prism";
  readonly length?: number | string;
  readonly width?: number | string;
  readonly height?: number | string;
  readonly side?: number | string;
  readonly base?: number | string;
  readonly slantHeight?: number | string;
  readonly unit?: string;
  readonly titleArabic?: string;
  readonly numeralMode?: NumeralDisplayMode;
}

function dimLabel(raw: number | string | undefined, unit: string, fmt: (s: string) => string): string {
  if (raw === undefined) return "";
  const clean = toWesternNumeralsSSOT(String(raw)).replace(/(سم|م|مم)\s*$/g, "").trim();
  if (!clean) return "";
  return `${fmt(clean)} ${unit}`;
}

export function renderMathSolidNetSvg(options: MathSolidNetOptions): string {
  const numeralMode = options.numeralMode ?? "western";
  const fmt = (v: string) => formatNumeralsByModeSSOT(v, numeralMode);
  const unit = options.unit ?? "سم";

  if (options.solid === "cube") {
    const s = 34;
    const ox = 56;
    const oy = 18;
    const lbl = dimLabel(options.side ?? options.length, unit, fmt);
    const faces = [
      [1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2],
    ].map(([c, r]) =>
      `<rect x="${ox + c * s}" y="${oy + r * s}" width="${s}" height="${s}" fill="#EEF2FF" fill-opacity="0.72" stroke="#1E1B4B" stroke-width="1.5" stroke-dasharray="3 2" />`
    ).join("");
    const badge = lbl
      ? `<text x="${ox + s * 1.5}" y="${oy + s * 3 + 14}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#1E1B4B">${lbl}</text>`
      : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 260 144" width="100%" height="100%" style="max-height:142px;display:block;margin:auto;background:transparent;">${faces}${badge}</svg>`;
  }

  if (options.solid === "cuboid") {
    const L = 46;
    const W = 28;
    const H = 26;
    const ox = 44;
    const oy = 14;
    const rects = [
      `<rect x="${ox + H}" y="${oy}" width="${L}" height="${W}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />`,
      `<rect x="${ox}" y="${oy + W}" width="${H}" height="${W}" fill="#EEF2FF" stroke="#1E1B4B" stroke-width="1.4" />`,
      `<rect x="${ox + H}" y="${oy + W}" width="${L}" height="${W}" fill="#DBEAFE" stroke="#1E1B4B" stroke-width="1.5" />`,
      `<rect x="${ox + H + L}" y="${oy + W}" width="${H}" height="${W}" fill="#EEF2FF" stroke="#1E1B4B" stroke-width="1.4" />`,
      `<rect x="${ox + H + L + H}" y="${oy + W}" width="${L}" height="${W}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />`,
      `<rect x="${ox + H}" y="${oy + W * 2}" width="${L}" height="${W}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />`,
    ].join("");
    const lLbl = dimLabel(options.length, unit, fmt);
    const wLbl = dimLabel(options.width, unit, fmt);
    const hLbl = dimLabel(options.height, unit, fmt);
    return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 260 116" width="100%" height="100%" style="max-height:125px;display:block;margin:auto;background:transparent;">
      ${rects}
      ${lLbl ? `<text x="${ox + H + L / 2}" y="${oy + W * 2 + 12}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">${lLbl}</text>` : ""}
      ${wLbl ? `<text x="${ox + H + L + H - 2}" y="${oy + W + W / 2 + 3}" text-anchor="middle" font-size="9" font-weight="900" fill="#0F766E">${wLbl}</text>` : ""}
      ${hLbl ? `<text x="${ox + H / 2}" y="${oy + W - 4}" text-anchor="middle" font-size="9" font-weight="900" fill="#B45309">${hLbl}</text>` : ""}
    </svg>`;
  }

  if (options.solid === "square_pyramid") {
    const cx = 130;
    const cy = 68;
    const hs = 22;
    const tip = 36;
    const bLbl = dimLabel(options.base ?? options.side, unit, fmt);
    const sLbl = dimLabel(options.slantHeight ?? options.height, unit, fmt);
    return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 260 138" width="100%" height="100%" style="max-height:136px;display:block;margin:auto;background:transparent;">
      <polygon points="${cx - hs},${cy - hs} ${cx + hs},${cy - hs} ${cx},${cy - hs - tip}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />
      <polygon points="${cx - hs},${cy + hs} ${cx + hs},${cy + hs} ${cx},${cy + hs + tip}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />
      <polygon points="${cx - hs},${cy - hs} ${cx - hs},${cy + hs} ${cx - hs - tip},${cy}" fill="#EEF2FF" stroke="#1E1B4B" stroke-width="1.4" />
      <polygon points="${cx + hs},${cy - hs} ${cx + hs},${cy + hs} ${cx + hs + tip},${cy}" fill="#EEF2FF" stroke="#1E1B4B" stroke-width="1.4" />
      <rect x="${cx - hs}" y="${cy - hs}" width="${hs * 2}" height="${hs * 2}" fill="#FEF3C7" fill-opacity="0.7" stroke="#1E1B4B" stroke-width="1.5" stroke-dasharray="3 2" />
      ${sLbl ? `<line x1="${cx}" y1="${cy - hs}" x2="${cx}" y2="${cy - hs - tip}" stroke="#0D9488" stroke-width="1.2" stroke-dasharray="3 2" /><text x="${cx + 16}" y="${cy - hs - tip / 2}" font-size="9" font-weight="900" fill="#0F766E">${sLbl}</text>` : ""}
      ${bLbl ? `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1E1B4B">${bLbl}</text>` : ""}
    </svg>`;
  }

  // triangular_prism
  const ox = 58;
  const oy = 38;
  const w = 44;
  const h = 42;
  const bLbl = dimLabel(options.base ?? options.width, unit, fmt);
  const lenLbl = dimLabel(options.length ?? options.height, unit, fmt);
  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 260 120" width="100%" height="100%" style="max-height:120px;display:block;margin:auto;background:transparent;">
    <rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />
    <rect x="${ox + w}" y="${oy}" width="${w}" height="${h}" fill="#DBEAFE" stroke="#1E1B4B" stroke-width="1.5" />
    <rect x="${ox + w * 2}" y="${oy}" width="${w}" height="${h}" fill="#E0F2FE" stroke="#1E1B4B" stroke-width="1.4" />
    <polygon points="${ox + w},${oy} ${ox + w * 2},${oy} ${ox + w * 1.5},${oy - 28}" fill="#FEF3C7" stroke="#1E1B4B" stroke-width="1.4" />
    <polygon points="${ox + w},${oy + h} ${ox + w * 2},${oy + h} ${ox + w * 1.5},${oy + h + 28}" fill="#FEF3C7" stroke="#1E1B4B" stroke-width="1.4" />
    ${bLbl ? `<text x="${ox + w * 1.5}" y="${oy + h / 2 + 4}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">${bLbl}</text>` : ""}
    ${lenLbl ? `<text x="${ox - 6}" y="${oy + h / 2 + 3}" text-anchor="end" font-size="9.5" font-weight="900" fill="#0F766E">${lenLbl}</text>` : ""}
  </svg>`;
}
