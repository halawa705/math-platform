/**
 * @file math-elapsed-time-number-line-svg-builder.ts
 * @description راسم متجهي حتمي لخط أعداد الوقت المنقضي بين ساعة البداية وساعة النهاية
 * كـ Vector SVG نقي معزول الاتجاه LTR بدون تسريب إجابة المدة المستغرقة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_ELAPSED_TIME_NUMBER_LINE_SVG_BUILDER =
  "math_elapsed_time_number_line_svg_builder" as const;

interface ParsedTimeEndpoint {
  readonly timeStr: string;
  readonly periodAr?: string;
}

const TIME_TOKEN_RE =
  /(\d{1,2}\s*:\s*\d{2})(?:\s*(صباحاً|صباحا|ظهراً|ظهرا|عصراً|عصرا|مساءً|مساء))?/gi;

export interface MathElapsedTimeLineSpec {
  readonly startTime: string;
  readonly endTime: string;
  readonly startPeriodAr?: string;
  readonly endPeriodAr?: string;
  readonly jumpLabel?: string;
}

export function renderElapsedTimeNumberLineSvg(
  spec: MathElapsedTimeLineSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const fmt = (s: string) => formatNumeralsByModeSSOT(s, numeralMode);
  const startLabel = fmt(spec.startTime);
  const endLabel = fmt(spec.endTime);
  const startPeriod = spec.startPeriodAr ? ` ${spec.startPeriodAr}` : "";
  const endPeriod = spec.endPeriodAr ? ` ${spec.endPeriodAr}` : "";
  const jumpText = spec.jumpLabel ? fmt(spec.jumpLabel) : "؟";

  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="0 0 280 82" width="100%" height="100%" style="direction: ltr; unicode-bidi: isolate; max-height: 78px; display: block; margin: auto; background: transparent;">
    <defs>
      <marker id="etl-arrow-r" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155" />
      </marker>
      <marker id="etl-arrow-l" viewBox="0 0 10 10" refX="3" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M 10 1.5 L 2 5 L 10 8.5 z" fill="#334155" />
      </marker>
      <marker id="etl-jump-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0D9488" />
      </marker>
    </defs>
    <line x1="22" y1="52" x2="258" y2="52" stroke="#334155" stroke-width="1.8" marker-start="url(#etl-arrow-l)" marker-end="url(#etl-arrow-r)" />
    <path d="M 58 46 Q 140 12 220 44" fill="none" stroke="#0D9488" stroke-width="1.8" stroke-dasharray="4 3" marker-end="url(#etl-jump-arrow)" />
    <rect x="118" y="10" width="44" height="17" rx="8.5" fill="#F0FDFA" stroke="#0D9488" stroke-width="1.2" />
    <text x="140" y="22.5" text-anchor="middle" font-size="11" font-weight="900" font-family="system-ui, sans-serif" fill="#0F766E">${jumpText}</text>
    <line x1="58" y1="47" x2="58" y2="57" stroke="#4F46E5" stroke-width="1.8" />
    <circle cx="58" cy="52" r="4.2" fill="#4F46E5" stroke="#FFFFFF" stroke-width="1.2" />
    <text x="58" y="72" text-anchor="middle" font-size="11.5" font-weight="900" font-family="system-ui, sans-serif" fill="#312E81">${startLabel}${startPeriod}</text>
    <line x1="222" y1="47" x2="222" y2="57" stroke="#0D9488" stroke-width="1.8" />
    <circle cx="222" cy="52" r="4.2" fill="#0D9488" stroke="#FFFFFF" stroke-width="1.2" />
    <text x="222" y="72" text-anchor="middle" font-size="11.5" font-weight="900" font-family="system-ui, sans-serif" fill="#115E59">${endLabel}${endPeriod}</text>
  </svg>`;
}

export function tryBuildElapsedTimeNumberLineSvg(
  description: string,
  numeralMode: NumeralDisplayMode = "western"
): string | null {
  const norm = toWesternNumeralsSSOT(description || "")
    .replace(/\\+\(|\\+\)|[`$]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (
    !/(?:خط\s*(?:ال)?أعداد|الوقت\s*المنقضي|الزمن\s*المنقضي)/i.test(norm) ||
    !/(?:الساعة|الوقت\s*المنقضي|الزمن\s*المنقضي|صباحاً|صباحا|ظهراً|ظهرا|عصراً|عصرا|مساءً|مساء)/i.test(
      norm
    )
  ) {
    return null;
  }

  const matches = Array.from(norm.matchAll(TIME_TOKEN_RE));
  if (matches.length < 2) return null;

  const parseEndpoint = (m: RegExpMatchArray): ParsedTimeEndpoint => ({
    timeStr: m[1].replace(/\s+/g, ""),
    periodAr: m[2]?.trim(),
  });

  const start = parseEndpoint(matches[0]);
  const end = parseEndpoint(matches[1]);
  return renderElapsedTimeNumberLineSvg(
    {
      startTime: start.timeStr,
      endTime: end.timeStr,
      startPeriodAr: start.periodAr,
      endPeriodAr: end.periodAr,
    },
    numeralMode
  );
}
