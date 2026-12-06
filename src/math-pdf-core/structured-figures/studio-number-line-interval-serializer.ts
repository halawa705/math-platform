/**
 * @file studio-number-line-interval-serializer.ts
 * @description محوّل ومفسّر خط الأعداد والفترات المصرية (`[]` و `][`) بين بيانات `NumberLineFigureSpec`
 * ورسوم الـ SVG عبر وسم `data-nl-spec` لاستعادة التعديل البصري بدقة 100%.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { NumberLineFigureSpec } from "./structured-figure-spec-ssot";
import { buildStructuredNumberLineFigure } from "./structured-graph-figure-builder";

export const MODULE_ID_STUDIO_NUMBER_LINE_INTERVAL_SERIALIZER =
  "studio_number_line_interval_serializer" as const;

export interface NumberLineIntervalInput {
  readonly from?: number;
  readonly to?: number;
  readonly fromClosed?: boolean;
  readonly toClosed?: boolean;
}

export function formatEgyptianIntervalLabel(iv: NumberLineIntervalInput): string {
  const left =
    iv.from === undefined
      ? "]−∞"
      : iv.fromClosed !== false
        ? `[${iv.from}`
        : `]${iv.from}`;
  const right =
    iv.to === undefined
      ? "+∞["
      : iv.toClosed !== false
        ? `${iv.to}]`
        : `${iv.to}[`;
  return `${left}, ${right}`;
}

export function serializeNumberLineSpecToSvg(
  spec: NumberLineFigureSpec,
  numeralMode: NumeralDisplayMode = "western",
  notationLanguage: MathNotationLanguage = "english"
): string {
  const safeMin = Number.isFinite(spec.min) ? spec.min : -5;
  const safeMax = Number.isFinite(spec.max) && spec.max > safeMin ? spec.max : safeMin + 10;
  const normalized: NumberLineFigureSpec = {
    template: "number_line",
    min: safeMin,
    max: safeMax,
    ...(spec.step && spec.step > 0 ? { step: spec.step } : {}),
    ...(spec.title?.trim() ? { title: spec.title.trim() } : {}),
    ...(spec.intervals && spec.intervals.length > 0 ? { intervals: spec.intervals } : {}),
    ...(spec.points && spec.points.length > 0 ? { points: spec.points } : {}),
  };
  return buildStructuredNumberLineFigure(normalized, "nl_editor", notationLanguage, numeralMode).rawSvgMarkup ?? "";
}

export function parseNumberLineSpecFromSvg(svg?: string): NumberLineFigureSpec | null {
  if (!svg) return null;
  const match = svg.match(/data-nl-spec="([^"]+)"/i);
  if (!match?.[1]) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(match[1]));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const rec = parsed as Record<string, unknown>;
    if (rec.template !== "number_line") return null;
    const min = Number(rec.min);
    const max = Number(rec.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return null;
    return {
      template: "number_line",
      min,
      max,
      ...(typeof rec.step === "number" && rec.step > 0 ? { step: rec.step } : {}),
      ...(typeof rec.title === "string" ? { title: rec.title } : {}),
      ...(Array.isArray(rec.intervals) ? { intervals: rec.intervals as NumberLineFigureSpec["intervals"] } : {}),
      ...(Array.isArray(rec.points) ? { points: rec.points as NumberLineFigureSpec["points"] } : {}),
    };
  } catch {
    return null;
  }
}

export function shouldHighlightNumberLineEditorForPrompt(promptAr: string): boolean {
  return /(?:فترة|الفترات|خط\s*الأعداد|\]\s*-?\d|\[\s*-?\d[^,\n]*,\s*-?\d)/i.test(promptAr || "");
}
