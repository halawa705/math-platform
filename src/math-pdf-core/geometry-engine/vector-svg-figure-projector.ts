/**
 * @file vector-svg-figure-projector.ts
 * @description المصير المتجهي النقي (Pure Vector SVG Projector) الذي يحول CanonicalGeometryFigureIR
 * إلى رسم SVG متجهي فائق الدقة للشاشة والطباعة مع منع التداخل ثنائي الأبعاد وتوسيع viewBox تلقائياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 270 سطراً).
 */

import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import {
  localizeGeometricVertexLabelSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import { projectGeometryAnglesSVGMarkup } from "./vector-svg-angle-projector";
import { formatSvgMathExponentsMarkup, localizeFigureLabelText } from "./figure-label-symbol-localizer";
import { projectGeometrySurfaceShadingSVGMarkup } from "./vector-svg-surface-shading-projector";
import { projectCirclesArcsAndRegionsSVGMarkup } from "./vector-svg-circles-and-arcs-projector";
import { projectExplicitConstraintsOverlaySVGMarkup } from "./vector-svg-explicit-constraints-overlay";
import {
  computeCoordinateGridOccupiedBoxes,
  projectCoordinateGridAndCurvesSVGMarkup,
  resolveCoordinateGridBounds,
} from "./vector-svg-coordinate-grid-projector";
import { buildRoundedLabelPillSvg } from "./analytic-function-family/coordinate-grid-shared-renderer";
import {
  GIVEN_LABEL_BACKGROUND_FILL,
  GIVEN_LABEL_HALO_STROKE,
  GIVEN_LABEL_HALO_WIDTH,
  UNKNOWN_LABEL_BORDER,
  UNKNOWN_LABEL_DASHARRAY,
} from "./svg-given-label-style-constants";
import {
  computeExpandedSvgViewBox,
  createCenteredBox,
  isCompositeCollinearSpan,
  solveInteriorBadgePlacement,
  solveSegmentPillOrBracketPlacement,
  solveVertexLabelPlacement,
  type PlacedPointLike,
  type ScreenBox,
  type ScreenSegmentObstacle,
} from "./svg-label-collision-layout-solver";
import {
  buildCleanDimensionBracketSvg,
  isSegmentOnPolygonOuterBoundary,
  resolveBestInteriorBadgePoint,
} from "./svg-topology-boundary-and-polylabel-helper";

export const MODULE_ID_VECTOR_SVG_FIGURE_PROJECTOR =
  "vector_svg_figure_projector" as const;

export interface SVGProjectorOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly strokeColorHex?: string;
  readonly accentColorHex?: string;
  readonly backgroundColorHex?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly editorialTextbookStyle?: boolean;
}

export function projectGeometryFigureToSVGMarkup(
  figure: CanonicalGeometryFigureIR,
  options: SVGProjectorOptions = {}
): string {
  const width = options.widthPx ?? 230;
  const height = options.heightPx ?? 165;
  const isEd = Boolean(options.editorialTextbookStyle);
  const strokeColor = isEd ? "#0F172A" : (options.strokeColorHex ?? "#1E293B");
  const accentColor = options.accentColorHex ?? "#0D9488";
  const lineDecorColor = accentColor;
  const backgroundColor = options.backgroundColorHex ?? (isEd ? "transparent" : "#FFFFFF");
  const numeralMode = options.numeralMode ?? "western";
  const notation = options.notationLanguage || "english";
  const padding = Math.max(16, Math.min(22, Math.round(Math.min(width, height) * 0.14)));

  if (figure.rawSvgMarkup) return figure.rawSvgMarkup;
  if (figure.vertices.length === 0) return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%"></svg>`;

  const xs = figure.vertices.map((v) => v.position.x);
  const ys = figure.vertices.map((v) => v.position.y);
  for (const c of figure.circles ?? []) {
    const cv = figure.vertices.find((v) => v.id === c.centerVertexId);
    if (cv && c.radius > 0) xs.push(cv.position.x - c.radius, cv.position.x + c.radius), ys.push(cv.position.y - c.radius, cv.position.y + c.radius);
  }
  if (figure.coordinateGrid?.enabled) {
    const bounds = resolveCoordinateGridBounds(figure);
    xs.push(bounds.xMin, bounds.xMax);
    ys.push(bounds.yMin, bounds.yMax);
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  const toScreen = (x: number, y: number) => ({
    sx: Number((offsetX + (x - minX) * scale).toFixed(1)),
    sy: Number((height - offsetY - (y - minY) * scale).toFixed(1)),
  });

  const vertexMap = new Map(figure.vertices.map((v) => [v.id, { ...v, screen: toScreen(v.position.x, v.position.y) }]));
  const centerSx = Array.from(vertexMap.values()).reduce((a, v) => a + v.screen.sx, 0) / figure.vertices.length;
  const centerSy = Array.from(vertexMap.values()).reduce((a, v) => a + v.screen.sy, 0) / figure.vertices.length;
  const polyCenters = (figure.polygons ?? []).map((poly) => {
    const pts = poly.map((id) => vertexMap.get(id)?.screen).filter((s): s is { sx: number; sy: number } => Boolean(s));
    return pts.length > 0
      ? { poly, cx: pts.reduce((a, p) => a + p.sx, 0) / pts.length, cy: pts.reduce((a, p) => a + p.sy, 0) / pts.length }
      : null;
  }).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const localCenterFor = (ids: readonly string[]) => {
    if (polyCenters.length < 2) return { cx: centerSx, cy: centerSy };
    const hit = polyCenters.find((pc) => ids.every((id) => pc.poly.includes(id)));
    return hit ? { cx: hit.cx, cy: hit.cy } : { cx: centerSx, cy: centerSy };
  };
  const geomXs = Array.from(vertexMap.values()).map((v) => v.screen.sx);
  const geomYs = Array.from(vertexMap.values()).map((v) => v.screen.sy);
  const geomBounds: ScreenBox = { minX: Math.min(...geomXs), minY: Math.min(...geomYs), maxX: Math.max(...geomXs), maxY: Math.max(...geomYs) };

  const circleRimSvg = projectCirclesArcsAndRegionsSVGMarkup({ figure, vertexMap, toScreen, scale, width, height, padding, strokeColor, accentColor, numeralMode, notation });

  const arrowTipVertexIds = new Set<string>();
  const outgoingCount = new Map<string, number>();
  for (const seg of figure.segments) {
    outgoingCount.set(seg.fromVertexId, (outgoingCount.get(seg.fromVertexId) ?? 0) + 1);
    if (seg.arrowAtEnd || seg.isRay) arrowTipVertexIds.add(seg.toVertexId);
    if (seg.arrowAtStart || seg.isLine) arrowTipVertexIds.add(seg.fromVertexId);
  }

  const isPolygonBoundaryEdge = (aId: string, bId: string): boolean =>
    isSegmentOnPolygonOuterBoundary(aId, bId, figure.polygons, vertexMap);

  const isCoordGrid = Boolean(figure.coordinateGrid?.enabled);
  const occupiedBoxes: ScreenBox[] = [];
  if (isCoordGrid) {
    occupiedBoxes.push(...computeCoordinateGridOccupiedBoxes(figure, toScreen));
  }
  const obstacleSegments: ScreenSegmentObstacle[] = [];
  const segmentMeta = figure.segments.map((seg) => {
    const fromV = vertexMap.get(seg.fromVertexId);
    const toV = vertexMap.get(seg.toVertexId);
    if (!fromV || !toV) return null;
    const isCompositeSpan = Boolean(seg.lengthLabel) && isCompositeCollinearSpan(seg.fromVertexId, seg.toVertexId, fromV.screen, toV.screen, vertexMap.values());
    const isInteriorSpan = !isPolygonBoundaryEdge(seg.fromVertexId, seg.toVertexId);
    const obs: ScreenSegmentObstacle = {
      fromId: seg.fromVertexId, toId: seg.toVertexId,
      x1: fromV.screen.sx, y1: fromV.screen.sy, x2: toV.screen.sx, y2: toV.screen.sy,
      hasMidDecor: Boolean(seg.tickMarks || seg.parallelArrows),
      isCompositeSpan,
      isInteriorSpan,
    };
    obstacleSegments.push(obs);
    if (!isCompositeSpan && (seg.tickMarks || seg.parallelArrows)) {
      occupiedBoxes.push(createCenteredBox((obs.x1 + obs.x2) / 2, (obs.y1 + obs.y2) / 2, 12, 10));
    }
    return { seg, obs };
  }).filter((m): m is NonNullable<typeof m> => Boolean(m));

  for (const v of vertexMap.values()) {
    const isRayTip = v.hideVertexDot || (arrowTipVertexIds.has(v.id) && (outgoingCount.get(v.id) ?? 0) <= 0);
    if (!isRayTip) occupiedBoxes.push(createCenteredBox(v.screen.sx, v.screen.sy, 8, 8));
  }

  const segmentLinesSvg = segmentMeta.map(({ seg, obs }) => {
    if (obs.isCompositeSpan) {
      const obsLen = Math.hypot(obs.x2 - obs.x1, obs.y2 - obs.y1) || 1;
      const obsLenSq = obsLen * obsLen;
      const intervals: Array<[number, number]> = [];
      for (const other of segmentMeta) {
        if (other.obs === obs || other.obs.isCompositeSpan) continue;
        const odx = other.obs.x2 - other.obs.x1;
        const ody = other.obs.y2 - other.obs.y1;
        const oLen = Math.hypot(odx, ody);
        if (oLen < 1e-3) continue;
        const sinCross = Math.abs((obs.x2 - obs.x1) * ody - (obs.y2 - obs.y1) * odx) / (obsLen * oLen);
        if (sinCross >= 0.03) continue;
        const distFromLine = Math.abs((other.obs.x1 - obs.x1) * (obs.y2 - obs.y1) - (other.obs.y1 - obs.y1) * (obs.x2 - obs.x1)) / obsLen;
        if (distFromLine > 2.5) continue;
        const t1 = ((other.obs.x1 - obs.x1) * (obs.x2 - obs.x1) + (other.obs.y1 - obs.y1) * (obs.y2 - obs.y1)) / obsLenSq;
        const t2 = ((other.obs.x2 - obs.x1) * (obs.x2 - obs.x1) + (other.obs.y2 - obs.y1) * (obs.y2 - obs.y1)) / obsLenSq;
        const a = Math.max(0, Math.min(t1, t2));
        const b = Math.min(1, Math.max(t1, t2));
        if (b > a + 0.01) intervals.push([a, b]);
      }
      if (intervals.length > 0) {
        intervals.sort((p, q) => p[0] - q[0]);
        const merged: Array<[number, number]> = [intervals[0]];
        for (let i = 1; i < intervals.length; i++) {
          const last = merged[merged.length - 1];
          if (intervals[i][0] <= last[1] + 0.04) {
            last[1] = Math.max(last[1], intervals[i][1]);
          } else {
            merged.push(intervals[i]);
          }
        }
        const coveredStart = merged[0][0];
        const coveredEnd = merged[merged.length - 1][1];
        const totalCovered = merged.reduce((sum, [a, b]) => sum + (b - a), 0);
        if (merged.length === 1 && coveredStart <= 0.02 && coveredEnd >= 0.98 && totalCovered >= 0.96) {
          return "";
        }
      }
    }
    const { x1, y1, x2, y2 } = obs;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const ux = dx / len;
    const uy = dy / len;
    const dashAttr = seg.strokeStyle === "dashed" ? `stroke-dasharray="4,3"` : seg.strokeStyle === "dotted" ? `stroke-dasharray="2,2"` : "";
    let decorations = "";
    const bothMarks = Boolean(seg.tickMarks && seg.parallelArrows);
    if (seg.tickMarks) {
      const baseOff = bothMarks ? -6.5 : 0;
      for (let i = 0; i < seg.tickMarks; i++) {
        const off = baseOff + (i - (seg.tickMarks - 1) / 2) * 4;
        const tx = mx + ux * off;
        const ty = my + uy * off;
        decorations += `<line x1="${(tx - nx * 4).toFixed(1)}" y1="${(ty - ny * 4).toFixed(1)}" x2="${(tx + nx * 4).toFixed(1)}" y2="${(ty + ny * 4).toFixed(1)}" stroke="${lineDecorColor}" stroke-width="${isEd ? "1.65" : "1.5"}" />`;
      }
    }
    if (seg.parallelArrows) {
      const ax = mx + ux * (bothMarks ? 6.5 : -3);
      const ay = my + uy * (bothMarks ? 6.5 : -3);
      decorations += `<path d="M ${(ax - ux * 4 + nx * 3).toFixed(1)} ${(ay - uy * 4 + ny * 3).toFixed(1)} L ${(ax + ux * 2.5).toFixed(1)} ${(ay + uy * 2.5).toFixed(1)} L ${(ax - ux * 4 - nx * 3).toFixed(1)} ${(ay - uy * 4 - ny * 3).toFixed(1)}" fill="none" stroke="${lineDecorColor}" stroke-width="${isEd ? "1.65" : "1.5"}" stroke-linecap="round"/>`;
    }
    const aLen = 7.5;
    const aW = 3.2;
    if (seg.arrowAtEnd || seg.isRay) {
      decorations += `<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${(x2 - ux * aLen + nx * aW).toFixed(1)},${(y2 - uy * aLen + ny * aW).toFixed(1)} ${(x2 - ux * aLen - nx * aW).toFixed(1)},${(y2 - uy * aLen - ny * aW).toFixed(1)}" fill="${strokeColor}" />`;
    }
    if (seg.arrowAtStart || seg.isLine) {
      decorations += `<polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${(x1 + ux * aLen + nx * aW).toFixed(1)},${(y1 + uy * aLen + ny * aW).toFixed(1)} ${(x1 + ux * aLen - nx * aW).toFixed(1)},${(y1 + uy * aLen - ny * aW).toFixed(1)}" fill="${strokeColor}" />`;
    }
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${strokeColor}" stroke-width="${isEd ? "1.95" : "1.8"}" stroke-linecap="round" ${dashAttr} />${decorations}`;
  }).join("");

  const surfaceTintsSvg = projectGeometrySurfaceShadingSVGMarkup({ figure, vertexMap });
  const explicitOverlaySvg = projectExplicitConstraintsOverlaySVGMarkup({ figure, vertexMap, strokeColor, accentColor });
  const anglesSvg = projectGeometryAnglesSVGMarkup({
    angles: figure.angles, vertexMap, strokeColor, accentColor, numeralMode, notation, occupiedBoxes, obstacleSegments, editorialTextbookStyle: isEd,
  });

  const verticesSvg = Array.from(vertexMap.values()).map((v) => {
    const cleanLabel = (v.label || "").trim();
    const isRayTip = v.hideVertexDot || (arrowTipVertexIds.has(v.id) && (outgoingCount.get(v.id) ?? 0) <= 0);
    if (v.hideVertexDot && !cleanLabel) return "";
    const dotsSvg = isRayTip
      ? ""
      : v.isHighlightCenter
        ? `<circle cx="${v.screen.sx}" cy="${v.screen.sy}" r="4.6" fill="${accentColor}" fill-opacity="0.22" stroke="${accentColor}" stroke-width="1.35" /><circle cx="${v.screen.sx}" cy="${v.screen.sy}" r="2.2" fill="#0F172A" />`
        : isCoordGrid
          ? `<circle cx="${v.screen.sx}" cy="${v.screen.sy}" r="2.7" fill="${v.labelKind === "unknown" ? "#FFFFFF" : accentColor}" stroke="${v.labelKind === "unknown" ? "#D97706" : "#FFFFFF"}" stroke-width="${v.labelKind === "unknown" ? "1.35" : "1.0"}" />`
          : isEd
            ? `<circle cx="${v.screen.sx}" cy="${v.screen.sy}" r="1.8" fill="#0F172A" />`
            : `<circle cx="${v.screen.sx}" cy="${v.screen.sy}" r="4" fill="#6366F1" fill-opacity="0.16" /><circle cx="${v.screen.sx}" cy="${v.screen.sy}" r="2" fill="${strokeColor}" />`;
    if (!cleanLabel) return dotsSvg;
    const localized = localizeGeometricVertexLabelSSOT(cleanLabel, notation);
    const coordFontSz = localized.includes("(") ? 8.2 : 9.4;
    const lc = localCenterFor([v.id]);
    const placed = solveVertexLabelPlacement({
      sx: v.screen.sx, sy: v.screen.sy, label: localized, centerSx: lc.cx, centerSy: lc.cy, isRayTip, occupiedBoxes, segments: obstacleSegments, bounds: { width, height },
      fontSize: isCoordGrid ? coordFontSz : undefined, isCoordinatePlane: isCoordGrid,
    });
    if (isCoordGrid) {
      const isUnknownPt = v.labelKind === "unknown" || localized.includes("؟") || localized.includes("?");
      return `${dotsSvg}${buildRoundedLabelPillSvg({
        x: placed.lx, y: placed.ly, text: localized, fontSize: coordFontSz,
        fill: isUnknownPt ? "#B45309" : isEd ? accentColor : strokeColor, fontWeight: 800, bgOpacity: 0.92,
        strokeColor: isUnknownPt ? "#D97706" : undefined, strokeDasharray: isUnknownPt ? "2.5,1.5" : undefined, isLtr: true,
      })}`;
    }
    return `${dotsSvg}<text x="${placed.lx.toFixed(1)}" y="${placed.ly.toFixed(1)}" text-anchor="middle" font-size="${isEd ? "11.2" : "9.5"}" font-weight="900" font-family="system-ui, sans-serif" fill="${isEd ? accentColor : strokeColor}" paint-order="stroke" stroke="#ffffff" stroke-width="${isEd ? "2.6" : "2.4"}" stroke-linejoin="round">${localized}</text>`;
  }).join("");

  const wrapLtrMath = (expr: string): string => {
    const rich = formatSvgMathExponentsMarkup(expr);
    return /[()√A-Za-z+\-−×÷/^]/.test(expr)
      ? `<tspan direction="ltr" unicode-bidi="isolate" style="direction:ltr;unicode-bidi:bidi-override">\u2066${rich}\u2069</tspan>`
      : rich;
  };

  const extraPointsForBounds: PlacedPointLike[] = Array.from(vertexMap.values()).map((v) => v.screen);
  const lengthLabelsSvg = segmentMeta.map(({ seg, obs }) => {
    if (!seg.lengthLabel) return "";
    const rawVal = seg.lengthLabel.value;
    const isUnknown = seg.lengthLabel.labelKind === "unknown" || String(rawVal).trim() === "؟" || String(rawVal).trim() === "?";
    const formattedVal = localizeFigureLabelText(String(rawVal), notation, numeralMode);
    const segUnit = seg.lengthLabel.unit;
    const alreadyHasUnit = segUnit
      ? formattedVal.includes(segUnit) || /(?:سم|مم|كم|وحدة|وحدات|قدماً?)\s*$/.test(formattedVal)
      : false;
    const unitText = !isUnknown && segUnit && !alreadyHasUnit ? ` ${segUnit}` : "";
    const textStr = `${formattedVal}${unitText}`;
    const displayInnerSvg = `${wrapLtrMath(formattedVal)}${unitText}`;
    const slc = localCenterFor([seg.fromVertexId, seg.toVertexId]);
    const placement = solveSegmentPillOrBracketPlacement({
      seg: obs, textStr, centerSx: slc.cx, centerSy: slc.cy, occupiedBoxes, allSegments: obstacleSegments, bounds: { width, height },
    });
    const pillTextCol = isEd ? accentColor : isUnknown ? "#D97706" : accentColor;
    let bracketSvg = "";
    if (placement.mode === "bracket" && placement.bracket) {
      const built = buildCleanDimensionBracketSvg({ ...placement.bracket, strokeColor: lineDecorColor });
      extraPointsForBounds.push(...built.extraPoints);
      bracketSvg = built.svgMarkup;
    }
    const labelBoxSvg =
      !isEd && isUnknown
        ? `<rect x="${(placement.lx - placement.pillW / 2).toFixed(1)}" y="${(placement.ly - 8).toFixed(1)}" width="${placement.pillW.toFixed(1)}" height="11" rx="3" fill="${GIVEN_LABEL_BACKGROUND_FILL}" stroke="${UNKNOWN_LABEL_BORDER}" stroke-width="0.8" stroke-dasharray="${UNKNOWN_LABEL_DASHARRAY}" />`
        : "";
    const haloStrokeW = placement.mode === "bracket" ? "4.6" : obs.isInteriorSpan && !isUnknown ? "5.2" : isEd ? "2.6" : GIVEN_LABEL_HALO_WIDTH;
    if (isCoordGrid) {
      return `${bracketSvg}${buildRoundedLabelPillSvg({
        x: placement.lx, y: placement.ly, text: textStr, fontSize: 7.8, fill: pillTextCol, fontWeight: 800, bgOpacity: 0.92,
        strokeColor: isUnknown ? UNKNOWN_LABEL_BORDER : undefined, strokeDasharray: isUnknown ? UNKNOWN_LABEL_DASHARRAY : undefined,
        isLtr: /[()√A-Za-z+\-−×÷/^]/.test(formattedVal),
      })}`;
    }
    return `${bracketSvg}${labelBoxSvg}<text x="${placement.lx.toFixed(1)}" y="${placement.ly.toFixed(1)}" text-anchor="middle" font-size="${isEd ? "10.0" : "8.0"}" font-weight="${isEd ? "900" : "800"}" font-family="system-ui, sans-serif" fill="${pillTextCol}" stroke="${GIVEN_LABEL_HALO_STROKE}" stroke-width="${haloStrokeW}" paint-order="stroke" stroke-linejoin="round">${displayInnerSvg}</text>`;
  }).join("");

  const interiorBadgesSvg = (figure.interiorBadges ?? []).map((b) => {
    const rawSc = toScreen(b.position.x, b.position.y);
    const { sx, sy } = b.badgeType === "perimeter" || b.badgeType === "area"
      ? resolveBestInteriorBadgePoint(figure.polygons, vertexMap, rawSc, toScreen)
      : rawSc;
    const localizedText = localizeFigureLabelText(b.text, notation, numeralMode);
    const badgeW = Math.max(localizedText.length * 6.0 + 14, 48);
    const badgeH = 16.5;
    const fontSz = b.fontSize ?? 8.2;
    const placed = solveInteriorBadgePlacement({ targetCx: sx, targetCy: sy, badgeW, badgeH, geomBounds, occupiedBoxes, allSegments: obstacleSegments });
    const strokeTint = b.badgeType === "area" ? "#0D9488" : b.badgeType === "perimeter" ? "#4F46E5" : "#475569";
    if (isCoordGrid) {
      return buildRoundedLabelPillSvg({ x: placed.cx, y: placed.cy + 3, text: localizedText, fontSize: fontSz, fill: strokeTint, fontWeight: 700, bgOpacity: 0.92, strokeColor: strokeTint, strokeDasharray: "2.5,1.5" });
    }
    return `<rect x="${(placed.cx - badgeW / 2).toFixed(1)}" y="${(placed.cy - badgeH / 2).toFixed(1)}" width="${badgeW.toFixed(1)}" height="${badgeH}" rx="4" fill="${GIVEN_LABEL_BACKGROUND_FILL}" stroke="${strokeTint}" stroke-width="0.8" stroke-dasharray="2.5,1.5" /><text x="${placed.cx.toFixed(1)}" y="${(placed.cy + 3).toFixed(1)}" text-anchor="middle" font-size="${fontSz}" font-weight="700" font-family="system-ui, sans-serif" fill="${strokeTint}" stroke="${GIVEN_LABEL_HALO_STROKE}" stroke-width="${GIVEN_LABEL_HALO_WIDTH}" paint-order="stroke" stroke-linejoin="round">${localizedText}</text>`;
  }).join("");

  const vb = computeExpandedSvgViewBox({ baseWidth: width, baseHeight: height, points: extraPointsForBounds, boxes: occupiedBoxes });
  const bgRectSvg = backgroundColor && backgroundColor !== "transparent"
    ? `<rect x="${vb.minX}" y="${vb.minY}" width="${vb.width}" height="${vb.height}" rx="8" fill="${backgroundColor}" />`
    : "";
  const coordGridSvg = projectCoordinateGridAndCurvesSVGMarkup({ figure, toScreen, strokeColor, accentColor, numeralMode, notation });

  return `<svg xmlns="http://www.w3.org/2000/svg" dir="ltr" viewBox="${vb.minX} ${vb.minY} ${vb.width} ${vb.height}" preserveAspectRatio="xMidYMid meet" style="max-height:100%;direction:ltr" class="w-full h-auto select-none">${bgRectSvg}${coordGridSvg}${circleRimSvg}${surfaceTintsSvg}${explicitOverlaySvg}${segmentLinesSvg}${anglesSvg}${verticesSvg}${lengthLabelsSvg}${interiorBadgesSvg}</svg>`;
}
