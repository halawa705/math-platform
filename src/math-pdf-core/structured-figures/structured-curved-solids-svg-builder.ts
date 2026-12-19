/**
 * @file structured-curved-solids-svg-builder.ts
 * @description باني المجسمات الدورانية (`cylinder`, `cone`, `sphere`, `hemisphere`):
 * يدعم التحجيم النسبي بين نصف القطر والارتفاع، الزاوية القائمة 90° بين الارتفاع ونصف القطر،
 * شارات ديناميكية العرض لا تقص النص، الأرقام الشرقية/الغربية، والقطر والراسم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 170 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { Solid3DFigureSpec } from "./structured-geometry-scene-spec-types";

export const MODULE_ID_STRUCTURED_CURVED_SOLIDS_SVG_BUILDER =
  "structured_curved_solids_svg_builder" as const;

function dimText(
  dims: Readonly<Record<string, number | string>> | undefined,
  keys: readonly string[],
  asked?: string
): string | undefined {
  if (dims) {
    for (const k of keys) {
      if (dims[k] !== undefined && String(dims[k]).trim()) return String(dims[k]).trim();
    }
  }
  if (asked && keys.some((k) => asked.toLowerCase().includes(k.toLowerCase()))) return "؟";
  return undefined;
}

function parsePureNum(raw: string | undefined): number | undefined {
  if (!raw || raw === "؟") return undefined;
  const s = toWesternNumeralsSSOT(raw).replace(/(سم²|سم³|سم|مم|كم|م)/g, "").trim();
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function badgeSvg(x: number, y: number, rawTxt: string | undefined, numeralMode: NumeralDisplayMode): string {
  if (!rawTxt) return "";
  const txt = formatNumeralsByModeSSOT(rawTxt, numeralMode);
  const w = Math.max(36, txt.length * 7.1 + 14);
  const rx = x - w / 2;
  const isUnknown = txt.includes("؟") || txt.includes("?");
  const stroke = isUnknown ? "#D97706" : "#0D9488";
  const bg = isUnknown ? "#FFFBEB" : "#F0FDFA";
  const dash = isUnknown ? ' stroke-dasharray="3,2"' : "";
  return `<rect x="${rx.toFixed(1)}" y="${(y - 9.5).toFixed(1)}" width="${w.toFixed(1)}" height="18" rx="4.5" fill="${bg}" stroke="${stroke}" stroke-width="1"${dash}/><text x="${x.toFixed(1)}" y="${(y + 3.2).toFixed(1)}" text-anchor="middle" font-size="10.2" font-weight="800" fill="${isUnknown ? "#B45309" : "#0F172A"}">${txt}</text>`;
}

export function buildCurvedSolidSvg(
  spec: Solid3DFigureSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const rStr = dimText(spec.dimensions, ["radius", "r", "نصف_القطر", "نق"], spec.asked);
  const dStr = dimText(spec.dimensions, ["diameter", "d", "قطر", "القطر"], spec.asked);
  const hStr = dimText(spec.dimensions, ["height", "h", "ارتفاع", "الارتفاع"], spec.asked);
  const sStr = dimText(spec.dimensions, ["slantHeight", "slant", "راسم", "الراسم", "l"], spec.asked);

  const rNum = parsePureNum(rStr) ?? (parsePureNum(dStr) ? parsePureNum(dStr)! / 2 : undefined);
  const hNum = parsePureNum(hStr);

  if (spec.solid === "cylinder") {
    let rx = 50;
    let bodyH = 88;
    if (rNum && hNum) {
      const ratio = Math.max(0.55, Math.min(2.1, hNum / (rNum * 2)));
      rx = Math.round(Math.max(36, Math.min(58, 48 / Math.sqrt(ratio))));
      bodyH = Math.round(Math.max(58, Math.min(104, rx * 2 * ratio * 0.85)));
    }
    const ry = Math.round(rx * 0.3);
    const yTop = Math.round(84 - bodyH / 2);
    const yBot = yTop + bodyH;
    const xL = 110 - rx;
    const xR = 110 + rx;
    return `<svg viewBox="0 0 220 172" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="172" fill="transparent"/>` +
      `<ellipse cx="110" cy="${yTop}" rx="${rx}" ry="${ry}" fill="#E2E8F0" fill-opacity="0.35" stroke="#0F172A" stroke-width="1.8"/>` +
      `<path d="M${xL} ${yTop} L${xL} ${yBot} A${rx} ${ry} 0 0 0 ${xR} ${yBot} L${xR} ${yTop}" fill="none" stroke="#0F172A" stroke-width="1.8"/>` +
      `<path d="M${xL} ${yBot} A${rx} ${ry} 0 0 1 ${xR} ${yBot}" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>` +
      `<line x1="${dStr && !rStr ? xL : 110}" y1="${yTop}" x2="${xR}" y2="${yTop}" stroke="#0D9488" stroke-width="1.5" stroke-dasharray="3 2"/>` +
      `<line x1="110" y1="${yTop}" x2="110" y2="${yBot}" stroke="#0D9488" stroke-width="1.5" stroke-dasharray="4 3"/>` +
      `<polyline points="110,${yTop + 8} 118,${yTop + 8} 118,${yTop}" fill="none" stroke="#0D9488" stroke-width="1.2"/>` +
      `<circle cx="110" cy="${yTop}" r="2.2" fill="#0F172A"/>` +
      `${badgeSvg(dStr && !rStr ? 110 : 110 + rx * 0.52, Math.max(13, yTop - ry - 4), rStr ?? dStr, numeralMode)}` +
      `${badgeSvg(80, Math.round((yTop + yBot) / 2), hStr, numeralMode)}</svg>`;
  }

  if (spec.solid === "cone") {
    let rx = 52;
    let bodyH = 98;
    if (rNum && hNum) {
      const ratio = Math.max(0.65, Math.min(2.2, hNum / rNum));
      rx = Math.round(Math.max(36, Math.min(58, 54 / Math.pow(ratio, 0.25))));
      bodyH = Math.round(Math.max(66, Math.min(110, rx * ratio * 0.9)));
    }
    const ry = Math.round(rx * 0.3);
    const yBot = 128;
    const yTop = yBot - bodyH;
    const xL = 110 - rx;
    const xR = 110 + rx;
    return `<svg viewBox="0 0 220 172" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="172" fill="transparent"/>` +
      `<path d="M${xL} ${yBot} L110 ${yTop} L${xR} ${yBot}" fill="#E2E8F0" fill-opacity="0.25" stroke="#0F172A" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<path d="M${xL} ${yBot} A${rx} ${ry} 0 0 0 ${xR} ${yBot}" fill="none" stroke="#0F172A" stroke-width="1.8"/>` +
      `<path d="M${xL} ${yBot} A${rx} ${ry} 0 0 1 ${xR} ${yBot}" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>` +
      `<line x1="110" y1="${yTop}" x2="110" y2="${yBot}" stroke="#0D9488" stroke-width="1.5" stroke-dasharray="4 3"/>` +
      `<line x1="${dStr && !rStr ? xL : 110}" y1="${yBot}" x2="${xR}" y2="${yBot}" stroke="#0D9488" stroke-width="1.5"/>` +
      `<polyline points="110,${yBot - 8} 118,${yBot - 8} 118,${yBot}" fill="none" stroke="#0D9488" stroke-width="1.2"/>` +
      `<circle cx="110" cy="${yBot}" r="2.2" fill="#0F172A"/>` +
      `${badgeSvg(79, Math.round((yTop + yBot) / 2 + 4), hStr, numeralMode)}` +
      `${badgeSvg(dStr && !rStr ? 110 : 110 + rx * 0.55, Math.min(158, yBot + ry + 11), rStr ?? dStr, numeralMode)}` +
      `${badgeSvg(110 + rx * 0.72 + 16, Math.round((yTop + yBot) / 2 - 4), sStr, numeralMode)}</svg>`;
  }

  if (spec.solid === "hemisphere") {
    const rx = 56;
    const ry = 18;
    const cy = 112;
    return `<svg viewBox="0 0 220 172" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="172" fill="transparent"/>` +
      `<path d="M${110 - rx} ${cy} A${rx} ${rx} 0 0 1 ${110 + rx} ${cy}" fill="#E2E8F0" fill-opacity="0.3" stroke="#0F172A" stroke-width="1.8"/>` +
      `<path d="M${110 - rx} ${cy} A${rx} ${ry} 0 0 0 ${110 + rx} ${cy}" fill="none" stroke="#0F172A" stroke-width="1.5"/>` +
      `<path d="M${110 - rx} ${cy} A${rx} ${ry} 0 0 1 ${110 + rx} ${cy}" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>` +
      `<line x1="${dStr && !rStr ? 110 - rx : 110}" y1="${cy}" x2="${110 + rx}" y2="${cy}" stroke="#0D9488" stroke-width="1.6"/>` +
      `<circle cx="110" cy="${cy}" r="2.4" fill="#0F172A"/>` +
      `${badgeSvg(dStr && !rStr ? 110 : 138, cy + 26, rStr ?? dStr, numeralMode)}</svg>`;
  }

  return `<svg viewBox="0 0 220 172" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="172" fill="transparent"/>` +
    `<circle cx="110" cy="84" r="54" fill="#E2E8F0" fill-opacity="0.28" stroke="#0F172A" stroke-width="1.8"/>` +
    `<path d="M56 84 A54 18 0 0 0 164 84" fill="none" stroke="#0F172A" stroke-width="1.4"/>` +
    `<path d="M56 84 A54 18 0 0 1 164 84" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4 3"/>` +
    `<line x1="${dStr && !rStr ? 56 : 110}" y1="84" x2="164" y2="84" stroke="#0D9488" stroke-width="1.6"/>` +
    `<circle cx="110" cy="84" r="2.6" fill="#0F172A"/>` +
    `${badgeSvg(dStr && !rStr ? 110 : 138, 66, rStr ?? dStr, numeralMode)}</svg>`;
}
