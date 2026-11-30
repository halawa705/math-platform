/**
 * @file math-bar-model-svg-builder.ts
 * @description مصيّر SVG متجهي حتمي للنموذج الشريطي (الكل أعلى + جزءان أسفل) دون تسريب القيمة المجهولة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../../ssot/numeral-and-unit-ssot";
import type { MathBarModelCell, MathBarModelFacts } from "./math-bar-model-fact-parser";

export const MODULE_ID_MATH_BAR_MODEL_SVG_BUILDER = "math_bar_model_svg_builder" as const;

const W = 260;
const H = 92;
const FONT = 'font-family="Cairo, Almarai, sans-serif"';

function cellLabel(cell: MathBarModelCell, mode: NumeralDisplayMode): { text: string; dotted: boolean } {
  const unit = cell.unit ? ` ${cell.unit}` : "";
  if (cell.kind === "number") return { text: `${formatNumeralsByModeSSOT(cell.value, mode)}${unit}`, dotted: false };
  if (cell.kind === "symbol") return { text: `${cell.symbol}${unit}`, dotted: false };
  if (cell.kind === "question") return { text: `؟${unit}`, dotted: false };
  return { text: unit.trim(), dotted: true };
}

function drawCell(
  cell: MathBarModelCell,
  x: number,
  y: number,
  w: number,
  h: number,
  mode: NumeralDisplayMode,
  fontSize = 14
): string {
  const { text, dotted } = cellLabel(cell, mode);
  const cx = x + w / 2;
  const cy = y + h / 2 + 5;
  const dots = dotted ? `<line x1="${x + 10}" y1="${cy}" x2="${x + w * 0.55}" y2="${cy}" stroke="#334155" stroke-width="1.2" stroke-dasharray="2 3"/>` : "";
  const textX = dotted ? x + w * 0.78 : cx;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#0F172A" stroke-width="1.6" rx="3"/>${dots}` +
    (text ? `<text x="${textX}" y="${cy}" text-anchor="middle" font-size="${fontSize}" font-weight="700" ${FONT} fill="#0F172A">${text}</text>` : "");
}

export function buildMathBarModelSvgMarkup(facts: MathBarModelFacts, numeralMode: NumeralDisplayMode = "western"): string {
  const x0 = 10;
  const totalW = W - 20;
  const count = Math.max(2, facts.parts.length);
  const cellW = totalW / count;
  const partFontSize = count >= 4 ? 11.5 : count === 3 ? 12.5 : 14;
  const parts = [
    drawCell(facts.whole, x0, 8, totalW, 38, numeralMode, 14),
    ...facts.parts.map((part, idx) =>
      drawCell(part, x0 + (count - 1 - idx) * cellW, 46, cellW, 38, numeralMode, partFontSize)
    ),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" direction="ltr">${parts.join("")}</svg>`;
}
