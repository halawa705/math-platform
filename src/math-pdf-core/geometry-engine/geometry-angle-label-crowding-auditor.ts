/**
 * @file geometry-angle-label-crowding-auditor.ts
 * @description مدقق ذري مستقل لاكتشاف تلامس أو تداخل تسميات الزوايا داخل الرسوم الهندسية المزدحمة
 * قبل التصدير والطباعة، مع اقتراح تكبير الشكل (+15%) لضمان وضوح الطباعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import { projectGeometryAnglesSVGMarkup } from "./vector-svg-angle-projector";
import {
  boxOverlapArea,
  type ScreenBox,
  type ScreenSegmentObstacle,
} from "./svg-label-collision-layout-solver";

export const MODULE_ID_GEOMETRY_ANGLE_LABEL_CROWDING_AUDITOR =
  "geometry_angle_label_crowding_auditor" as const;

export interface AngleLabelCrowdingAuditResult {
  readonly hasOverlap: boolean;
  readonly overlappingPairsCount: number;
  readonly messageAr?: string;
}

export function detectCrowdedAngleLabelsInFigure(
  figure: CanonicalGeometryFigureIR | undefined,
  figureScaleOverride?: number
): AngleLabelCrowdingAuditResult {
  if (!figure || figure.angles.length < 2 || figure.vertices.length < 3) {
    return { hasOverlap: false, overlappingPairsCount: 0 };
  }

  const scaleFactor = Math.max(1, figureScaleOverride ?? 1);
  const width = Math.round(240 * scaleFactor);
  const height = Math.round(180 * scaleFactor);
  const padding = 22;

  const xs = figure.vertices.map((v) => v.position.x);
  const ys = figure.vertices.map((v) => v.position.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  const vertexMap = new Map(
    figure.vertices.map((v) => [
      v.id,
      {
        screen: {
          sx: Number((offsetX + (v.position.x - minX) * scale).toFixed(1)),
          sy: Number((height - offsetY - (v.position.y - minY) * scale).toFixed(1)),
        },
      },
    ])
  );

  const obstacleSegments: ScreenSegmentObstacle[] = [];
  for (const seg of figure.segments) {
    const f = vertexMap.get(seg.fromVertexId);
    const t = vertexMap.get(seg.toVertexId);
    if (!f || !t) continue;
    obstacleSegments.push({
      fromId: seg.fromVertexId,
      toId: seg.toVertexId,
      x1: f.screen.sx,
      y1: f.screen.sy,
      x2: t.screen.sx,
      y2: t.screen.sy,
    });
  }

  const occupiedBoxes: ScreenBox[] = [];
  projectGeometryAnglesSVGMarkup({
    angles: figure.angles,
    vertexMap,
    strokeColor: "#0F172A",
    accentColor: "#B45309",
    numeralMode: "western",
    notation: figure.notationLanguage ?? "english",
    occupiedBoxes,
    obstacleSegments,
    editorialTextbookStyle: true,
  });

  let overlappingPairsCount = 0;
  for (let i = 0; i < occupiedBoxes.length; i++) {
    for (let j = i + 1; j < occupiedBoxes.length; j++) {
      if (boxOverlapArea(occupiedBoxes[i], occupiedBoxes[j], 0) > 4) {
        overlappingPairsCount += 1;
      }
    }
  }

  if (overlappingPairsCount > 0) {
    return {
      hasOverlap: true,
      overlappingPairsCount,
      messageAr: "تسميتا زاويتين متلامستان داخل الرسم — يُنصح بتكبير الشكل +15% لوضوح الطباعة.",
    };
  }

  return { hasOverlap: false, overlappingPairsCount: 0 };
}
