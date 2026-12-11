/**
 * @file math-meter-tape-measure-svg-builder.ts
 * @description راسم متجهي حتمي لمقياس المتر (شريط القياس بالسهم) للصف الثالث الابتدائي:
 * يرسم شريطاً مدرجاً بالمتر والـ ١٠ سم والـ ١ سم من اليسار لليمين مع علامات المتر باللون الأحمر
 * وسهم ملون + خط متقطع يشير للقراءة قبل المتر أو عليه أو بعده، بصيغة Vector SVG نقية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 170 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_METER_TAPE_MEASURE_SVG_BUILDER =
  "math_meter_tape_measure_svg_builder" as const;

export interface MeterTapeMeasureSvgInput {
  readonly meters?: number | string;
  readonly cm?: number | string;
  readonly totalCm?: number | string;
  readonly anchorMeter?: number | string;
  readonly spanCm?: number;
  readonly arrowColor?: string;
  readonly showAnswerLabel?: boolean;
  readonly title?: string;
}

function parseFlexNum(val: number | string | undefined): number | null {
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "string") {
    const clean = toWesternNumeralsSSOT(val).trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(clean)) return null;
    const n = Number(clean);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function resolveMeterTapeTotalCm(input: MeterTapeMeasureSvgInput): number {
  const explicitTotal = parseFlexNum(input.totalCm);
  if (explicitTotal !== null) return Math.max(0, Math.round(explicitTotal));
  const m = parseFlexNum(input.meters) ?? 0;
  const c = parseFlexNum(input.cm) ?? 0;
  return Math.max(0, Math.round(m * 100 + c));
}

export function renderMathMeterTapeMeasureSvg(
  input: MeterTapeMeasureSvgInput,
  numeralMode: NumeralDisplayMode = "eastern"
): string {
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v), numeralMode);
  const totalCm = resolveMeterTapeTotalCm(input);
  const pointerMeter = Math.floor(totalCm / 100);
  const pointerRemCm = totalCm % 100;

  const explicitAnchor = parseFlexNum(input.anchorMeter);
  const anchorMeter =
    explicitAnchor !== null
      ? Math.max(0, Math.round(explicitAnchor))
      : pointerRemCm >= 50
        ? pointerMeter + 1
        : pointerMeter;
  const anchorCm = anchorMeter * 100;

  const minFocus = Math.min(totalCm, anchorCm);
  const maxFocus = Math.max(totalCm, anchorCm);
  const minSpan = Math.max(30, Math.min(80, Math.round(input.spanCm ?? 40)));

  let rawStart = Math.max(0, Math.floor((minFocus - 10) / 10) * 10);
  let rawEnd = Math.ceil((maxFocus + 12) / 10) * 10;
  while (rawEnd - rawStart < minSpan) {
    if (rawStart >= 10 && anchorCm - rawStart < 20) rawStart -= 10;
    else rawEnd += 10;
  }

  const drawStart = Math.max(0, rawStart - 3);
  const drawEnd = rawEnd + 3;
  const totalSpan = Math.max(20, drawEnd - drawStart);

  const svgW = 340;
  const svgH = 98;
  const tapeX = 12;
  const tapeW = svgW - 24;
  const tapeY = 26;
  const tapeH = 54;
  const cmPx = tapeW / totalSpan;
  const toX = (cmVal: number) => tapeX + (cmVal - drawStart) * cmPx;

  const parts: string[] = [];
  // خلفية شريط القياس الأصفر الكريمي وحدوده العلوية والسفلية المزدوجة
  parts.push(
    `<rect x="${tapeX}" y="${tapeY}" width="${tapeW}" height="${tapeH}" rx="2" fill="#F6F7D8" stroke="#1E293B" stroke-width="1.35" />`
  );
  parts.push(
    `<line x1="${tapeX}" y1="${tapeY + tapeH - 6}" x2="${tapeX + tapeW}" y2="${tapeY + tapeH - 6}" stroke="#334155" stroke-width="0.9" />`
  );
  parts.push(
    `<line x1="${tapeX}" y1="${tapeY + tapeH - 2.5}" x2="${tapeX + tapeW}" y2="${tapeY + tapeH - 2.5}" stroke="#0F172A" stroke-width="2" />`
  );

  // التدريجات (كل ١ سم، كل ٥ سم، كل ١٠ سم، وعلامات المتر الكامل بالأحمر)
  const firstTick = Math.ceil(drawStart);
  const lastTick = Math.floor(drawEnd);
  for (let c = firstTick; c <= lastTick; c++) {
    const x = toX(c);
    const isMeter = c % 100 === 0;
    const isTen = c % 10 === 0;
    const isFive = !isTen && c % 5 === 0;
    const tickH = isMeter ? 15 : isTen ? 13 : isFive ? 9.5 : 5.5;
    const stroke = isMeter ? "#DC2626" : isTen ? "#0F172A" : "#334155";
    const sw = isMeter ? "1.6" : isTen ? "1.2" : isFive ? "0.95" : "0.65";

    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${tapeY}" x2="${x.toFixed(1)}" y2="${(tapeY + tickH).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" />`
    );

    if (isTen) {
      const tipY = tapeY + tickH + 4.2;
      parts.push(
        `<polygon points="${(x - 2.2).toFixed(1)},${(tapeY + tickH).toFixed(1)} ${(x + 2.2).toFixed(1)},${(tapeY + tickH).toFixed(1)} ${x.toFixed(1)},${tipY.toFixed(1)}" fill="${stroke}" />`
      );
      if (isMeter) {
        const meterNum = Math.round(c / 100);
        parts.push(
          `<text x="${x.toFixed(1)}" y="${tapeY + 37}" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="13.5" font-weight="900" fill="#DC2626">${fmt(meterNum)} م</text>`
        );
      } else {
        const remTen = ((c % 100) + 100) % 100;
        parts.push(
          `<text x="${x.toFixed(1)}" y="${tapeY + 37}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="11.5" font-weight="800" fill="#0F172A">${fmt(remTen)}</text>`
        );
      }
    }
  }

  // السهم العلوي والخط المتقطع لقراءة الطول
  const arrowX = Math.max(tapeX + 4, Math.min(tapeX + tapeW - 4, toX(totalCm)));
  const arrowColor = input.arrowColor || "#0284C7";
  parts.push(
    `<line x1="${arrowX.toFixed(1)}" y1="${tapeY}" x2="${arrowX.toFixed(1)}" y2="${tapeY + tapeH - 6}" stroke="${arrowColor}" stroke-width="1.35" stroke-dasharray="3 2" />`
  );
  parts.push(
    `<line x1="${arrowX.toFixed(1)}" y1="4" x2="${arrowX.toFixed(1)}" y2="${tapeY - 6}" stroke="${arrowColor}" stroke-width="2.6" stroke-linecap="round" />`
  );
  parts.push(
    `<polygon points="${(arrowX - 5.2).toFixed(1)},${tapeY - 8} ${(arrowX + 5.2).toFixed(1)},${tapeY - 8} ${arrowX.toFixed(1)},${tapeY - 1}" fill="${arrowColor}" />`
  );

  if (input.showAnswerLabel) {
    const labelText =
      pointerRemCm === 0
        ? `${fmt(pointerMeter)} م`
        : `${fmt(pointerMeter)} م و ${fmt(pointerRemCm)} سم`;
    const badgeX = arrowX < svgW / 2 ? Math.min(svgW - 56, arrowX + 58) : Math.max(56, arrowX - 58);
    parts.push(
      `<rect x="${(badgeX - 46).toFixed(1)}" y="2" width="92" height="15" rx="7.5" fill="#EFF6FF" stroke="${arrowColor}" stroke-width="1" />`
    );
    parts.push(
      `<text x="${badgeX.toFixed(1)}" y="12.5" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="900" fill="#1E3A8A">${labelText}</text>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 110px; display: block; margin: auto; background: transparent;">${parts.join("")}</svg>`;
}
