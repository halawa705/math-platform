/**
 * @file clean-stat-axis-step-solver.ts
 * @description حاسب ذري لتدريج وحدود محاور الرسوم الإحصائية (مخطط النقاط ومخطط الصندوق):
 * يختار خطوة قراءة نظيفة (مثل 1، 2، 5، 10، 20، 25، 50، 0.5) تنطبق على جميع النقاط الفعلية
 * لمنع ظهور تدريجات غير مقروءة مثل (10، 17، 24، 31...).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

export const MODULE_ID_CLEAN_STAT_AXIS_STEP_SOLVER =
  "clean_stat_axis_step_solver" as const;

export interface CleanStatAxisOptions {
  readonly maxTicks?: number;
  readonly alignBounds?: boolean;
}

export interface CleanStatAxisResult {
  readonly axisMin: number;
  readonly axisMax: number;
  readonly step: number;
}

const NICE_STEP_CANDIDATES: readonly number[] = [
  0.1, 0.2, 0.25, 0.5,
  1, 2, 2.5, 5,
  10, 20, 25, 50,
  100, 200, 250, 500,
  1000, 2000, 2500, 5000,
  10000, 20000, 25000, 50000,
];

function integerGcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function roundTo2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeCleanStatAxisBoundsAndStep(
  rawValues: readonly number[],
  options: CleanStatAxisOptions = {}
): CleanStatAxisResult {
  const maxTicks = options.maxTicks ?? 13;
  const alignBounds = options.alignBounds ?? false;

  const sorted = Array.from(
    new Set(rawValues.filter((v) => Number.isFinite(v)).map(roundTo2))
  ).sort((a, b) => a - b);

  if (sorted.length === 0) {
    return { axisMin: 0, axisMax: 10, step: 2 };
  }
  if (sorted.length === 1) {
    const v = sorted[0];
    return { axisMin: v - 2, axisMax: v + 2, step: 1 };
  }

  const minV = sorted[0];
  const maxV = sorted[sorted.length - 1];
  const span = Math.max(maxV - minV, 0.01);

  // Compute GCD across consecutive positive differences scaled by 100 (supports decimals up to 0.01)
  const diffsScaled: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const d = Math.round((sorted[i] - sorted[i - 1]) * 100);
    if (d > 0) diffsScaled.push(d);
  }

  let baseGcd = 0;
  if (diffsScaled.length > 0) {
    const gScaled = diffsScaled.reduce((acc, d) => integerGcd(acc, d));
    baseGcd = roundTo2(gScaled / 100);
  }

  const gcdStepFits =
    baseGcd > 0 &&
    baseGcd <= 1000 &&
    Math.floor(span / baseGcd + 1e-6) + 1 <= maxTicks &&
    sorted.every((v) => {
      const k = (v - minV) / baseGcd;
      return Math.abs(k - Math.round(k)) < 1e-4;
    });

  if (gcdStepFits) {
    if (!alignBounds) {
      return { axisMin: minV, axisMax: maxV, step: baseGcd };
    }
    const alignedMin = roundTo2(Math.floor(minV / baseGcd + 1e-6) * baseGcd);
    const alignedMax = roundTo2(Math.ceil(maxV / baseGcd - 1e-6) * baseGcd);
    if (Math.floor((alignedMax - alignedMin) / baseGcd + 1e-6) + 1 <= maxTicks) {
      return { axisMin: alignedMin, axisMax: alignedMax, step: baseGcd };
    }
    return { axisMin: minV, axisMax: maxV, step: baseGcd };
  }

  // Fallback to smallest clean human-friendly step covering aligned bounds within maxTicks
  for (const cand of NICE_STEP_CANDIDATES) {
    const lo = roundTo2(Math.floor(minV / cand + 1e-6) * cand);
    const hi = roundTo2(Math.ceil(maxV / cand - 1e-6) * cand);
    const ticks = Math.floor((hi - lo) / cand + 1e-6) + 1;
    if (ticks <= maxTicks && hi > lo) {
      return { axisMin: lo, axisMax: hi, step: cand };
    }
  }

  const power = Math.pow(10, Math.floor(Math.log10(span)));
  const fallbackStep = roundTo2(Math.max(power / 2, Math.ceil(span / Math.max(1, maxTicks - 1) / power) * power));
  const lo = roundTo2(Math.floor(minV / fallbackStep) * fallbackStep);
  const hi = roundTo2(Math.ceil(maxV / fallbackStep) * fallbackStep);
  return { axisMin: lo, axisMax: Math.max(hi, lo + fallbackStep), step: fallbackStep };
}
