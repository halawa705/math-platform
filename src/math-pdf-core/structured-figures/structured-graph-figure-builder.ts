/**
 * @file structured-graph-figure-builder.ts
 * @description الباني الحتمي للرسوم البيانية الكارتيزية (`cartesian_graph`) وخط الأعداد (`number_line`)
 * من مواصفات القوالب المهيكلة إلى `CartesianGraphSpec` أو `CanonicalGeometryFigureIR`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { CartesianGraphSpec, GraphFunctionSpec } from "../ssot/cartesian-graph-spec-ssot";
import type {
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { formatNumeralsByModeSSOT, type MathNotationLanguage, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type {
  CartesianGraphFigureSpec,
  NumberLineFigureSpec,
} from "./structured-figure-spec-ssot";
import { enrichCartesianGraphFromPrompt } from "./cartesian-graph-prompt-triangle-enricher";

export const MODULE_ID_STRUCTURED_GRAPH_FIGURE_BUILDER =
  "structured_graph_figure_builder" as const;

export function buildStructuredCartesianGraph(
  spec: CartesianGraphFigureSpec,
  contextPromptArabic?: string
): CartesianGraphSpec {
  const pts = spec.points ?? [];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const autoMinX = xs.length > 0 ? Math.min(-5, Math.floor(Math.min(...xs)) - 1) : -6;
  const autoMaxX = xs.length > 0 ? Math.max(5, Math.ceil(Math.max(...xs)) + 1) : 6;
  const autoMinY = ys.length > 0 ? Math.min(-5, Math.floor(Math.min(...ys)) - 1) : -6;
  const autoMaxY = ys.length > 0 ? Math.max(5, Math.ceil(Math.max(...ys)) + 1) : 6;

  const functions: GraphFunctionSpec[] = (spec.functions ?? []).map((f) => ({
    kind: f.kind,
    a: f.a ?? 1,
    b: f.b ?? 0,
    c: f.c ?? 0,
    label: f.label,
    dashed: f.dashed ?? (f.inequalityOp === ">" || f.inequalityOp === "<"),
    inequalityOp: f.inequalityOp,
    shadeHalfPlane:
      f.shadeHalfPlane ??
      (f.inequalityOp === ">" || f.inequalityOp === ">="
        ? "above"
        : f.inequalityOp === "<" || f.inequalityOp === "<="
          ? "below"
          : undefined),
    ...(f.domain ? { domain: f.domain } : {}),
    ...(f.branches ? { branches: f.branches } : {}),
  }));

  return enrichCartesianGraphFromPrompt(
    {
      xMin: spec.xMin ?? autoMinX,
      xMax: spec.xMax ?? autoMaxX,
      yMin: spec.yMin ?? autoMinY,
      yMax: spec.yMax ?? autoMaxY,
      ...(spec.xStep !== undefined ? { xStep: spec.xStep } : {}),
      ...(spec.yStep !== undefined ? { yStep: spec.yStep } : {}),
      ...(spec.xLabel ? { xAxisLabel: spec.xLabel } : {}),
      ...(spec.yLabel ? { yAxisLabel: spec.yLabel } : {}),
      functions,
      points: pts.map((p) => ({
        x: p.x,
        y: p.y,
        label: p.label,
        style: p.style ?? "solid",
        ...(p.hideCoordinates !== undefined ? { hideCoordinates: p.hideCoordinates } : {}),
      })),
      polygons: spec.polygons?.map((poly) => ({ vertices: poly.vertices })),
      ...(spec.inclinationAngle ? { inclinationAngle: spec.inclinationAngle } : {}),
      ...(spec.projections ? { projections: spec.projections } : {}),
      titleArabic: spec.title,
    },
    contextPromptArabic
  );
}

function isUnboundedEndpointValue(raw: unknown): boolean {
  if (raw === undefined || raw === null) return true;
  if (typeof raw === "number") return !Number.isFinite(raw);
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed === "" || /inf|∞/i.test(trimmed);
  }
  return false;
}

function resolveNumberLineIntervalBounds(
  iv: NonNullable<NumberLineFigureSpec["intervals"]>[number],
  spec: NumberLineFigureSpec,
  contextPromptArabic?: string
): { readonly from?: number; readonly to?: number } {
  let from: number | undefined = isUnboundedEndpointValue(iv.from) ? undefined : Number(iv.from);
  let to: number | undefined = isUnboundedEndpointValue(iv.to) ? undefined : Number(iv.to);

  if (contextPromptArabic) {
    const prompt = contextPromptArabic;
    if (from !== undefined && to === spec.max) {
      const posInfRe = new RegExp(`(?:\\\\lbrack|\\\\rbrack|[\\]\\[])\\s*${from}\\s*[,،]\\s*(?:\\+?\\s*(?:\\\\infty|∞))\\s*(?:\\\\lbrack|\\\\rbrack|[\\]\\[])`);
      if (posInfRe.test(prompt)) to = undefined;
    }
    if (to !== undefined && from === spec.min) {
      const negInfRe = new RegExp(`(?:\\\\lbrack|\\\\rbrack|[\\]\\[])\\s*-\\s*(?:\\\\infty|∞)\\s*[,،]\\s*${to}\\s*(?:\\\\lbrack|\\\\rbrack|[\\]\\[])`);
      if (negInfRe.test(prompt)) from = undefined;
    }
  }

  return { from, to };
}

export function buildStructuredNumberLineFigure(
  spec: NumberLineFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western",
  contextPromptArabic?: string
): CanonicalGeometryFigureIR {
  const width = 340;
  const intervals = spec.intervals ?? [];
  const isStacked = intervals.length >= 2;
  const height = isStacked ? 116 : 94;
  const padX = 28;
  const axisY = isStacked ? 58 : 50;
  const span = Math.max(1, spec.max - spec.min);
  const step = spec.step && spec.step > 0 ? spec.step : span <= 12 ? 1 : Math.ceil(span / 8);
  const toX = (val: number) => padX + ((val - spec.min) / span) * (width - padX * 2);

  const svgParts: string[] = [
    `<line x1="${padX - 12}" y1="${axisY}" x2="${width - padX + 12}" y2="${axisY}" stroke="#0F172A" stroke-width="1.6" />`,
    `<polygon points="${padX - 16},${axisY} ${padX - 8},${axisY - 4} ${padX - 8},${axisY + 4}" fill="#0F172A" />`,
    `<polygon points="${width - padX + 16},${axisY} ${width - padX + 8},${axisY - 4} ${width - padX + 8},${axisY + 4}" fill="#0F172A" />`,
  ];

  if (spec.title) {
    svgParts.push(
      `<text x="${width / 2}" y="16" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0F172A">${spec.title}</text>`
    );
  }

  for (let v = spec.min; v <= spec.max + 1e-9; v += step) {
    const val = Number(v.toFixed(2));
    const x = toX(val);
    svgParts.push(
      `<line x1="${x.toFixed(1)}" y1="${axisY - 4}" x2="${x.toFixed(1)}" y2="${axisY + 4}" stroke="#334155" stroke-width="1.1" />`,
      `<text x="${x.toFixed(1)}" y="${axisY + 18}" text-anchor="middle" direction="ltr" unicode-bidi="isolate" font-size="9" font-weight="700" fill="#334155">${formatNumeralsByModeSSOT(val, numeralMode)}</text>`
    );
  }

  intervals.forEach((iv, idx) => {
    const { from, to } = resolveNumberLineIntervalBounds(iv, spec, contextPromptArabic);
    const color = idx === 1 ? "#059669" : "#0284C7";
    const iy = isStacked ? (idx === 0 ? axisY - 16 : axisY + 28) : axisY;
    const x1 = from !== undefined ? toX(Math.max(spec.min, Math.min(spec.max, from))) : padX - 10;
    const x2 = to !== undefined ? toX(Math.min(spec.max, Math.max(spec.min, to))) : width - padX + 10;
    if (isStacked && from !== undefined) {
      svgParts.push(`<line x1="${x1.toFixed(1)}" y1="${axisY}" x2="${x1.toFixed(1)}" y2="${iy}" stroke="${color}" stroke-width="1.1" stroke-dasharray="2.5,2" />`);
    }
    if (isStacked && to !== undefined) {
      svgParts.push(`<line x1="${x2.toFixed(1)}" y1="${axisY}" x2="${x2.toFixed(1)}" y2="${iy}" stroke="${color}" stroke-width="1.1" stroke-dasharray="2.5,2" />`);
    }
    svgParts.push(`<line x1="${x1.toFixed(1)}" y1="${iy}" x2="${x2.toFixed(1)}" y2="${iy}" stroke="${color}" stroke-width="${isStacked ? "3.2" : "4"}" />`);
    if (from === undefined) {
      svgParts.push(`<polygon points="${padX - 16},${iy} ${padX - 7},${iy - 4.5} ${padX - 7},${iy + 4.5}" fill="${color}" />`);
    } else {
      svgParts.push(`<circle cx="${x1.toFixed(1)}" cy="${iy}" r="4.5" fill="${iv.fromClosed !== false ? color : "#FFFFFF"}" stroke="${color}" stroke-width="2" />`);
    }
    if (to === undefined) {
      svgParts.push(`<polygon points="${width - padX + 16},${iy} ${width - padX + 7},${iy - 4.5} ${width - padX + 7},${iy + 4.5}" fill="${color}" />`);
    } else {
      svgParts.push(`<circle cx="${x2.toFixed(1)}" cy="${iy}" r="4.5" fill="${iv.toClosed !== false ? color : "#FFFFFF"}" stroke="${color}" stroke-width="2" />`);
    }
  });

  for (const pt of spec.points ?? []) {
    const px = toX(Math.max(spec.min, Math.min(spec.max, pt.value)));
    svgParts.push(
      `<circle cx="${px.toFixed(1)}" cy="${axisY}" r="4.5" fill="${pt.style === "hollow" ? "#FFFFFF" : "#DC2626"}" stroke="#DC2626" stroke-width="2" />`
    );
    if (pt.label) {
      svgParts.push(
        `<text x="${px.toFixed(1)}" y="${axisY - 11}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#DC2626">${pt.label}</text>`
      );
    }
  }

  const encodedSpec = encodeURIComponent(JSON.stringify({ ...spec, template: "number_line" }));
  const rawSvgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" data-nl-spec="${encodedSpec}" class="w-full h-auto select-none" style="background:#ffffff">${svgParts.join("")}</svg>`;
  const dummyVertices: CanonicalVertexNode[] = [
    { id: `${figureId}_l`, label: String(spec.min), position: { x: spec.min, y: 0 } },
    { id: `${figureId}_r`, label: String(spec.max), position: { x: spec.max, y: 0 } },
  ];
  const dummySegments: CanonicalSegmentNode[] = [
    { id: `${figureId}_s`, fromVertexId: `${figureId}_l`, toVertexId: `${figureId}_r` },
  ];

  return {
    figureId,
    familyId: "analytic_coordinate_family",
    branchId: "triangle_base_general",
    titleArabic: spec.title || "خط الأعداد",
    notationLanguage,
    vertices: dummyVertices,
    segments: dummySegments,
    angles: [],
    rawSvgMarkup,
  };
}
