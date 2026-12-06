/**
 * @file geometry-figure-orientation-transformer.ts
 * @description محول اتجاه الأشكال الهندسية المتجهية (تدوير لا نهائي 90° يمين/يسار وعكس أفقي)
 * مع الحفاظ الكامل على الزوايا القائمة وأسهم التوازي وعلامات التساوي واستقامة الكتابة والقياسات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import type {
  CanonicalArcNode,
  CanonicalGeometryFigureIR,
  Point2DCoordinate,
} from "../ssot/geometry-archetype-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";

export const MODULE_ID_GEOMETRY_FIGURE_ORIENTATION_TRANSFORMER =
  "geometry_figure_orientation_transformer" as const;

export type GeometryFigureOrientationAction = "rotate_cw" | "rotate_ccw" | "flip_h";

const cleanCoord = (n: number): number => {
  const rounded = Math.round(n * 1000) / 1000;
  return rounded === 0 ? 0 : rounded;
};

const normDeg = (deg: number): number => ((Math.round(deg * 1000) / 1000) % 360 + 360) % 360;

export function canTransformGeometryFigureOrientation(
  figure?: CanonicalGeometryFigureIR
): boolean {
  return Boolean(
    figure &&
      !figure.coordinateGrid?.enabled &&
      !figure.rawSvgMarkup &&
      figure.vertices.length >= 2
  );
}

function transformPointAroundCenter(
  p: Point2DCoordinate,
  cx: number,
  cy: number,
  action: GeometryFigureOrientationAction
): Point2DCoordinate {
  const dx = p.x - cx;
  const dy = p.y - cy;
  if (action === "rotate_cw") {
    return { x: cleanCoord(cx + dy), y: cleanCoord(cy - dx) };
  }
  if (action === "rotate_ccw") {
    return { x: cleanCoord(cx - dy), y: cleanCoord(cy + dx) };
  }
  return { x: cleanCoord(cx - dx), y: cleanCoord(p.y) };
}

function transformArcOrientation(
  arc: CanonicalArcNode,
  action: GeometryFigureOrientationAction
): CanonicalArcNode {
  if (action === "rotate_cw") {
    return {
      ...arc,
      startAngleDeg: normDeg(arc.startAngleDeg - 90),
      endAngleDeg: normDeg(arc.endAngleDeg - 90),
    };
  }
  if (action === "rotate_ccw") {
    return {
      ...arc,
      startAngleDeg: normDeg(arc.startAngleDeg + 90),
      endAngleDeg: normDeg(arc.endAngleDeg + 90),
    };
  }
  return {
    ...arc,
    startAngleDeg: normDeg(180 - arc.endAngleDeg),
    endAngleDeg: normDeg(180 - arc.startAngleDeg),
  };
}

export function transformGeometryFigureOrientation(
  figure: CanonicalGeometryFigureIR,
  action: GeometryFigureOrientationAction
): CanonicalGeometryFigureIR {
  if (!canTransformGeometryFigureOrientation(figure)) return figure;

  const xs = figure.vertices.map((v) => v.position.x);
  const ys = figure.vertices.map((v) => v.position.y);
  const cx = cleanCoord((Math.min(...xs) + Math.max(...xs)) / 2);
  const cy = cleanCoord((Math.min(...ys) + Math.max(...ys)) / 2);

  return {
    ...figure,
    vertices: figure.vertices.map((v) => ({
      ...v,
      position: transformPointAroundCenter(v.position, cx, cy, action),
    })),
    interiorBadges: figure.interiorBadges?.map((b) => ({
      ...b,
      position: transformPointAroundCenter(b.position, cx, cy, action),
    })),
    arcs: figure.arcs?.map((arc) => transformArcOrientation(arc, action)),
  };
}

export function applyOrientationTransformToQuestions(
  questions: readonly PrintableMathQuestionItem[],
  figureId: string,
  action: GeometryFigureOrientationAction
): readonly PrintableMathQuestionItem[] {
  return questions.map((q) => {
    if (!q.geometryFigure || (q.id !== figureId && q.geometryFigure.figureId !== figureId)) {
      return q;
    }
    return {
      ...q,
      isFigureLocked: true,
      geometryFigure: transformGeometryFigureOrientation(q.geometryFigure, action),
    };
  });
}

export function applyOrientationTransformToForms(
  forms: readonly PrintableExamFormGroup[],
  figureId: string,
  action: GeometryFigureOrientationAction
): readonly PrintableExamFormGroup[] {
  return forms.map((f) => ({
    ...f,
    questions: applyOrientationTransformToQuestions(f.questions, figureId, action),
  }));
}
