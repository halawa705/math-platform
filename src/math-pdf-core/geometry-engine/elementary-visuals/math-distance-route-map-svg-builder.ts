/**
 * @file math-distance-route-map-svg-builder.ts
 * @description راسم متجهي حتمي لخريطة المسافة الفعلية وأقصر مسافة (طريق منكسر بضلعين مقابل خط مستقيم) للصف الثالث الابتدائي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 150 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_DISTANCE_ROUTE_MAP_SVG_BUILDER =
  "math_distance_route_map_svg_builder" as const;

export interface MathDistanceRouteMapInput {
  readonly startLabel?: string;
  readonly endLabel?: string;
  readonly leg1Label: string;
  readonly leg2Label: string;
  readonly directLabel: string;
  readonly title?: string;
}

export function renderMathDistanceRouteMapSvg(
  input: MathDistanceRouteMapInput,
  numeralMode: NumeralDisplayMode = "eastern"
): string {
  const fmt = (s: string) => formatNumeralsByModeSSOT(s, numeralMode);
  const startLabel = input.startLabel?.trim() || "البيت";
  const endLabel = input.endLabel?.trim() || "المدرسة";
  const leg1 = fmt(input.leg1Label.trim());
  const leg2 = fmt(input.leg2Label.trim());
  const direct = fmt(input.directLabel.trim());

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 320 116" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 112px; display: block; margin: auto; background: transparent;">
    <rect x="4" y="4" width="312" height="108" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.2" />

    <!-- بيت البداية (اليسار) -->
    <polygon points="18,46 36,30 54,46" fill="#F59E0B" stroke="#1E293B" stroke-width="1.3" />
    <rect x="22" y="46" width="28" height="24" fill="#FEF3C7" stroke="#1E293B" stroke-width="1.3" />
    <rect x="32" y="56" width="8" height="14" fill="#B45309" />
    <rect x="12" y="10" width="48" height="16" rx="4" fill="#E0F2FE" stroke="#0284C7" stroke-width="1" />
    <text x="36" y="21" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="900" fill="#0F172A">${fmt(startLabel)}</text>

    <!-- الوجهة (اليمين) -->
    <rect x="260" y="34" width="44" height="36" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3" />
    <rect x="266" y="42" width="7" height="7" fill="#38BDF8" stroke="#1E293B" stroke-width="0.7" />
    <rect x="278" y="42" width="7" height="7" fill="#38BDF8" stroke="#1E293B" stroke-width="0.7" />
    <rect x="291" y="42" width="7" height="7" fill="#38BDF8" stroke="#1E293B" stroke-width="0.7" />
    <rect x="276" y="56" width="12" height="14" fill="#475569" />
    <rect x="256" y="10" width="52" height="16" rx="4" fill="#DCFCE7" stroke="#16A34A" stroke-width="1" />
    <text x="282" y="21" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="8.5" font-weight="900" fill="#0F172A">${fmt(endLabel)}</text>

    <!-- الخط المستقيم (أقصر مسافة) -->
    <line x1="60" y1="48" x2="254" y2="48" stroke="#0284C7" stroke-width="2" />
    <polygon points="60,48 67,44.5 67,51.5" fill="#0284C7" />
    <polygon points="254,48 247,44.5 247,51.5" fill="#0284C7" />
    <rect x="122" y="29" width="76" height="16" rx="8" fill="#FFFFFF" stroke="#0284C7" stroke-width="1.1" />
    <text x="160" y="40" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9.5" font-weight="900" fill="#0369A1">${direct}</text>

    <!-- المسار المنكسر الفعلي (ضلع عمودي للأسفل + ضلع أفقي للوجهة) -->
    <polyline points="36,74 36,96 282,96 282,74" fill="none" stroke="#DC2626" stroke-width="1.8" stroke-dasharray="4 2" />
    <rect x="46" y="72" width="66" height="16" rx="7" fill="#FFFFFF" stroke="#DC2626" stroke-width="1" />
    <text x="79" y="83" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="900" fill="#991B1B">${leg1}</text>

    <rect x="148" y="88" width="70" height="16" rx="7" fill="#FFFFFF" stroke="#DC2626" stroke-width="1" />
    <text x="183" y="99" text-anchor="middle" direction="rtl" style="direction: rtl; unicode-bidi: isolate;" font-family="Cairo, Tajawal, sans-serif" font-size="9" font-weight="900" fill="#991B1B">${leg2}</text>
  </svg>`;
}

export function tryBuildDistanceRouteMapSvgFromProse(
  promptAr: string,
  numeralMode: NumeralDisplayMode = "eastern"
): string | null {
  if (!promptAr) return null;
  const plain = toWesternNumeralsSSOT(promptAr)
    .replace(/\\\(|\\\)|\\text\{|\}|\$|\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!/أقصر\s*مسافة|الطريق\s*المتعرج|المسار\s*الفعلي/i.test(plain)) {
    return null;
  }

  // يجب توفر 3 مسافات واضحة: مسارتين فعليتين + مسافة الخط المستقيم
  const distMatches = Array.from(plain.matchAll(/(\d+)\s*م(?=$|[\s،,.؛؟])/g)).map((m) => Number(m[1]));
  if (distMatches.length < 3) return null;

  const leg1 = `${distMatches[0]} م`;
  const leg2 = `${distMatches[1]} م`;
  const direct = `${distMatches[2]} م`;

  let startLabel = "البيت";
  let endLabel = "المدرسة";
  if (/السوبر\s*ماركت/.test(plain)) endLabel = "السوبر ماركت";
  else if (/الحديقة/.test(plain)) endLabel = "الحديقة";
  else if (/المدرسة/.test(plain)) endLabel = "المدرسة";
  if (/بيت\s*عادل/.test(plain)) startLabel = "بيت عادل";
  else if (/بيت\s*دينا/.test(plain)) startLabel = "بيت دينا";
  else if (/بيت\s*عمر|بيته/.test(plain)) startLabel = "البيت";

  return renderMathDistanceRouteMapSvg({ startLabel, endLabel, leg1Label: leg1, leg2Label: leg2, directLabel: direct }, numeralMode);
}
