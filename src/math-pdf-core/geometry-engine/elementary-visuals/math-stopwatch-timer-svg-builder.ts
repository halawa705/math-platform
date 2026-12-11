/**
 * @file math-stopwatch-timer-svg-builder.ts
 * @description راسم متجهي حتمي لساعة الإيقاف (التناظرية 60 ثانية والرقمية 00:55) لمنهج الصف الثالث الابتدائي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_STOPWATCH_TIMER_SVG_BUILDER =
  "math_stopwatch_timer_svg_builder" as const;

export interface MathStopwatchTimerInput {
  readonly mode?: "analog" | "digital";
  readonly seconds: number | string;
  readonly minutes?: number | string;
  readonly showAnswerLabel?: boolean;
  readonly title?: string;
}

function toNum(v: number | string | undefined, fb = 0): number {
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.round(v));
  if (typeof v === "string") {
    const n = Number(toWesternNumeralsSSOT(v).trim());
    if (Number.isFinite(n)) return Math.max(0, Math.round(n));
  }
  return fb;
}

export function renderMathStopwatchTimerSvg(
  input: MathStopwatchTimerInput,
  numeralMode: NumeralDisplayMode = "eastern"
): string {
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v), numeralMode);
  const mode = input.mode ?? "analog";
  const secsRaw = toNum(input.seconds, 35);
  const mins = toNum(input.minutes, 0);

  if (mode === "digital") {
    const mmStr = String(mins).padStart(2, "0");
    const ssStr = String(secsRaw % 60).padStart(2, "0");
    return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 130 118" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 112px; display: block; margin: auto; background: transparent;">
      <rect x="57" y="4" width="16" height="9" rx="2" fill="#3B82F6" stroke="#1E3A8A" stroke-width="1.4" />
      <rect x="52" y="12" width="26" height="6" rx="2" fill="#60A5FA" stroke="#1E3A8A" stroke-width="1.4" />
      <circle cx="99" cy="27" r="4.5" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.4" />
      <circle cx="31" cy="27" r="4.5" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.4" />
      <circle cx="65" cy="65" r="46" fill="#2563EB" stroke="#1E3A8A" stroke-width="2" />
      <circle cx="65" cy="65" r="39" fill="#93C5FD" stroke="#1E40AF" stroke-width="1.2" />
      <rect x="28" y="44" width="74" height="36" rx="7" fill="#F8FAFC" stroke="#1E3A8A" stroke-width="1.6" />
      <text x="48" y="53" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="7.5" font-weight="800" fill="#475569">د</text>
      <text x="82" y="53" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="7.5" font-weight="800" fill="#475569">ث</text>
      <text x="65" y="72" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="18.5" font-weight="900" fill="#0F172A">${fmt(mmStr)}:${fmt(ssStr)}</text>
    </svg>`;
  }

  const sec = secsRaw % 60;
  const cx = 65;
  const cy = 67;
  const rOuter = 44;
  const rInner = 37.5;
  const ticks: string[] = [];

  for (let i = 0; i < 60; i++) {
    const angle = ((i / 60) * 360 - 90) * (Math.PI / 180);
    const isMajor = i % 5 === 0;
    const r1 = rInner - (isMajor ? 5.5 : 2.8);
    const x1 = cx + r1 * Math.cos(angle);
    const y1 = cy + r1 * Math.sin(angle);
    const x2 = cx + rInner * Math.cos(angle);
    const y2 = cy + rInner * Math.sin(angle);
    ticks.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isMajor ? "#0F172A" : "#64748B"}" stroke-width="${isMajor ? "1.35" : "0.7"}" />`
    );
    if (isMajor) {
      const labelNum = i === 0 ? 60 : i;
      const rTxt = rInner - 11.2;
      const tx = cx + rTxt * Math.cos(angle);
      const ty = cy + rTxt * Math.sin(angle) + 2.8;
      ticks.push(
        `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-family="Cairo, Tajawal, sans-serif" font-size="7.5" font-weight="900" fill="#0F172A">${fmt(labelNum)}</text>`
      );
    }
  }

  const handAngle = ((sec / 60) * 360 - 90) * (Math.PI / 180);
  const hx = cx + (rInner - 8) * Math.cos(handAngle);
  const hy = cy + (rInner - 8) * Math.sin(handAngle);
  const tailX = cx - 7 * Math.cos(handAngle);
  const tailY = cy - 7 * Math.sin(handAngle);

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 130 120" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 114px; display: block; margin: auto; background: transparent;">
    <rect x="57" y="4" width="16" height="9" rx="2" fill="#2563EB" stroke="#1E3A8A" stroke-width="1.4" />
    <rect x="53" y="12" width="24" height="6" rx="2" fill="#60A5FA" stroke="#1E3A8A" stroke-width="1.4" />
    <circle cx="99" cy="29" r="4.5" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.4" />
    <circle cx="31" cy="29" r="4.5" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.4" />
    <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="#2563EB" stroke="#1E3A8A" stroke-width="2" />
    <circle cx="${cx}" cy="${cy}" r="${rInner + 1}" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="1.4" />
    ${ticks.join("")}
    <line x1="${tailX.toFixed(1)}" y1="${tailY.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#DC2626" stroke-width="2.1" stroke-linecap="round" />
    <circle cx="${cx}" cy="${cy}" r="3.2" fill="#1E3A8A" />
    ${input.showAnswerLabel ? `<text x="${cx}" y="117" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="900" fill="#1E3A8A">${fmt(sec)} ثانية</text>` : ""}
  </svg>`;
}
