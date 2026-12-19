/**
 * @file coordinate-grid-shared-renderer.ts
 * @description المحرك البصري الموحد للشبكة الإحداثية الديكارتية (الربع الأول والأرباع الأربعة):
 * يضمن تباعداً نظيفاً لتدريجات الأعداد، منع تداخل الصفر مع -1، شارات خلفية بيضاء بدلاً من text-stroke لمنع
 * تضاعف النصوص في الطباعة، وعزل اتجاه الإحداثيات LTR وحساب مربعات التصادم للمحاور الأربعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type { ScreenBox } from "../svg-label-collision-layout-solver";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_COORDINATE_GRID_SHARED_RENDERER =
  "coordinate_grid_shared_renderer" as const;

const CLEAN_STEPS = [0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500] as const;

export function chooseAdaptiveCoordinateStep(
  span: number,
  availPx: number,
  explicitStep?: number
): number {
  const safeSpan = Math.max(span, 1);
  const safePx = Math.max(availPx, 80);
  const maxTicks = Math.max(2, Math.floor(safePx / 19));

  if (explicitStep && explicitStep > 0) {
    if (explicitStep < 1 && safeSpan / explicitStep <= 24) return explicitStep;
    if (safeSpan / explicitStep <= maxTicks + 0.5) return explicitStep;
    const mult = Math.ceil(safeSpan / (explicitStep * maxTicks));
    const niceMult = CLEAN_STEPS.find((s) => s >= mult * explicitStep);
    return niceMult ?? Math.ceil(mult * explicitStep);
  }

  for (const s of CLEAN_STEPS) {
    if (safeSpan / s <= maxTicks) return s;
  }
  const raw = Math.ceil(safeSpan / maxTicks);
  return Math.max(100, Math.ceil(raw / 50) * 50);
}

export function formatCoordinateTickLabelShared(
  val: number,
  tickFormat: "decimal" | "fraction" | undefined,
  numeralMode: NumeralDisplayMode
): string {
  const cleanVal = Math.abs(val) < 1e-6 ? 0 : Number(val.toFixed(2));
  if (tickFormat === "fraction") {
    const sign = cleanVal < 0 ? "-" : "";
    const abs = Math.abs(cleanVal);
    const whole = Math.floor(abs + 1e-6);
    const rem = Number((abs - whole).toFixed(2));
    const fracSym =
      Math.abs(rem - 0.5) < 0.02
        ? "½"
        : Math.abs(rem - 0.25) < 0.02
          ? "¼"
          : Math.abs(rem - 0.75) < 0.02
            ? "¾"
            : "";
    if (fracSym) {
      const wholeStr = whole > 0 ? formatNumeralsByModeSSOT(whole, numeralMode) : "";
      return `${sign}${wholeStr}${fracSym}`;
    }
  }
  return formatNumeralsByModeSSOT(cleanVal, numeralMode);
}

export function buildRoundedLabelPillSvg(params: {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly fontSize: number;
  readonly fill: string;
  readonly fontWeight?: number;
  readonly bgFill?: string;
  readonly bgOpacity?: number;
  readonly strokeColor?: string;
  readonly strokeDasharray?: string;
  readonly isLtr?: boolean;
  readonly anchor?: "middle" | "start" | "end";
}): string {
  const {
    x,
    y,
    text,
    fontSize,
    fill,
    fontWeight = 800,
    bgFill = "#FFFFFF",
    bgOpacity = 0.9,
    strokeColor,
    strokeDasharray,
    isLtr = false,
    anchor = "middle",
  } = params;

  const svgText = /[A-Za-z]/.test(text) ? text.replace(/؟/g, "?") : text;
  const estW = Math.max(fontSize * 1.1, svgText.length * fontSize * 0.56 + 6);
  const pillH = fontSize + 3.4;
  const rx = anchor === "middle" ? x - estW / 2 : anchor === "start" ? x - 2.5 : x - estW + 2.5;
  const ry = y - fontSize * 0.85 - 1.2;

  const rectStroke = strokeColor ? ` stroke="${strokeColor}" stroke-width="0.8"` : "";
  const rectDash = strokeDasharray ? ` stroke-dasharray="${strokeDasharray}"` : "";
  const rectSvg = `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${estW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="2.5" fill="${bgFill}" fill-opacity="${bgOpacity}"${rectStroke}${rectDash} />`;

  const innerContent =
    isLtr || /[()+\-−]/.test(svgText) || (/[A-Za-z]/.test(svgText) && svgText.length > 2)
      ? `<tspan direction="ltr" unicode-bidi="isolate" style="direction:ltr;unicode-bidi:isolate">${svgText}</tspan>`
      : svgText;

  return `${rectSvg}<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-size="${fontSize}" font-weight="${fontWeight}" font-family="system-ui, sans-serif" fill="${fill}">${innerContent}</text>`;
}

export interface SharedAxesBuildParams {
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
  readonly isFirstQuadrant: boolean;
  readonly toScreen: (x: number, y: number) => { readonly sx: number; readonly sy: number };
  readonly step?: number;
  readonly stepX?: number;
  readonly stepY?: number;
  readonly minorSubdivisions?: number;
  readonly tickFormat?: "decimal" | "fraction";
  readonly showGridLines?: boolean;
  readonly showAxesArrows?: boolean;
  readonly showTickNumbers?: boolean;
  readonly xAxisLabel?: string;
  readonly yAxisLabel?: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly notation: MathNotationLanguage;
}

export function buildCoordinateAxesAndTicksSvg(params: SharedAxesBuildParams): {
  readonly svgMarkup: string;
  readonly axisOccupiedBoxes: ScreenBox[];
  readonly stepX: number;
  readonly stepY: number;
} {
  const {
    xMin,
    xMax,
    yMin,
    yMax,
    isFirstQuadrant,
    toScreen,
    minorSubdivisions,
    tickFormat,
    numeralMode,
    notation,
  } = params;

  const xStartScreen = toScreen(xMin, 0);
  const xEndScreen = toScreen(xMax, 0);
  const yStartScreen = toScreen(0, yMin);
  const yEndScreen = toScreen(0, yMax);
  const originScreen = toScreen(0, 0);

  const availPxX = Math.abs(xEndScreen.sx - xStartScreen.sx);
  const availPxY = Math.abs(yStartScreen.sy - yEndScreen.sy);
  const stepX = chooseAdaptiveCoordinateStep(xMax - xMin, availPxX, params.stepX ?? params.step);
  const stepY = chooseAdaptiveCoordinateStep(yMax - yMin, availPxY, params.stepY ?? params.step);

  const showGrid = params.showGridLines !== false;
  const showArrows = params.showAxesArrows !== false;
  const showTicks = params.showTickNumbers !== false;
  const axisStroke = "#334155";
  const parts: string[] = [];
  const axisOccupiedBoxes: ScreenBox[] = [];

  if (showGrid) {
    if (minorSubdivisions && minorSubdivisions > 1) {
      const minorX = stepX / minorSubdivisions;
      for (let x = Math.ceil(xMin / minorX) * minorX; x <= xMax + 1e-6; x += minorX) {
        const rx = Number(x.toFixed(3));
        if (Math.abs(rx / stepX - Math.round(rx / stepX)) < 1e-3) continue;
        const p1 = toScreen(rx, yMin);
        const p2 = toScreen(rx, yMax);
        parts.push(`<line data-coord-grid="1" x1="${p1.sx}" y1="${p1.sy}" x2="${p2.sx}" y2="${p2.sy}" stroke="#F1F5F9" stroke-width="0.45" />`);
      }
      const minorY = stepY / minorSubdivisions;
      for (let y = Math.ceil(yMin / minorY) * minorY; y <= yMax + 1e-6; y += minorY) {
        const ry = Number(y.toFixed(3));
        if (Math.abs(ry / stepY - Math.round(ry / stepY)) < 1e-3) continue;
        const p1 = toScreen(xMin, ry);
        const p2 = toScreen(xMax, ry);
        parts.push(`<line data-coord-grid="1" x1="${p1.sx}" y1="${p1.sy}" x2="${p2.sx}" y2="${p2.sy}" stroke="#F1F5F9" stroke-width="0.45" />`);
      }
    }

    const startX = Math.ceil(xMin / stepX) * stepX;
    for (let x = startX; x <= xMax + 1e-6; x += stepX) {
      const rx = Math.round(x * 100) / 100;
      const p1 = toScreen(rx, yMin);
      const p2 = toScreen(rx, yMax);
      parts.push(`<line data-coord-grid="1" x1="${p1.sx}" y1="${p1.sy}" x2="${p2.sx}" y2="${p2.sy}" stroke="#E2E8F0" stroke-width="0.65" />`);
      if (showTicks && Math.abs(rx) > 1e-6) {
        const nearOrigin = Math.abs(p1.sx - originScreen.sx) < 11;
        if (!nearOrigin) {
          const tickLbl = formatCoordinateTickLabelShared(rx, tickFormat, numeralMode);
          const lblW = Math.max(7, tickLbl.length * 4.4 + 2);
          const ty = originScreen.sy + 9.8;
          parts.push(
            `<line data-coord-grid="1" x1="${p1.sx}" y1="${(originScreen.sy - 2.2).toFixed(1)}" x2="${p1.sx}" y2="${(originScreen.sy + 2.2).toFixed(1)}" stroke="${axisStroke}" stroke-width="0.9" />` +
            `<rect x="${(p1.sx - lblW / 2).toFixed(1)}" y="${(ty - 6.2).toFixed(1)}" width="${lblW.toFixed(1)}" height="7.8" rx="1.5" fill="#FFFFFF" fill-opacity="0.82" />` +
            `<text data-furniture="1" x="${p1.sx}" y="${ty.toFixed(1)}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="6.4" font-weight="700" fill="#475569">${tickLbl}</text>`
          );
        }
      }
    }

    const startY = Math.ceil(yMin / stepY) * stepY;
    for (let y = startY; y <= yMax + 1e-6; y += stepY) {
      const ry = Math.round(y * 100) / 100;
      const p1 = toScreen(xMin, ry);
      const p2 = toScreen(xMax, ry);
      parts.push(`<line data-coord-grid="1" x1="${p1.sx}" y1="${p1.sy}" x2="${p2.sx}" y2="${p2.sy}" stroke="#E2E8F0" stroke-width="0.65" />`);
      if (showTicks && Math.abs(ry) > 1e-6) {
        const nearOrigin = Math.abs(p1.sy - originScreen.sy) < 10;
        if (!nearOrigin) {
          const tickLbl = formatCoordinateTickLabelShared(ry, tickFormat, numeralMode);
          const lblW = Math.max(7, tickLbl.length * 4.4 + 2);
          const tx = originScreen.sx - 4.8;
          const isAtTopArrow = Math.abs(p1.sy - yEndScreen.sy) < 6;
          const isAtBotArrow = !isFirstQuadrant && Math.abs(p1.sy - yStartScreen.sy) < 6;
          const lblCenterY = isAtTopArrow ? p1.sy + 5.2 : isAtBotArrow ? p1.sy - 3.6 : p1.sy;
          parts.push(
            `<line data-coord-grid="1" x1="${(originScreen.sx - 2.2).toFixed(1)}" y1="${p1.sy}" x2="${(originScreen.sx + 2.2).toFixed(1)}" y2="${p1.sy}" stroke="${axisStroke}" stroke-width="0.9" />` +
            `<rect x="${(tx - lblW).toFixed(1)}" y="${(lblCenterY - 4.2).toFixed(1)}" width="${lblW.toFixed(1)}" height="7.8" rx="1.5" fill="#FFFFFF" fill-opacity="0.88" />` +
            `<text data-furniture="1" x="${tx.toFixed(1)}" y="${(lblCenterY + 2.2).toFixed(1)}" text-anchor="end" direction="ltr" unicode-bidi="isolate" font-size="6.4" font-weight="700" fill="#475569">${tickLbl}</text>`
          );
        }
      }
    }
  }

  // محورا الإحداثيات المتعامدان
  parts.push(
    `<line data-coord-axis="x" x1="${xStartScreen.sx}" y1="${xStartScreen.sy}" x2="${xEndScreen.sx}" y2="${xEndScreen.sy}" stroke="${axisStroke}" stroke-width="1.45" />`,
    `<line data-coord-axis="y" x1="${yStartScreen.sx}" y1="${yStartScreen.sy}" x2="${yEndScreen.sx}" y2="${yEndScreen.sy}" stroke="${axisStroke}" stroke-width="1.45" />`
  );

  if (showArrows) {
    parts.push(
      `<polygon points="${xEndScreen.sx},${xEndScreen.sy} ${(xEndScreen.sx - 5.5).toFixed(1)},${(xEndScreen.sy - 2.5).toFixed(1)} ${(xEndScreen.sx - 5.5).toFixed(1)},${(xEndScreen.sy + 2.5).toFixed(1)}" fill="${axisStroke}" />`,
      `<polygon points="${yEndScreen.sx},${yEndScreen.sy} ${(yEndScreen.sx - 2.5).toFixed(1)},${(yEndScreen.sy + 5.5).toFixed(1)} ${(yEndScreen.sx + 2.5).toFixed(1)},${(yEndScreen.sy + 5.5).toFixed(1)}" fill="${axisStroke}" />`
    );
    if (!isFirstQuadrant) {
      parts.push(
        `<polygon points="${xStartScreen.sx},${xStartScreen.sy} ${(xStartScreen.sx + 5.5).toFixed(1)},${(xStartScreen.sy - 2.5).toFixed(1)} ${(xStartScreen.sx + 5.5).toFixed(1)},${(xStartScreen.sy + 2.5).toFixed(1)}" fill="${axisStroke}" />`,
        `<polygon points="${yStartScreen.sx},${yStartScreen.sy} ${(yStartScreen.sx - 2.5).toFixed(1)},${(yStartScreen.sy - 5.5).toFixed(1)} ${(yStartScreen.sx + 2.5).toFixed(1)},${(yStartScreen.sy - 5.5).toFixed(1)}" fill="${axisStroke}" />`
      );
    }
  }

  const xPosLbl = params.xAxisLabel ?? (notation === "arabic" ? "س" : "x");
  const yPosLbl = params.yAxisLabel ?? (notation === "arabic" ? "ص" : "y");
  const xEndPillX = xEndScreen.sx + 3.5;
  const xEndPillY = xEndScreen.sy - 4.5;
  const yEndPillX = yEndScreen.sx + 7.5;
  const yEndPillY = yEndScreen.sy + 5;
  parts.push(
    buildRoundedLabelPillSvg({ x: xEndPillX, y: xEndPillY, text: xPosLbl, fontSize: 8.5, fill: "#0F172A", anchor: "end", bgOpacity: 0.88 }),
    buildRoundedLabelPillSvg({ x: yEndPillX, y: yEndPillY, text: yPosLbl, fontSize: 8.5, fill: "#0F172A", anchor: "start", bgOpacity: 0.88 })
  );

  if (!isFirstQuadrant) {
    const xNegLbl = notation === "arabic" ? "سَ" : "x'";
    const yNegLbl = notation === "arabic" ? "صَ" : "y'";
    const yNegCloseToOrigin = Math.abs(yStartScreen.sy - originScreen.sy) < 16;
    const yNegY = yNegCloseToOrigin ? yStartScreen.sy + 4.2 : yStartScreen.sy - 2.5;
    parts.push(
      buildRoundedLabelPillSvg({ x: xStartScreen.sx - 2, y: xStartScreen.sy - 4.5, text: xNegLbl, fontSize: 7.8, fill: "#475569", anchor: "start", bgOpacity: 0.88 }),
      buildRoundedLabelPillSvg({ x: yStartScreen.sx + 7.5, y: yNegY, text: yNegLbl, fontSize: 7.8, fill: "#475569", anchor: "start", bgOpacity: 0.88 })
    );
  }

  if (showTicks) {
    const oLbl = formatNumeralsByModeSSOT(0, numeralMode);
    parts.push(
      `<rect x="${(originScreen.sx - 9.5).toFixed(1)}" y="${(originScreen.sy + 2.4).toFixed(1)}" width="7.2" height="7.8" rx="1.5" fill="#FFFFFF" fill-opacity="0.86" />`,
      `<text data-furniture="1" x="${(originScreen.sx - 4.5).toFixed(1)}" y="${(originScreen.sy + 8.8).toFixed(1)}" text-anchor="end" font-size="6.4" font-weight="700" fill="#475569">${oLbl}</text>`
    );
  }

  // تسجيل كامل مناطق المحاور والتدريج كعوائق لمنع تصادم أسماء النقاط مع المحاور السالبة والموجبة
  axisOccupiedBoxes.push(
    { minX: Math.min(xStartScreen.sx, xEndScreen.sx) - 4, minY: originScreen.sy - 5, maxX: Math.max(xStartScreen.sx, xEndScreen.sx) + 4, maxY: originScreen.sy + 14 },
    { minX: originScreen.sx - 18, minY: Math.min(yStartScreen.sy, yEndScreen.sy) - 4, maxX: originScreen.sx + 6, maxY: Math.max(yStartScreen.sy, yEndScreen.sy) + 4 },
    { minX: xEndPillX - 16, minY: xEndPillY - 11, maxX: xEndPillX + 4, maxY: xEndPillY + 3 },
    { minX: yEndPillX - 3, minY: yEndPillY - 11, maxX: yEndPillX + 14, maxY: yEndPillY + 3 }
  );

  return { svgMarkup: parts.join(""), axisOccupiedBoxes, stepX, stepY };
}
