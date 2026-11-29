/**
 * @file graph-fact-parser.ts
 * @description منسق تحليل وسوم الرسوم البيانية [رسم بياني: ...] إلى CartesianGraphSpec v2 (المرحلة 3):
 * يربط المحللات الذرية (الخطي، التربيعي، المقياس، متعدد التعريف، النقاط والمدى)
 * مع التحقق الصارم من الاتساق الرياضي وتفادي التناقض.
 * @invariant ملف ذري منسق باسم فريد عالمياً وفق دستور المنصة (< 150 سطراً).
 */

import type {
  CartesianGraphSpec,
  GraphFunctionSpec,
  GraphPointSpec,
  PiecewiseBranchSpec,
} from "@/core/ssot/cartesian-graph-spec-ssot";
import { normalizeGeometryText } from "../fact-compositor/geo-fact-splitter";
import { parseLinearFunctionOrInequality } from "./linear-function-parser";
import { parseQuadraticFunction } from "./quadratic-function-parser";
import { parseAbsoluteValueFunction } from "./absolute-value-function-parser";
import { parsePiecewiseBranch, assemblePiecewiseFunction } from "./piecewise-function-parser";
import { parseDomainRangeClause, parseCoordinatePoint } from "./graph-points-and-domain-parser";
import { checkCartesianGraphConsistency } from "./cartesian-consistency-checker";

export const MODULE_ID_GRAPH_FACT_PARSER = "graph_fact_parser" as const;

function extractInlineCoordinatePoints(text: string): GraphPointSpec[] {
  const results: GraphPointSpec[] = [];
  const seen = new Set<string>();
  const re =
    /(?:(?<![أ-يA-Za-z])([A-Za-z]|[أ-ي]ـ?)\s*)?\(\s*([+-]?\d+(?:\.\d+)?)\s*[،,]\s*([+-]?\d+(?:\.\d+)?)\s*\)/gu;
  for (const m of text.matchAll(re)) {
    const rawLabel = (m[1] || "").trim();
    const label = rawLabel && !/^[ةو]$/.test(rawLabel) ? rawLabel : undefined;
    const x = Number(m[2]);
    const y = Number(m[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const key = `${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      results.push({ x, y, label, style: "solid" });
    }
  }
  return results;
}

function tryInferCollinearLinearFunction(
  points: readonly GraphPointSpec[],
  hasStartingRayCue: boolean
): GraphFunctionSpec | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (Math.abs(last.x - first.x) < 1e-6) return null;
  const slope = (last.y - first.y) / (last.x - first.x);
  const intercept = first.y - slope * first.x;
  const allOnLine = sorted.every((pt) => Math.abs(pt.y - (slope * pt.x + intercept)) < 1e-4);
  if (!allOnLine) return null;
  return {
    kind: "linear",
    a: slope,
    b: intercept,
    c: 0,
    domain: hasStartingRayCue ? { min: first.x, includeMin: true } : undefined,
  };
}

export function parseCartesianGraphDescription(rawDescription: string): CartesianGraphSpec | null {
  const preCleaned = (rawDescription || "").replace(/\\+\(|\\+\)|[`$]/g, " ");
  const cleaned = normalizeGeometryText(preCleaned)
    .replace(/^\[?\s*(?:رسم\s*بياني|نموذج\s*بصري)\s*:\s*/u, "")
    .replace(/\]$/u, "");
  const parts = cleaned.split(/[;؛\n]/).map((s) => s.trim()).filter(Boolean);

  const functions: GraphFunctionSpec[] = [];
  const points: GraphPointSpec[] = [];
  const piecewiseBranches: PiecewiseBranchSpec[] = [];

  const xAxisLabel = cleaned.match(/المحور\s*الأفقي[^،.;\n]*?\b([a-zA-Z])\b/)?.[1];
  const yAxisLabel = cleaned.match(/المحور\s*الرأسي[^،.;\n]*?\b([a-zA-Z])\b/)?.[1];

  let xMin = -5;
  let xMax = 5;
  let yMin = -5;
  let yMax = 5;
  let explicitLimits = false;

  for (const part of parts) {
    // 1. نطاق المحاور الصريح
    const limits = parseDomainRangeClause(part);
    if (limits) {
      xMin = limits.xMin;
      xMax = limits.xMax;
      if (limits.yMin !== undefined && limits.yMax !== undefined) {
        yMin = limits.yMin;
        yMax = limits.yMax;
      }
      explicitLimits = true;
      continue;
    }

    // 2. النقاط الإحداثية (مفردة أو متعددة داخل جملة عربية)
    const coordPairsCount = (part.match(/\(\s*[+-]?\d+(?:\.\d+)?\s*[،,]\s*[+-]?\d+(?:\.\d+)?\s*\)/g) ?? []).length;
    const hasProseAroundPoints = /تمثيل\s*بياني|مستوى\s*إحداثي|خط(?:ًا|اً)?\s*مستقيم|يمر\s*بالنقاط|المحور/i.test(part);
    if (coordPairsCount > 1 || (coordPairsCount === 1 && hasProseAroundPoints)) {
      const inlinePts = extractInlineCoordinatePoints(part);
      for (const p of inlinePts) points.push(p);
    } else if (coordPairsCount === 1) {
      const pt = parseCoordinatePoint(part);
      if (pt) {
        points.push(pt);
        continue;
      }
    }

    // 3. فرع دالة متعددة التعريف
    const branch = parsePiecewiseBranch(part);
    if (branch) {
      piecewiseBranches.push(branch);
      continue;
    }

    // 4. دالة تربيعية
    const quad = parseQuadraticFunction(part, cleaned);
    if (quad) {
      functions.push(quad);
      continue;
    }

    // 5. دالة مقياس (قيمة مطلقة)
    const abs = parseAbsoluteValueFunction(part, cleaned);
    if (abs) {
      functions.push(abs);
      continue;
    }

    // 6. دالة أو متباينة خطية
    const lin = parseLinearFunctionOrInequality(part);
    if (lin) {
      functions.push(lin);
      continue;
    }
  }

  // استنتاج الخط المستقيم من النقاط المتسامتة إذا وصف السؤال خطاً مستقيماً يمر بالنقاط
  if (
    functions.length === 0 &&
    points.length >= 2 &&
    /خط(?:ًا|اً)?\s*مستقيم(?:ًا|اً)?|يمر\s*بالنقاط|شعاع/i.test(cleaned)
  ) {
    const inferredLine = tryInferCollinearLinearFunction(points, /يبدأ\s*من/i.test(cleaned));
    if (inferredLine) functions.push(inferredLine);
  }

  // تجميع الفروع متعددة التعريف إن وُجدت
  if (piecewiseBranches.length > 0) {
    functions.push(assemblePiecewiseFunction(piecewiseBranches));
  }

  if (functions.length === 0 && points.length === 0) return null;

  // إذا لم توجد أي دالة رياضية وكان الوصف يخص مضلعاً هندسياً في المستوى الإحداثي (مستطيل، مربع، معين، مثلث)
  // يُترك لمحرك الهندسة ليرسم المضلع وأضلاعه وأقطاره وزواياه القائمة بدلاً من شبكة دالة فارغة
  if (
    functions.length === 0 &&
    /(?:مستطيل|مربع|معين|متوازي\s*أضلاع|شبه\s*منحرف|مثلث)/i.test(cleaned)
  ) {
    return null;
  }

  // توسيع المدى تلقائياً إن لم يُحدد صراحة ليشمل جميع النقاط الحرجة
  if (!explicitLimits) {
    const allNonNegativePoints = points.length > 0 && points.every((p) => p.x >= 0 && p.y >= 0);
    const hasFirstQuadCue =
      allNonNegativePoints &&
      (functions.every((f) => f.domain?.min !== undefined && f.domain.min >= 0) ||
        /يبدأ\s*من|الربع\s*الأول|المسافة|الزمن|الساعات/i.test(cleaned));
    if (hasFirstQuadCue) {
      const maxPtX = Math.max(...points.map((p) => p.x), 3);
      const maxPtY = Math.max(...points.map((p) => p.y), 4);
      xMin = 0;
      yMin = 0;
      xMax = Math.max(4, Math.ceil(maxPtX * 1.25));
      yMax = Math.max(5, Math.ceil(maxPtY * 1.2));
    } else {
      for (const pt of points) {
        xMin = Math.min(xMin, Math.floor(pt.x) - 1);
        xMax = Math.max(xMax, Math.ceil(pt.x) + 1);
        yMin = Math.min(yMin, Math.floor(pt.y) - 1);
        yMax = Math.max(yMax, Math.ceil(pt.y) + 1);
      }
      for (const fn of functions) {
        if (fn.kind === "quadratic" && fn.a !== 0) {
          const vx = -fn.b / (2 * fn.a);
          const vy = fn.a * vx * vx + fn.b * vx + fn.c;
          xMin = Math.min(xMin, Math.floor(vx) - 3);
          xMax = Math.max(xMax, Math.ceil(vx) + 3);
          yMin = Math.min(yMin, Math.floor(vy) - 2);
          yMax = Math.max(yMax, Math.ceil(vy) + 2);
        } else if (fn.kind === "absolute") {
          xMin = Math.min(xMin, Math.floor(fn.b) - 3);
          xMax = Math.max(xMax, Math.ceil(fn.b) + 3);
          yMin = Math.min(yMin, Math.floor(fn.c) - 2);
          yMax = Math.max(yMax, Math.ceil(fn.c) + 2);
        }
      }
    }
  }

  const spec: CartesianGraphSpec = {
    xMin,
    xMax,
    yMin,
    yMax,
    functions,
    points,
    xAxisLabel,
    yAxisLabel,
  };

  // فحص الاتساق: رفض التناقض الرياضي الصريح
  const report = checkCartesianGraphConsistency(spec);
  if (!report.isValid) {
    return null;
  }

  return spec;
}
