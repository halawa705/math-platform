/**
 * @file structured-composite-rectilinear-figure-builder.ts
 * @description الباني الحتمي المتجهي لقالب الأشكال المستطيلة المركبة (`composite_rectilinear`: L / T / U / stepped / frame)
 * للصفوف الابتدائية (٤–٦) والأول الإعدادي لحساب المحيط والمساحة بدقة مع دعم `polylabel` والأرقام المشرقية/الغربية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 230 سطراً).
 */

import polylabel from "polylabel";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { CompositeRectilinearFigureSpec } from "./structured-curriculum-expansion-spec-types";

export const MODULE_ID_STRUCTURED_COMPOSITE_RECTILINEAR_FIGURE_BUILDER =
  "structured_composite_rectilinear_figure_builder" as const;

const r1 = (n: number) => Number(n.toFixed(1));

interface DimLabelDef {
  readonly x: number;
  readonly y: number;
  readonly text: string;
}

export function buildStructuredCompositeRectilinearIR(
  spec: CompositeRectilinearFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage = "english",
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  const kind = spec.shapeKind ?? "L";
  const unit = spec.unit ?? "سم";
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v), numeralMode);
  const withUnit = (v: string | number) => {
    const s = String(v).trim();
    if (!s || s === "؟" || s === "?") return fmt(s);
    if (/(?:سم|مم|م|كم|وحدة)\s*$/.test(s)) return fmt(s);
    return `${fmt(s)} ${unit}`;
  };

  const outerW = Math.max(4, spec.outerWidth ?? 10);
  const outerH = Math.max(4, spec.outerHeight ?? 8);
  const cutW = Math.max(1, Math.min(outerW - 1.5, spec.cutWidth ?? outerW * 0.45));
  const cutH = Math.max(1, Math.min(outerH - 1.5, spec.cutHeight ?? outerH * 0.45));
  const innerW = Math.max(1, Math.min(outerW - 1.5, spec.innerWidth ?? outerW * 0.5));
  const innerH = Math.max(1, Math.min(outerH - 1.5, spec.innerHeight ?? outerH * 0.5));

  const viewW = 240;
  const viewH = 175;
  const padX = 40;
  const padY = 30;
  const scale = Math.min((viewW - padX * 2) / outerW, (viewH - padY * 2) / outerH);
  const ox = (viewW - outerW * scale) / 2;
  const oy = (viewH - outerH * scale) / 2;
  const toX = (x: number) => r1(ox + x * scale);
  const toY = (y: number) => r1(oy + (outerH - y) * scale);

  const sLbl = spec.sideLabels ?? {};
  const parts: string[] = [];
  const dimLabels: DimLabelDef[] = [];
  const cutLines: Array<[number, number, number, number]> = [];
  let mainRing: Array<[number, number]> = [];
  let innerRing: Array<[number, number]> | null = null;

  if (kind === "L") {
    const leftW = outerW - cutW;
    const botH = outerH - cutH;
    mainRing = [
      [0, 0],
      [outerW, 0],
      [outerW, botH],
      [leftW, botH],
      [leftW, outerH],
      [0, outerH],
    ];
    cutLines.push([leftW, botH, leftW, 0]);
    dimLabels.push(
      { x: toX(outerW / 2), y: toY(0) + 14, text: withUnit(sLbl.bottom ?? outerW) },
      { x: toX(0) - 20, y: toY(outerH / 2) + 3, text: withUnit(sLbl.left ?? outerH) },
      { x: toX(leftW / 2), y: toY(outerH) - 7, text: withUnit(sLbl.top ?? leftW) },
      { x: toX(outerW) + 20, y: toY(botH / 2) + 3, text: withUnit(sLbl.right ?? botH) }
    );
  } else if (kind === "T") {
    const stemW = Math.max(1.5, outerW - 2 * cutW * 0.65);
    const barH = outerH - cutH;
    const sidePad = (outerW - stemW) / 2;
    mainRing = [
      [sidePad, 0],
      [sidePad + stemW, 0],
      [sidePad + stemW, cutH],
      [outerW, cutH],
      [outerW, outerH],
      [0, outerH],
      [0, cutH],
      [sidePad, cutH],
    ];
    cutLines.push([sidePad, cutH, sidePad + stemW, cutH]);
    dimLabels.push(
      { x: toX(outerW / 2), y: toY(outerH) - 7, text: withUnit(sLbl.top ?? outerW) },
      { x: toX(outerW / 2), y: toY(0) + 14, text: withUnit(sLbl.bottom ?? stemW) },
      { x: toX(outerW) + 20, y: toY(cutH + barH / 2) + 3, text: withUnit(sLbl.right ?? barH) },
      { x: toX(sidePad) - 18, y: toY(cutH / 2) + 3, text: withUnit(sLbl.left ?? cutH) }
    );
  } else if (kind === "U") {
    const armW = Math.max(1, (outerW - cutW) / 2);
    const baseH = outerH - cutH;
    mainRing = [
      [0, 0],
      [outerW, 0],
      [outerW, outerH],
      [outerW - armW, outerH],
      [outerW - armW, baseH],
      [armW, baseH],
      [armW, outerH],
      [0, outerH],
    ];
    cutLines.push([armW, baseH, armW, 0], [outerW - armW, baseH, outerW - armW, 0]);
    dimLabels.push(
      { x: toX(outerW / 2), y: toY(0) + 14, text: withUnit(sLbl.bottom ?? outerW) },
      { x: toX(0) - 20, y: toY(outerH / 2) + 3, text: withUnit(sLbl.left ?? outerH) },
      { x: toX(outerW / 2), y: toY(baseH) - 6, text: withUnit(sLbl.innerWidth ?? cutW) },
      { x: toX(armW) + 14, y: toY(baseH + cutH / 2) + 3, text: withUnit(sLbl.innerHeight ?? cutH) }
    );
  } else if (kind === "stepped") {
    const w1 = outerW / 3;
    const h1 = outerH / 3;
    mainRing = [
      [0, 0],
      [outerW, 0],
      [outerW, h1],
      [w1 * 2, h1],
      [w1 * 2, h1 * 2],
      [w1, h1 * 2],
      [w1, outerH],
      [0, outerH],
    ];
    cutLines.push([w1, h1 * 2, w1, 0], [w1 * 2, h1, w1 * 2, 0]);
    dimLabels.push(
      { x: toX(outerW / 2), y: toY(0) + 14, text: withUnit(sLbl.bottom ?? outerW) },
      { x: toX(0) - 20, y: toY(outerH / 2) + 3, text: withUnit(sLbl.left ?? outerH) },
      { x: toX(w1 / 2), y: toY(outerH) - 7, text: withUnit(sLbl.top ?? r1(w1)) },
      { x: toX(outerW) + 18, y: toY(h1 / 2) + 3, text: withUnit(sLbl.right ?? r1(h1)) }
    );
  } else {
    // frame (إطار مفرغ)
    mainRing = [
      [0, 0],
      [outerW, 0],
      [outerW, outerH],
      [0, outerH],
    ];
    const ix0 = (outerW - innerW) / 2;
    const iy0 = (outerH - innerH) / 2;
    innerRing = [
      [ix0, iy0],
      [ix0 + innerW, iy0],
      [ix0 + innerW, iy0 + innerH],
      [ix0, iy0 + innerH],
    ];
    dimLabels.push(
      { x: toX(outerW / 2), y: toY(0) + 14, text: withUnit(sLbl.bottom ?? outerW) },
      { x: toX(0) - 20, y: toY(outerH / 2) + 3, text: withUnit(sLbl.left ?? outerH) },
      { x: toX(outerW / 2), y: toY(iy0 + innerH) + 12, text: withUnit(sLbl.innerWidth ?? innerW) },
      { x: toX(ix0 + innerW) - 18, y: toY(outerH / 2) + 3, text: withUnit(sLbl.innerHeight ?? innerH) }
    );
  }

  const ringToPath = (pts: ReadonlyArray<[number, number]>) =>
    `M ${pts.map(([x, y]) => `${toX(x)} ${toY(y)}`).join(" L ")} Z`;

  const pathD = innerRing ? `${ringToPath(mainRing)} ${ringToPath([...innerRing].reverse())}` : ringToPath(mainRing);
  const fillStyle = spec.shaded === false ? "none" : "#0D9488";
  const fillOp = spec.shaded === false ? "0" : kind === "frame" ? "0.24" : "0.14";
  parts.push(`<path d="${pathD}" fill="${fillStyle}" fill-opacity="${fillOp}" fill-rule="evenodd" stroke="#0F172A" stroke-width="1.9" stroke-linejoin="round" />`);

  if (spec.showCutLine !== false && cutLines.length > 0) {
    for (const [x1, y1, x2, y2] of cutLines) {
      parts.push(`<line x1="${toX(x1)}" y1="${toY(y1)}" x2="${toX(x2)}" y2="${toY(y2)}" stroke="#0D9488" stroke-width="1.35" stroke-dasharray="4,3" />`);
    }
  }

  if (spec.showRightAngles !== false) {
    const sq = 7;
    const screenPts = mainRing.map(([x, y]) => [toX(x), toY(y)] as [number, number]);
    const cornersToMark = kind === "frame" ? [0, 1, 2, 3] : [0, 1, screenPts.length - 1];
    for (const ci of cornersToMark) {
      const p = screenPts[ci];
      const prev = screenPts[(ci - 1 + screenPts.length) % screenPts.length];
      const next = screenPts[(ci + 1) % screenPts.length];
      const u1x = Math.sign(prev[0] - p[0]);
      const u1y = Math.sign(prev[1] - p[1]);
      const u2x = Math.sign(next[0] - p[0]);
      const u2y = Math.sign(next[1] - p[1]);
      parts.push(
        `<path d="M ${p[0] + u1x * sq} ${p[1] + u1y * sq} L ${p[0] + (u1x + u2x) * sq} ${p[1] + (u1y + u2y) * sq} L ${p[0] + u2x * sq} ${p[1] + u2y * sq}" fill="none" stroke="#0F172A" stroke-width="1.05" />`
      );
    }
  }

  for (const dl of dimLabels) {
    parts.push(
      `<text x="${r1(dl.x)}" y="${r1(dl.y)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${dl.text}</text>`
    );
  }

  if (spec.regionLabel && !innerRing) {
    const screenRing: Array<[number, number]> = mainRing.map(([x, y]) => [toX(x), toY(y)]);
    screenRing.push(screenRing[0]);
    const best = polylabel([screenRing], 1.0);
    parts.push(
      `<text x="${r1(best[0])}" y="${r1(best[1] + 3)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0D9488" paint-order="stroke" stroke="#FFFFFF" stroke-width="3">${fmt(spec.regionLabel)}</text>`
    );
  }

  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="0 0 ${viewW} ${viewH}" preserveAspectRatio="xMidYMid meet" style="max-height:100%;direction:ltr" class="w-full h-auto select-none">${parts.join("")}</svg>`;

  return {
    figureId,
    familyId: "quadrilateral_family",
    branchId: "quad_parallelogram_diagonals",
    titleArabic: spec.title || "شكل مستطيل مركب",
    notationLanguage,
    vertices: [{ id: "O", label: "", position: { x: 0, y: 0 }, hideVertexDot: true }],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}
