/**
 * @file geometry-ir-visual-construction-mutator.ts
 * @description محوّل بصري نقي لإجراء الإنشاءات الهندسية والتعديل التفاعلي على `CanonicalGeometryFigureIR`
 * (منتصف ضلع، إسقاط عمود 90°، امتداد شعاع، تقاطع مستقيمين، مماسان، مثلث متساوي الأضلاع، إضافة/حذف أضلاع وزوايا، تظليل، شبكة إحداثية).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";

export const MODULE_ID_GEOMETRY_IR_VISUAL_CONSTRUCTION_MUTATOR =
  "geometry_ir_visual_construction_mutator" as const;

export type VisualConstructionAction =
  | { readonly kind: "midpoint"; readonly fromId: string; readonly toId: string; readonly connectFromId?: string; readonly newId?: string }
  | { readonly kind: "foot_perpendicular"; readonly fromId: string; readonly lineAId: string; readonly lineBId: string; readonly newId?: string }
  | { readonly kind: "extend_ray"; readonly fromId: string; readonly throughId: string; readonly distance?: number; readonly newId?: string }
  | { readonly kind: "intersect_lines"; readonly a1Id: string; readonly a2Id: string; readonly b1Id: string; readonly b2Id: string; readonly newId?: string }
  | { readonly kind: "tangent_points"; readonly fromId: string; readonly centerId: string; readonly radius: number }
  | { readonly kind: "equilateral_apex"; readonly baseAId: string; readonly baseBId: string; readonly flip?: boolean; readonly newId?: string }
  | { readonly kind: "add_segment"; readonly fromId: string; readonly toId: string; readonly label?: string; readonly dashed?: boolean; readonly ray?: boolean; readonly ticks?: 1 | 2; readonly parallel?: 1 | 2 }
  | { readonly kind: "add_angle"; readonly vertexId: string; readonly arm1Id: string; readonly arm2Id: string; readonly label?: string; readonly isRight?: boolean }
  | { readonly kind: "toggle_shading"; readonly style?: "diagonal_hatch" | "solid_tint" }
  | { readonly kind: "toggle_grid" }
  | { readonly kind: "delete_segment"; readonly index: number }
  | { readonly kind: "delete_angle"; readonly index: number }
  | { readonly kind: "update_vertex"; readonly index: number; readonly label?: string; readonly x?: number; readonly y?: number }
  | { readonly kind: "update_segment"; readonly index: number; readonly labelValue?: string; readonly tickMarks?: 1 | 2 | 3; readonly parallelArrows?: 1 | 2; readonly hasTickPatch?: boolean; readonly hasParallelPatch?: boolean; readonly strokeStyle?: "solid" | "dashed" }
  | { readonly kind: "update_angle"; readonly index: number; readonly degreesLabel?: string; readonly isRightAngle?: boolean };

const EN_FREE_LABELS = ["D", "E", "F", "H", "K", "M", "N", "P", "Q", "R", "S", "T"] as const;
const AR_FREE_LABELS = ["د", "هـ", "و", "ن", "م", "ك", "ل", "س", "ص", "ع"] as const;

function pickFreeVertexId(figure: CanonicalGeometryFigureIR, requested?: string): string {
  const used = new Set(figure.vertices.map((v) => v.id));
  if (requested && requested.trim() && !used.has(requested.trim())) return requested.trim();
  const pool = figure.notationLanguage === "arabic" ? AR_FREE_LABELS : EN_FREE_LABELS;
  for (const cand of pool) if (!used.has(cand)) return cand;
  let n = figure.vertices.length + 1;
  while (used.has(`P${n}`)) n++;
  return `P${n}`;
}

function toBasePointsMap(figure: CanonicalGeometryFigureIR): Record<string, readonly [number, number]> {
  const rec: Record<string, readonly [number, number]> = {};
  for (const v of figure.vertices) rec[v.id] = [v.position.x, v.position.y];
  return rec;
}

function withFreshGeometry(figure: CanonicalGeometryFigureIR, patch: Partial<CanonicalGeometryFigureIR>): CanonicalGeometryFigureIR {
  return { ...figure, ...patch, rawSvgMarkup: undefined };
}

export function applyVisualConstructionToFigureIR(
  figure: CanonicalGeometryFigureIR,
  action: VisualConstructionAction
): { readonly figure?: CanonicalGeometryFigureIR; readonly errorAr?: string } {
  const stamp = figure.segments.length + figure.angles.length + figure.vertices.length + 1;

  if (action.kind === "delete_segment") {
    return {
      figure: withFreshGeometry(figure, {
        segments: figure.segments.filter((_, idx) => idx !== action.index),
      }),
    };
  }

  if (action.kind === "delete_angle") {
    return {
      figure: withFreshGeometry(figure, {
        angles: figure.angles.filter((_, idx) => idx !== action.index),
      }),
    };
  }

  if (action.kind === "update_vertex") {
    return {
      figure: withFreshGeometry(figure, {
        vertices: figure.vertices.map((v, i) =>
          i !== action.index
            ? v
            : {
                ...v,
                label: action.label ?? v.label,
                position: {
                  x: action.x !== undefined && Number.isFinite(action.x) ? action.x : v.position.x,
                  y: action.y !== undefined && Number.isFinite(action.y) ? action.y : v.position.y,
                },
              }
        ),
      }),
    };
  }

  if (action.kind === "update_segment") {
    return {
      figure: withFreshGeometry(figure, {
        segments: figure.segments.map((s, i) => {
          if (i !== action.index) return s;
          const trimmed = action.labelValue?.trim();
          const cleanRawVal = trimmed?.replace(/\s*(سم|م|مم|كم|وحدة|وحدات)\s*$/g, "").trim() ?? "";
          const detectedUnit = trimmed?.match(/\s*(سم|م|مم|كم|وحدة|وحدات)\s*$/)?.[1];
          const nextLabel =
            action.labelValue === undefined
              ? s.lengthLabel
              : cleanRawVal
                ? {
                    value: cleanRawVal,
                    unit: cleanRawVal === "؟" ? undefined : detectedUnit ?? s.lengthLabel?.unit ?? "سم",
                    labelKind: cleanRawVal === "؟" ? ("unknown" as const) : ("given" as const),
                  }
                : undefined;
          return {
            ...s,
            lengthLabel: nextLabel,
            tickMarks: action.hasTickPatch ? action.tickMarks : s.tickMarks,
            parallelArrows: action.hasParallelPatch ? action.parallelArrows : s.parallelArrows,
            strokeStyle: action.strokeStyle ?? s.strokeStyle,
          };
        }),
      }),
    };
  }

  if (action.kind === "update_angle") {
    return {
      figure: withFreshGeometry(figure, {
        angles: figure.angles.map((a, i) => {
          if (i !== action.index) return a;
          const cleanDeg = action.degreesLabel?.replace(/°/g, "").trim();
          const numericDeg = cleanDeg && /^\d+(?:\.\d+)?$/.test(cleanDeg) ? Number(cleanDeg) : a.degrees;
          return {
            ...a,
            isRightAngle: action.isRightAngle ?? a.isRightAngle,
            degrees: action.isRightAngle ? 90 : numericDeg,
            degreesLabel: action.degreesLabel !== undefined ? action.degreesLabel : action.isRightAngle ? undefined : a.degreesLabel,
            labelKind: action.degreesLabel === "؟" ? "unknown" : "given",
          };
        }),
      }),
    };
  }

  if (action.kind === "toggle_shading") {
    const hasShading = Boolean(figure.shadedRegions && figure.shadedRegions.length > 0);
    if (hasShading) {
      return { figure: withFreshGeometry(figure, { shadedRegions: undefined }) };
    }
    const targetVerts = figure.polygons?.[0] ?? figure.vertices.filter((v) => !v.hideVertexDot).map((v) => v.id);
    if (targetVerts.length < 3) {
      return { errorAr: "يلزم 3 رؤوس على الأقل لتظليل مساحة الشكل." };
    }
    return {
      figure: withFreshGeometry(figure, {
        shadedRegions: [{ id: `${figure.figureId}_sh_${stamp}`, vertexIds: targetVerts, patternStyle: action.style ?? "diagonal_hatch" }],
      }),
    };
  }

  if (action.kind === "toggle_grid") {
    if (figure.coordinateGrid?.enabled) {
      return { figure: withFreshGeometry(figure, { coordinateGrid: undefined }) };
    }
    const xs = figure.vertices.map((v) => v.position.x);
    const ys = figure.vertices.map((v) => v.position.y);
    return {
      figure: withFreshGeometry(figure, {
        coordinateGrid: {
          enabled: true,
          quadrantMode: "four_quadrant",
          xRange: [Math.min(-1, Math.floor(Math.min(...xs)) - 1), Math.max(1, Math.ceil(Math.max(...xs)) + 1)],
          yRange: [Math.min(-1, Math.floor(Math.min(...ys)) - 1), Math.max(1, Math.ceil(Math.max(...ys)) + 1)],
          step: 1,
          showGridLines: true,
          showAxesArrows: true,
          showTickNumbers: true,
        },
      }),
    };
  }

  if (action.kind === "add_segment") {
    if (action.fromId === action.toId) return { errorAr: "اختر نقطتين مختلفتين لرسم القطعة." };
    const cleanLbl = action.label?.trim();
    const cleanVal = cleanLbl?.replace(/\s*(سم|م|مم|كم|وحدة|وحدات)\s*$/g, "").trim() ?? "";
    const detectedUnit = cleanLbl?.match(/\s*(سم|م|مم|كم|وحدة|وحدات)\s*$/)?.[1];
    const seg: CanonicalSegmentNode = {
      id: `${figure.figureId}_vs_${stamp}`,
      fromVertexId: action.fromId,
      toVertexId: action.toId,
      strokeStyle: action.dashed ? "dashed" : "solid",
      isRay: action.ray,
      arrowAtEnd: action.ray,
      tickMarks: action.ticks,
      parallelArrows: action.parallel,
      lengthLabel: cleanVal ? { value: cleanVal, unit: cleanVal === "؟" ? undefined : detectedUnit ?? "سم", labelKind: cleanVal === "؟" ? "unknown" : "given" } : undefined,
    };
    return { figure: withFreshGeometry(figure, { segments: [...figure.segments, seg] }) };
  }

  if (action.kind === "add_angle") {
    if (new Set([action.vertexId, action.arm1Id, action.arm2Id]).size < 3) {
      return { errorAr: "رأس الزاوية وضلعاها يجب أن يكونوا 3 نقاط مختلفة." };
    }
    const cleanLbl = action.label?.trim();
    const numeric = cleanLbl && /^\d+(?:\.\d+)?$/.test(cleanLbl.replace(/°/g, "")) ? Number(cleanLbl.replace(/°/g, "")) : undefined;
    const ang: CanonicalAngleNode = {
      id: `${figure.figureId}_va_${stamp}`,
      vertexId: action.vertexId,
      arm1VertexId: action.arm1Id,
      arm2VertexId: action.arm2Id,
      isRightAngle: action.isRight,
      degrees: action.isRight ? 90 : numeric,
      degreesLabel: action.isRight ? undefined : cleanLbl,
      labelKind: cleanLbl === "؟" ? "unknown" : "given",
    };
    return { figure: withFreshGeometry(figure, { angles: [...figure.angles, ang] }) };
  }

  const base = toBasePointsMap(figure);
  const newVertices: CanonicalVertexNode[] = [...figure.vertices];
  const newSegments: CanonicalSegmentNode[] = [...figure.segments];
  const newAngles: CanonicalAngleNode[] = [...figure.angles];
  let newPolygons = figure.polygons ? [...figure.polygons] : undefined;

  if (action.kind === "tangent_points") {
    const t1 = pickFreeVertexId(figure);
    const t2 = pickFreeVertexId({ ...figure, vertices: [...newVertices, { id: t1, label: t1, position: { x: 0, y: 0 } }] });
    const solved = solveGeometryConstructions(base, [{ op: "tangent_points", ids: [t1, t2], from: action.fromId, center: action.centerId, radius: action.radius }]);
    if (solved.errorsAr.length > 0) return { errorAr: solved.errorsAr[0] };
    for (const id of [t1, t2]) {
      const pos = solved.pointsMap.get(id)!;
      newVertices.push({ id, label: id, position: pos });
      newSegments.push({ id: `${figure.figureId}_tan_${id}`, fromVertexId: action.fromId, toVertexId: id });
    }
    newAngles.push({ id: `${figure.figureId}_tan_rt`, vertexId: t1, arm1VertexId: action.centerId, arm2VertexId: action.fromId, isRightAngle: true, degrees: 90 });
    return { figure: withFreshGeometry(figure, { vertices: newVertices, segments: newSegments, angles: newAngles }) };
  }

  const newId = pickFreeVertexId(figure, action.newId);
  const construction =
    action.kind === "midpoint"
      ? ({ op: "midpoint", id: newId, from: action.fromId, to: action.toId } as const)
      : action.kind === "foot_perpendicular"
        ? ({ op: "foot_perpendicular", id: newId, from: action.fromId, lineA: action.lineAId, lineB: action.lineBId } as const)
        : action.kind === "extend_ray"
          ? ({ op: "extend_ray", id: newId, from: action.fromId, through: action.throughId, distance: action.distance ?? 3 } as const)
          : action.kind === "intersect_lines"
            ? ({ op: "intersect_lines", id: newId, a1: action.a1Id, a2: action.a2Id, b1: action.b1Id, b2: action.b2Id } as const)
            : ({ op: "equilateral_apex", id: newId, baseA: action.baseAId, baseB: action.baseBId, flip: action.flip } as const);

  const solved = solveGeometryConstructions(base, [construction]);
  if (solved.errorsAr.length > 0) return { errorAr: solved.errorsAr[0] };
  const pos = solved.pointsMap.get(newId);
  if (!pos) return { errorAr: "تعذر حساب إحداثيات النقطة الجديدة." };

  newVertices.push({ id: newId, label: newId, position: pos });

  if (action.kind === "midpoint" && action.connectFromId && action.connectFromId !== newId) {
    newSegments.push({ id: `${figure.figureId}_med_${newId}`, fromVertexId: action.connectFromId, toVertexId: newId, strokeStyle: "dashed" });
  } else if (action.kind === "foot_perpendicular") {
    newSegments.push({ id: `${figure.figureId}_alt_${newId}`, fromVertexId: action.fromId, toVertexId: newId, strokeStyle: "dashed" });
    newAngles.push({ id: `${figure.figureId}_rt_${newId}`, vertexId: newId, arm1VertexId: action.lineBId, arm2VertexId: action.fromId, isRightAngle: true, degrees: 90 });
  } else if (action.kind === "extend_ray") {
    newSegments.push({ id: `${figure.figureId}_ray_${newId}`, fromVertexId: action.throughId, toVertexId: newId, isRay: true, arrowAtEnd: true });
  } else if (action.kind === "equilateral_apex") {
    newSegments.push(
      { id: `${figure.figureId}_eq1_${newId}`, fromVertexId: action.baseAId, toVertexId: newId, tickMarks: 1 },
      { id: `${figure.figureId}_eq2_${newId}`, fromVertexId: action.baseBId, toVertexId: newId, tickMarks: 1 }
    );
    newPolygons = [...(newPolygons ?? []), [action.baseAId, action.baseBId, newId]];
  }

  return { figure: withFreshGeometry(figure, { vertices: newVertices, segments: newSegments, angles: newAngles, polygons: newPolygons }) };
}
