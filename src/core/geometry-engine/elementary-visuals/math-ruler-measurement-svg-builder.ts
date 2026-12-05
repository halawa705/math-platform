/**
 * @file math-ruler-measurement-svg-builder.ts
 * @description راسم متجهي حتمي للمسطرة المدرجة بالسنتيمتر والمليمتر لقياس الأطوال في المرحلة الابتدائية (3ب–4ب) كـ Vector SVG نقي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_RULER_MEASUREMENT_SVG_BUILDER =
  "math_ruler_measurement_svg_builder" as const;

export interface MathRulerMeasurementOptions {
  readonly maxCm?: number;
  readonly startCm?: number;
  readonly endCm: number;
  readonly objectLabel?: string;
  readonly showLengthLabel?: boolean;
  readonly unit?: "سم" | "مم";
  readonly titleArabic?: string;
  readonly numeralMode?: NumeralDisplayMode;
}

export function renderMathRulerMeasurementSvg(options: MathRulerMeasurementOptions): string {
  const numeralMode = options.numeralMode ?? "western";
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v), numeralMode);
  const startCm = Math.max(0, options.startCm ?? 0);
  const endCm = Math.max(startCm + 0.5, Math.min(20, options.endCm));
  const maxCm = Math.min(20, Math.max(Math.ceil(endCm) + 1, options.maxCm ?? 10));

  const padX = 18;
  const rulerW = 274;
  const cmPx = rulerW / maxCm;
  const rulerY = 46;
  const rulerH = 44;

  const ticks: string[] = [];
  const totalHalfMm = maxCm * 2;
  for (let i = 0; i <= maxCm * 10; i++) {
    const val = i / 10;
    const x = padX + val * cmPx;
    const isCm = i % 10 === 0;
    const isHalf = !isCm && i % 5 === 0;
    const tickH = isCm ? 15 : isHalf ? 10 : 5.5;
    if (!isCm && maxCm > 12 && i % 2 !== 0) continue;
    ticks.push(
      `<line x1="${x.toFixed(1)}" y1="${rulerY}" x2="${x.toFixed(1)}" y2="${(rulerY + tickH).toFixed(1)}" stroke="${isCm ? "#0F172A" : "#475569"}" stroke-width="${isCm ? "1.3" : "0.8"}" />`
    );
    if (isCm) {
      const labelStep = maxCm > 12 ? 2 : 1;
      if ((i / 10) % labelStep === 0 || i / 10 === maxCm) {
        ticks.push(
          `<text x="${x.toFixed(1)}" y="${rulerY + 28}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0F172A">${fmt(i / 10)}</text>`
        );
      }
    }
  }
  void totalHalfMm;

  const objX1 = padX + startCm * cmPx;
  const objX2 = padX + endCm * cmPx;
  const objW = Math.max(10, objX2 - objX1);
  const objMid = (objX1 + objX2) / 2;
  const diff = Number((endCm - startCm).toFixed(1));
  const unit = options.unit ?? "سم";
  const measuredValue = unit === "مم" ? Math.round(diff * 10) : diff;
  const badgeText = options.showLengthLabel
    ? `${fmt(measuredValue)} ${unit}`
    : "؟";

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 310 105" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 105px; display: block; margin: auto; background: transparent;">
    <line x1="${objX1.toFixed(1)}" y1="22" x2="${objX1.toFixed(1)}" y2="${rulerY}" stroke="#4F46E5" stroke-width="1.2" stroke-dasharray="3 2" />
    <line x1="${objX2.toFixed(1)}" y1="22" x2="${objX2.toFixed(1)}" y2="${rulerY}" stroke="#4F46E5" stroke-width="1.2" stroke-dasharray="3 2" />
    <rect x="${objX1.toFixed(1)}" y="18" width="${objW.toFixed(1)}" height="12" rx="4" fill="#6366F1" stroke="#312E81" stroke-width="1.4" />
    <polygon points="${objX2.toFixed(1)},18 ${(objX2 + 7).toFixed(1)},24 ${objX2.toFixed(1)},30" fill="#FDE68A" stroke="#312E81" stroke-width="1.1" />
    <rect x="${(objMid - 20).toFixed(1)}" y="1" width="40" height="14" rx="7" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.1" />
    <text x="${objMid.toFixed(1)}" y="11" text-anchor="middle" font-size="9.5" font-weight="900" fill="#312E81">${badgeText}</text>
    <rect x="${padX - 6}" y="${rulerY}" width="${rulerW + 12}" height="${rulerH}" rx="4" fill="#FEF3C7" stroke="#0F172A" stroke-width="1.5" />
    ${ticks.join("")}
    <text x="${padX + rulerW - 4}" y="${rulerY + 39}" text-anchor="end" font-size="8.5" font-weight="900" fill="#475569">${unit}</text>
    ${options.objectLabel ? `<text x="${objX1.toFixed(1)}" y="12" text-anchor="start" font-size="8.5" font-weight="800" fill="#1E293B">${options.objectLabel}</text>` : ""}
  </svg>`;
}
