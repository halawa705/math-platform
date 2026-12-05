/**
 * @file math-protractor-angle-svg-builder.ts
 * @description راسم متجهي حتمي للمنقلة المدرجة (0°–180°) وقياس الزوايا في المرحلة الابتدائية (4ب) كـ Vector SVG نقي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_PROTRACTOR_ANGLE_SVG_BUILDER =
  "math_protractor_angle_svg_builder" as const;

export interface MathProtractorAngleOptions {
  readonly angleDeg: number;
  readonly startDeg?: number;
  readonly showMeasurement?: boolean;
  readonly vertexLabel?: string;
  readonly arm1Label?: string;
  readonly arm2Label?: string;
  readonly titleArabic?: string;
  readonly numeralMode?: NumeralDisplayMode;
}

export function renderMathProtractorAngleSvg(options: MathProtractorAngleOptions): string {
  const numeralMode = options.numeralMode ?? "western";
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v), numeralMode);
  const startDeg = Math.max(0, Math.min(175, options.startDeg ?? 0));
  const angleDeg = Math.max(5, Math.min(180 - startDeg, options.angleDeg));
  const endDeg = startDeg + angleDeg;

  const cx = 140;
  const cy = 132;
  const rOuter = 96;
  const rInner = 64;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const pt = (r: number, deg: number) => ({
    x: cx + r * Math.cos(toRad(deg)),
    y: cy - r * Math.sin(toRad(deg)),
  });

  const ticks: string[] = [];
  for (let d = 0; d <= 180; d += 5) {
    const isMajor = d % 10 === 0;
    const isLabel = d % 20 === 0;
    const p1 = pt(rOuter, d);
    const p2 = pt(isMajor ? rOuter - 8 : rOuter - 4, d);
    ticks.push(
      `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${isMajor ? "#334155" : "#94A3B8"}" stroke-width="${isMajor ? "1.1" : "0.7"}" />`
    );
    if (isLabel) {
      const lp = pt(rOuter - 16, d);
      ticks.push(
        `<text x="${lp.x.toFixed(1)}" y="${(lp.y + 3).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#475569">${fmt(d)}</text>`
      );
    }
  }

  const rRay = 112;
  const a1 = pt(rRay, startDeg);
  const a2 = pt(rRay, endDeg);
  const arcR = 32;
  const arcStart = pt(arcR, startDeg);
  const arcEnd = pt(arcR, endDeg);
  const largeArc = angleDeg > 180 ? 1 : 0;
  const midDeg = startDeg + angleDeg / 2;
  const lblPos = pt(45, midDeg);
  const badgeText = options.showMeasurement ? `${fmt(angleDeg)}°` : "؟";

  const vLbl = options.vertexLabel?.trim();
  const arm1Lbl = options.arm1Label?.trim();
  const arm2Lbl = options.arm2Label?.trim();
  const pArm1Lbl = pt(rRay + 9, startDeg);
  const pArm2Lbl = pt(rRay + 9, endDeg);

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 280 165" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 155px; display: block; margin: auto; background: transparent;">
    <defs>
      <marker id="prot-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1E1B4B" />
      </marker>
    </defs>
    <path d="M ${cx - rOuter} ${cy} A ${rOuter} ${rOuter} 0 0 1 ${cx + rOuter} ${cy} L ${cx + rInner} ${cy} A ${rInner} ${rInner} 0 0 0 ${cx - rInner} ${cy} Z" fill="#EFF6FF" fill-opacity="0.72" stroke="#64748B" stroke-width="1.3" />
    <path d="M ${cx - rInner} ${cy} A ${rInner} ${rInner} 0 0 1 ${cx + rInner} ${cy} Z" fill="#FFFFFF" fill-opacity="0.55" stroke="#CBD5E1" stroke-width="1" />
    <line x1="${cx - rOuter}" y1="${cy}" x2="${cx + rOuter}" y2="${cy}" stroke="#64748B" stroke-width="1.1" />
    ${ticks.join("")}
    <path d="M ${cx} ${cy} L ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)} Z" fill="#0D9488" fill-opacity="0.18" stroke="#0D9488" stroke-width="1.6" />
    <line x1="${cx}" y1="${cy}" x2="${a1.x.toFixed(1)}" y2="${a1.y.toFixed(1)}" stroke="#1E1B4B" stroke-width="2.2" marker-end="url(#prot-arrow)" />
    <line x1="${cx}" y1="${cy}" x2="${a2.x.toFixed(1)}" y2="${a2.y.toFixed(1)}" stroke="#1E1B4B" stroke-width="2.2" marker-end="url(#prot-arrow)" />
    <circle cx="${cx}" cy="${cy}" r="3.2" fill="#0F172A" />
    <rect x="${(lblPos.x - 15).toFixed(1)}" y="${(lblPos.y - 8.5).toFixed(1)}" width="30" height="17" rx="8" fill="#FFFFFF" stroke="#0D9488" stroke-width="1.2" />
    <text x="${lblPos.x.toFixed(1)}" y="${(lblPos.y + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F766E">${badgeText}</text>
    ${vLbl ? `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0F172A">${vLbl}</text>` : ""}
    ${arm1Lbl ? `<text x="${pArm1Lbl.x.toFixed(1)}" y="${(pArm1Lbl.y + 3).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#1E1B4B">${arm1Lbl}</text>` : ""}
    ${arm2Lbl ? `<text x="${pArm2Lbl.x.toFixed(1)}" y="${(pArm2Lbl.y + 3).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#1E1B4B">${arm2Lbl}</text>` : ""}
  </svg>`;
}
