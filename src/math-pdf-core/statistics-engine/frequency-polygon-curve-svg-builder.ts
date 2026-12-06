/**
 * @file frequency-polygon-curve-svg-builder.ts
 * @description مصيّر المضلع التكراري، المنحنى التكراري، والمنحنى المتجمع الصاعد والهابط (أو كليهما معاً لإيجاد الوسيط):
 * يطبق الحدود الفعلية للفئات (الصاعد يبدأ من 0 والهابط ينتهي عند 0)، ويرسم نقطة تقاطع الوسيط بخطوط منقطة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (<= 220 سطراً).
 */

import type { ParsedStatisticsSpec } from "./statistics-tag-parser";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import {
  buildMonotoneCubicSplineSvgPath,
  solveMonotoneCubicSplineXForY,
} from "./monotone-cubic-spline-svg-path";

export const MODULE_ID_FREQUENCY_POLYGON_CURVE_SVG_BUILDER =
  "frequency_polygon_curve_svg_builder" as const;

interface BoundarySeries {
  readonly boundaries: readonly string[];
  readonly ascValues: readonly number[];
  readonly descValues: readonly number[];
  readonly isPreAccumulated: boolean;
}

function resolveCumulativeBoundaries(spec: ParsedStatisticsSpec): BoundarySeries {
  const cats = spec.categories;
  const values = cats.map((c) => c.value);
  const hasIntervalDashes = cats.some((c) => /\d\s*[-–]\s*$/.test(c.label.trim()));
  const isNonDecreasing =
    values.length >= 3 && values.every((v, i) => i === 0 || v >= values[i - 1]);
  const isNonIncreasing =
    values.length >= 3 && values.every((v, i) => i === 0 || v <= values[i - 1]);

  if (
    (spec.chartType === "ascending_ogive" || spec.chartType === "dual_ogive") &&
    !hasIntervalDashes &&
    values[0] === 0 &&
    isNonDecreasing
  ) {
    const totalMax = values[values.length - 1] || 0;
    const boundaries = cats.map((c) => c.label.replace(/^أقل\s*من\s*/i, "").trim());
    const ascValues = [...values];
    const descValues = values.map((v) => Math.max(0, totalMax - v));
    return { boundaries, ascValues, descValues, isPreAccumulated: true };
  }

  if (
    spec.chartType === "descending_ogive" &&
    !hasIntervalDashes &&
    values[values.length - 1] === 0 &&
    isNonIncreasing
  ) {
    const totalMax = values[0] || 0;
    const boundaries = cats.map((c) => c.label.replace(/^(?:فأكثر|أكثر\s*من)\s*/i, "").trim());
    const descValues = [...values];
    const ascValues = values.map((v) => Math.max(0, totalMax - v));
    return { boundaries, ascValues, descValues, isPreAccumulated: true };
  }

  const parsedLowers = cats.map((c) => {
    const m = c.label.match(/(\d+(?:\.\d+)?)\s*[-–]?\s*(\d+(?:\.\d+)?)?/);
    return m ? { lo: Number(m[1]), hi: m[2] ? Number(m[2]) : undefined } : null;
  });

  const allNumeric = parsedLowers.every((p) => p !== null);
  let boundaries: string[];
  if (allNumeric && parsedLowers.length >= 2) {
    const lowers = parsedLowers.map((p) => p!.lo);
    const step = lowers[1] - lowers[0] > 0 ? lowers[1] - lowers[0] : 10;
    const lastHi = parsedLowers[parsedLowers.length - 1]!.hi ?? lowers[lowers.length - 1] + step;
    boundaries = [...lowers.map(String), String(lastHi)];
  } else {
    boundaries = ["0", ...cats.map((c) => c.label)];
  }

  const total = cats.reduce((s, x) => s + x.value, 0);
  const ascValues: number[] = [0];
  let running = 0;
  for (const c of cats) {
    running += c.value;
    ascValues.push(running);
  }
  const descValues: number[] = [total];
  let rem = total;
  for (const c of cats) {
    rem = Math.max(0, rem - c.value);
    descValues.push(rem);
  }

  return { boundaries, ascValues, descValues, isPreAccumulated: false };
}

function chooseNiceYStep(yMax: number): number {
  if (yMax <= 6) return 1;
  if (yMax <= 14) return 2;
  if (yMax <= 35) return 5;
  if (yMax <= 70) return 10;
  if (yMax <= 150) return 20;
  return Math.max(25, Math.ceil(yMax / 5 / 5) * 5);
}

export function buildFrequencyPolygonOrCurveSvgMarkup(
  spec: ParsedStatisticsSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const isOgive =
    spec.chartType === "ascending_ogive" ||
    spec.chartType === "descending_ogive" ||
    spec.chartType === "dual_ogive";
  const showMedian =
    isOgive && (spec.chartType === "dual_ogive" || (spec.chartType === "ascending_ogive" && Boolean(spec.medianLookup)));
  const width = 285;
  const height = showMedian ? 212 : 195;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 32;
  const padBottom = showMedian ? 48 : 34;
  const spanW = width - padLeft - padRight;
  const spanH = height - padTop - padBottom;

  const gridSvg: string[] = [
    `<text x="${(width / 2).toFixed(1)}" y="19" text-anchor="middle" font-size="11" font-weight="900" fill="#0F172A">${spec.titleArabic}</text>`,
  ];

  if (isOgive) {
    const { boundaries, ascValues, descValues, isPreAccumulated } = resolveCumulativeBoundaries(spec);
    const total = Math.max(ascValues[ascValues.length - 1] || 0, 5);
    const yStep = chooseNiceYStep(total);
    const yMax = Math.ceil(total / yStep) * yStep;
    const n = Math.max(boundaries.length - 1, 1);
    const sx = (idx: number) => padLeft + (idx / n) * spanW;
    const sy = (val: number) => height - padBottom - (val / yMax) * spanH;

    for (let v = 0; v <= yMax; v += yStep) {
      const py = sy(v);
      gridSvg.push(
        `<line x1="${padLeft}" y1="${py.toFixed(1)}" x2="${(width - padRight).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#E2E8F0" stroke-width="0.75" />`,
        `<text data-furniture="1" x="${(padLeft - 7).toFixed(1)}" y="${(py + 2.8).toFixed(1)}" direction="ltr" unicode-bidi="isolate" text-anchor="end" font-size="8" font-weight="700" fill="#475569">${formatNumeralsByModeSSOT(v, numeralMode)}</text>`
      );
    }

    boundaries.forEach((b, idx) => {
      const px = sx(idx);
      gridSvg.push(
        `<line x1="${px.toFixed(1)}" y1="${padTop}" x2="${px.toFixed(1)}" y2="${height - padBottom}" stroke="#F1F5F9" stroke-width="0.7" />`,
        `<line x1="${px.toFixed(1)}" y1="${height - padBottom}" x2="${px.toFixed(1)}" y2="${height - padBottom + 3.5}" stroke="#0F172A" stroke-width="1" />`,
        `<text x="${px.toFixed(1)}" y="${height - padBottom + 13.5}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="8" font-weight="700" fill="#1E293B">${formatNumeralsByModeSSOT(b, numeralMode)}</text>`
      );
    });

    gridSvg.push(
      `<line x1="${padLeft}" y1="${height - padBottom}" x2="${width - padRight + 4}" y2="${height - padBottom}" stroke="#0F172A" stroke-width="1.3" />`,
      `<line x1="${padLeft}" y1="${padTop - 4}" x2="${padLeft}" y2="${height - padBottom}" stroke="#0F172A" stroke-width="1.3" />`
    );

    const curvesOut: string[] = [];
    const showAsc = spec.chartType === "ascending_ogive" || spec.chartType === "dual_ogive";
    const showDesc = spec.chartType === "descending_ogive" || spec.chartType === "dual_ogive";

    const ascPts = ascValues.map((v, idx) => ({ x: sx(idx), y: sy(v), val: v }));
    const descPts = descValues.map((v, idx) => ({ x: sx(idx), y: sy(v), val: v }));

    if (showAsc) {
      curvesOut.push(`<path d="${buildMonotoneCubicSplineSvgPath(ascPts)}" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />`);
      ascPts.forEach((p, idx) => {
        const rawFreq = isPreAccumulated
          ? p.val
          : idx === 0
            ? 0
            : (spec.categories[idx - 1]?.value ?? p.val);
        curvesOut.push(`<circle data-given-values="${rawFreq}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.8" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.1" />`);
      });
    }
    if (showDesc) {
      curvesOut.push(`<path d="${buildMonotoneCubicSplineSvgPath(descPts)}" fill="none" stroke="#0D9488" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />`);
      descPts.forEach((p, idx) => {
        const rawFreq = isPreAccumulated
          ? p.val
          : idx < spec.categories.length
            ? (spec.categories[idx]?.value ?? p.val)
            : 0;
        curvesOut.push(`<circle data-given-values="${rawFreq}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.8" fill="#0D9488" stroke="#FFFFFF" stroke-width="1.1" />`);
      });
    }
    const yAxisTitle = spec.chartType === "descending_ogive" ? "التكرار المتجمع الهابط" : "التكرار المتجمع الصاعد";
    gridSvg.push(
      `<text x="${((padLeft + width - padRight) / 2).toFixed(1)}" y="${(height - 4.5).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="800" fill="#334155">المجموعات</text>`,
      `<text x="11" y="${((padTop + height - padBottom) / 2).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="800" fill="#334155" transform="rotate(-90 11 ${((padTop + height - padBottom) / 2).toFixed(1)})">${yAxisTitle}</text>`
    );

    if (showMedian) {
      // حساب تقاطع الصاعد والهابط عند N / 2 على المنحنى التكعيبي نفسه لإسقاط الوسيط بدقة تامة
      const half = total / 2;
      const medY = sy(half);
      const medX = solveMonotoneCubicSplineXForY(ascPts, medY) ?? padLeft + spanW / 2;
      curvesOut.push(
        `<line x1="${padLeft}" y1="${medY.toFixed(1)}" x2="${medX.toFixed(1)}" y2="${medY.toFixed(1)}" stroke="#DC2626" stroke-width="1.1" stroke-dasharray="3,2" />`,
        `<line x1="${medX.toFixed(1)}" y1="${medY.toFixed(1)}" x2="${medX.toFixed(1)}" y2="${height - padBottom}" stroke="#DC2626" stroke-width="1.1" stroke-dasharray="3,2" />`,
        `<circle cx="${medX.toFixed(1)}" cy="${medY.toFixed(1)}" r="3.2" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.1" />`,
        `<text x="${medX.toFixed(1)}" y="${(height - padBottom + 26).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="800" fill="#DC2626">الوسيط</text>`
      );
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" direction="ltr" class="w-full h-auto select-none">${gridSvg.join("")}${curvesOut.join("")}</svg>`;
  }

  // المضلع التكراري / المنحنى التكراري / الخطوط المنكسرة
  const cats = spec.categories;
  const maxFreq = Math.max(...cats.map((c) => c.value), 5);
  const yStep = chooseNiceYStep(Math.ceil(maxFreq * 1.15));
  const yMax = Math.ceil((maxFreq * 1.1) / yStep) * yStep;

  const sx = (idx: number) => padLeft + ((idx + 0.5) / cats.length) * spanW;
  const sy = (freq: number) => height - padBottom - (freq / yMax) * spanH;

  for (let val = 0; val <= yMax; val += yStep) {
    const py = sy(val);
    gridSvg.push(
      `<line x1="${padLeft}" y1="${py.toFixed(1)}" x2="${(width - padRight).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#E2E8F0" stroke-width="0.8" />`,
      `<text data-furniture="1" x="${(padLeft - 7).toFixed(1)}" y="${(py + 3).toFixed(1)}" direction="ltr" unicode-bidi="isolate" text-anchor="end" font-size="7" font-weight="700" fill="#64748B">${formatNumeralsByModeSSOT(val, numeralMode)}</text>`
    );
  }

  gridSvg.push(
    `<line x1="${padLeft}" y1="${height - padBottom}" x2="${width - padRight}" y2="${height - padBottom}" stroke="#0F172A" stroke-width="1.25" />`,
    `<line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${height - padBottom}" stroke="#0F172A" stroke-width="1.25" />`
  );

  const points: { x: number; y: number; rawValue: number }[] = [];
  cats.forEach((cat, idx) => {
    const px = sx(idx);
    const py = sy(cat.value);
    points.push({ x: px, y: py, rawValue: cat.value });
    const formattedCat = formatNumeralsByModeSSOT(cat.label, numeralMode);
    gridSvg.push(
      `<line x1="${px.toFixed(1)}" y1="${height - padBottom}" x2="${px.toFixed(1)}" y2="${height - padBottom + 4}" stroke="#0F172A" stroke-width="1.0" />`,
      `<text x="${px.toFixed(1)}" y="${height - padBottom + 14}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="8" font-weight="700" fill="#334155">\u2066${formattedCat}\u2069</text>`
    );
  });

  gridSvg.push(
    `<text x="${((padLeft + width - padRight) / 2).toFixed(1)}" y="${(height - 4.5).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="800" fill="#334155">${spec.xLabelArabic || "المجموعات"}</text>`,
    `<text x="11" y="${((padTop + height - padBottom) / 2).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="800" fill="#334155" transform="rotate(-90 11 ${((padTop + height - padBottom) / 2).toFixed(1)})">${spec.yLabelArabic || "التكرار"}</text>`
  );

  const isPolygon = spec.chartType === "frequency_polygon" || spec.chartType === "line_graph";
  const pathD = isPolygon
    ? points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")
    : buildMonotoneCubicSplineSvgPath(points);

  const curveSvg = `<path d="${pathD}" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />`;
  const pointsSvg = points
    .map(
      (p) => `<circle data-given-values="${p.rawValue}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.2" />`
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" direction="ltr" class="w-full h-auto select-none">${gridSvg.join("")}${curveSvg}${pointsSvg}</svg>`;
}
