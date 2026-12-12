/**
 * @file vector-svg-angle-projector.ts
 * @description مصير الزوايا المتجهي (Vector SVG Angle Projector):
 * - يرسم علامة الزاوية القائمة (مربع زاوية قائمة دقيق).
 * - يرسم أقواس الزوايا مع قياساتها بالدرجات (مثل 60°، 120°، 45°، 150°، أو مجاهيل مثل x°).
 * - يرسم علامات تطابق الزوايا (نقطة • أو علامة ×) المتطابقة مع الكتب المدرسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 160 سطراً).
 */

import type { CanonicalAngleNode } from "../ssot/geometry-archetype-ssot";
import { formatNumeralsByModeSSOT, type MathNotationLanguage, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { localizeFigureLabelText } from "./figure-label-symbol-localizer";
import {
  boxOverlapArea,
  createCenteredBox,
  segmentIntersectsBox,
  type ScreenBox,
  type ScreenSegmentObstacle,
} from "./svg-label-collision-layout-solver";

export const MODULE_ID_VECTOR_SVG_ANGLE_PROJECTOR =
  "vector_svg_angle_projector" as const;

export interface AngleProjectorScreenVertex {
  readonly sx: number;
  readonly sy: number;
}

export interface AngleProjectorOptions {
  readonly angles: readonly CanonicalAngleNode[];
  readonly vertexMap: Map<string, { readonly screen: AngleProjectorScreenVertex }>;
  readonly strokeColor: string;
  readonly accentColor: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly notation?: MathNotationLanguage;
  readonly occupiedBoxes?: ScreenBox[];
  readonly obstacleSegments?: readonly ScreenSegmentObstacle[];
  readonly editorialTextbookStyle?: boolean;
}

function rayCrossesSegment(
  vx: number,
  vy: number,
  cx: number,
  cy: number,
  s: ScreenSegmentObstacle,
  vertexId: string
): boolean {
  if (s.isCompositeSpan || s.fromId === vertexId || s.toId === vertexId) return false;
  const dx1 = cx - vx, dy1 = cy - vy;
  const dx2 = s.x2 - s.x1, dy2 = s.y2 - s.y1;
  const det = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(det) < 1e-4) return false;
  const t = ((s.x1 - vx) * dy2 - (s.y1 - vy) * dx2) / det;
  const u = ((s.x1 - vx) * dy1 - (s.y1 - vy) * dx1) / det;
  return t > 0.02 && t < 1.04 && u > 0.02 && u < 0.98;
}

export function projectGeometryAnglesSVGMarkup(
  opts: AngleProjectorOptions
): string {
  if (!opts.angles || opts.angles.length === 0) return "";

  const elements: string[] = [];

  for (const ang of opts.angles) {
    const vNode = opts.vertexMap.get(ang.vertexId);
    const a1Node = opts.vertexMap.get(ang.arm1VertexId);
    const a2Node = opts.vertexMap.get(ang.arm2VertexId);

    if (!vNode || !a1Node || !a2Node) continue;

    const vx = vNode.screen.sx;
    const vy = vNode.screen.sy;

    const dx1 = a1Node.screen.sx - vx;
    const dy1 = a1Node.screen.sy - vy;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const u1x = dx1 / len1;
    const u1y = dy1 / len1;

    const dx2 = a2Node.screen.sx - vx;
    const dy2 = a2Node.screen.sy - vy;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const u2x = dx2 / len2;
    const u2y = dy2 / len2;

    // 1. زاوية قائمة (Right Angle Box مع تظليل ناعم)
    if (ang.isRightAngle) {
      const boxSize = 8.5;
      const p1x = vx + u1x * boxSize;
      const p1y = vy + u1y * boxSize;
      const cornerX = vx + (u1x + u2x) * boxSize;
      const cornerY = vy + (u1y + u2y) * boxSize;
      const p2x = vx + u2x * boxSize;
      const p2y = vy + u2y * boxSize;

      const isEd = Boolean(opts.editorialTextbookStyle);
      elements.push(
        isEd
          ? `<path d="M ${vx.toFixed(1)} ${vy.toFixed(1)} L ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${cornerX.toFixed(1)} ${cornerY.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} Z" fill="none" stroke="#0F172A" stroke-width="1.45" />`
          : `<path d="M ${vx.toFixed(1)} ${vy.toFixed(1)} L ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${cornerX.toFixed(1)} ${cornerY.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} Z" fill="${opts.accentColor}" fill-opacity="0.15" stroke="${opts.strokeColor}" stroke-width="1.3" />`
      );
      if (opts.occupiedBoxes) {
        const minRx = Math.min(vx, p1x, cornerX, p2x);
        const maxRx = Math.max(vx, p1x, cornerX, p2x);
        const minRy = Math.min(vy, p1y, cornerY, p2y);
        const maxRy = Math.max(vy, p1y, cornerY, p2y);
        opts.occupiedBoxes.push({ minX: minRx, minY: minRy, maxX: maxRx, maxY: maxRy });
      }
      continue;
    }

    // 2. حساب زوايا الأذرع بالراديان للقوس (مع دعم الزوايا المنعكسة > 180°)
    let ang1 = Math.atan2(dy1, dx1);
    let ang2 = Math.atan2(dy2, dx2);

    let diff = ang2 - ang1;
    while (diff <= -Math.PI) diff += 2 * Math.PI;
    while (diff > Math.PI) diff -= 2 * Math.PI;

    const isReflexAngle = Boolean(ang.isReflex) || (typeof ang.degrees === "number" && ang.degrees > 180);
    if (isReflexAngle) {
      diff = diff > 0 ? diff - 2 * Math.PI : diff + 2 * Math.PI;
    }

    const startAng = ang1;
    const endAng = ang1 + diff;
    const largeArcFlag = Math.abs(diff) > Math.PI ? 1 : 0;
    const sweepFlag = diff > 0 ? 1 : 0;
    const isUnknownAngle =
      ang.labelKind === "unknown" ||
      Boolean(ang.degreesLabel && (ang.degreesLabel.includes("؟") || ang.degreesLabel.includes("?")));
    const sameVertexTotal = opts.angles.filter((o) => o.vertexId === ang.vertexId).length;
    const sameVertexPriorCount = opts.angles.slice(0, opts.angles.indexOf(ang)).filter((o) => o.vertexId === ang.vertexId).length;
    const sharesVertexWithOther = isUnknownAngle && sameVertexTotal > 1;
    const isPureArcMark = ang.markSymbol === "arc" && !ang.degreesLabel && ang.degrees === undefined;
    const openDegPre = (Math.abs(diff) * 180) / Math.PI;
    const minArmPx = Math.min(len1, len2);
    const baseRArc = sharesVertexWithOther
      ? (sameVertexPriorCount > 0 || openDegPre > 95 ? 25 : 15)
      : sameVertexTotal >= 3
        ? 16 + (sameVertexPriorCount % 2) * 3
        : isPureArcMark ? 17 : 15;
    const rArc = minArmPx < 65 ? Math.min(baseRArc, Math.max(8.5, Number((minArmPx * 0.2).toFixed(1)))) : baseRArc;
    const isEd = Boolean(opts.editorialTextbookStyle);
    const arcStrokeColor = isPureArcMark ? opts.accentColor : isEd ? "#0F172A" : isUnknownAngle ? "#D97706" : opts.accentColor;
    const arcFillColor = isUnknownAngle ? "#F59E0B" : opts.accentColor;
    const arcDashAttr = !isEd && isUnknownAngle ? ` stroke-dasharray="3,2"` : "";

    const sx = vx + Math.cos(startAng) * rArc;
    const sy = vy + Math.sin(startAng) * rArc;
    const ex = vx + Math.cos(endAng) * rArc;
    const ey = vy + Math.sin(endAng) * rArc;

    // قطاع زاوي ممتلئ في القوالب الملونة، وقوس كتاب مدرسي أسود حاد بدون تعبئة في القالب المدرسي الحديث
    if (!isEd || isPureArcMark) {
      elements.push(
        `<path d="M ${vx.toFixed(1)} ${vy.toFixed(1)} L ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rArc} ${rArc} 0 ${largeArcFlag} ${sweepFlag} ${ex.toFixed(1)} ${ey.toFixed(1)} Z" fill="${arcFillColor}" fill-opacity="${isPureArcMark ? "0.18" : isUnknownAngle ? "0.11" : "0.14"}" stroke="none" />`
      );
    }
    elements.push(
      `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rArc} ${rArc} 0 ${largeArcFlag} ${sweepFlag} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${arcStrokeColor}" stroke-width="${isPureArcMark ? "1.75" : isEd ? "1.45" : "1.4"}"${arcDashAttr} />`
    );

    // 3. كتابة قياس الزاوية (نص أو درجات) - لا يُكتب أي قياس رقمي إذا وُجدت علامة تطابق أو تنصيف رمزية (نقطة أو علامة x)
    const isCongruenceMark = ang.markSymbol === "dot" || ang.markSymbol === "cross";
    const labelText = !isCongruenceMark
      ? (ang.degreesLabel
          ? localizeFigureLabelText(ang.degreesLabel, opts.notation ?? "arabic", opts.numeralMode)
          : ang.degrees !== undefined
            ? `${formatNumeralsByModeSSOT(ang.degrees, opts.numeralMode)}°`
            : undefined)
      : undefined;

    // المنصف الزاوي لوضع النص أو العلامة (مع إزاحة تكيّفية وتقدير دقيق لعرض النص العريض لمنع التداخل مع الأقواس والأضلاع)
    const midAng = ang1 + diff / 2;
    const openDeg = (Math.abs(diff) * 180) / Math.PI;
    const isLongLabel = Boolean(labelText && labelText.length >= 6);
    const rawFontSize = labelText
      ? isEd
        ? labelText.length >= 8
          ? 8.6
          : labelText.length >= 6
            ? 9.4
            : 10.2
        : labelText.length >= 8
          ? 6.6
          : labelText.length >= 6
            ? 7.2
            : 8
      : 8;
    const fontSizeNum = minArmPx < 58 ? Math.min(rawFontSize, isEd ? 8.6 : 7.2) : rawFontSize;
    const charW = isEd ? fontSizeNum * 0.64 : fontSizeNum * 0.58;
    const estW = labelText ? Math.max(15, labelText.length * charW + (isEd ? 6 : 4)) : 14;
    const estH = isEd ? 13.5 : 10.5;
    const minSafeArcDist = rArc + estH * 0.42 + 1.5;
    const rawLabelDist =
      Math.max(minSafeArcDist, rArc + 9) +
      (isLongLabel ? 7 : 0) +
      (openDeg < 42 ? 6 : 0);
    const labelDist =
      minArmPx < 62 && openDeg < 38
        ? Math.min(rawLabelDist, Math.max(rArc + 5, minArmPx * 0.42))
        : rawLabelDist;
    let lx = vx + Math.cos(midAng) * labelDist;
    let ly = vy + Math.sin(midAng) * labelDist + 2.6;

    if (labelText) {
      if (opts.occupiedBoxes || opts.obstacleSegments) {
        let bestCost = Infinity;
        let bestBox = createCenteredBox(lx, ly - 2.6, estW, estH);
        const innerDist = Math.max(rArc + 3, minSafeArcDist - 3);
        const maxSafeD = Math.max(minSafeArcDist, minArmPx * 0.62);
        const distChoices = isLongLabel
          ? [innerDist, labelDist, labelDist + 5, labelDist + 11, labelDist + 18, labelDist + 26, labelDist + 34]
          : [innerDist, labelDist, labelDist + 5, labelDist + 11, labelDist + 18, labelDist + 26];
        const maxAngDelta = Math.min(0.32, Math.abs(diff) * 0.3);
        const angChoices = maxAngDelta >= 0.08 ? [0, maxAngDelta * 0.55, -maxAngDelta * 0.55, maxAngDelta, -maxAngDelta] : [0];
        for (const d of distChoices) {
          for (const da of angChoices) {
            const cx = vx + Math.cos(midAng + da) * d;
            const cy = vy + Math.sin(midAng + da) * d;
            const box = createCenteredBox(cx, cy, estW, estH);
            let cost = Math.abs(d - labelDist) * 2 + Math.abs(da) * 20;
            if (d < minSafeArcDist) {
              cost += (minSafeArcDist - d) * 85;
            }
            if (d > maxSafeD) {
              cost += 900 + (d - maxSafeD) * 45;
            }
            for (const ob of opts.occupiedBoxes ?? []) {
              const area = boxOverlapArea(box, ob, 1);
              if (area > 0) cost += 600 + area * 10;
            }
            for (const s of opts.obstacleSegments ?? []) {
              if (rayCrossesSegment(vx, vy, cx, cy, s, ang.vertexId)) cost += 5000;
              if (segmentIntersectsBox(s, box, 1.5)) cost += 300;
            }
            if (cost < bestCost) {
              bestCost = cost;
              lx = cx;
              ly = cy + 2.6;
              bestBox = box;
            }
          }
        }
        opts.occupiedBoxes?.push(bestBox);
      }
      const isUnknown =
        ang.labelKind === "unknown" ||
        labelText.includes("؟") ||
        labelText.includes("?");
      const angTextColor = isEd ? opts.accentColor : isUnknown ? "#D97706" : opts.accentColor;
      const fontSize = String(fontSizeNum);
      elements.push(
        `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="${isEd ? "900" : "bold"}" fill="${angTextColor}" paint-order="stroke" stroke="#ffffff" stroke-width="${isEd ? "2.6" : "2.2"}" stroke-linejoin="round">${labelText}</text>`
      );
    }

    // 4. علامات التطابق الرمزية (نقطة • أو علامة ×)
    const markColor = opts.accentColor;
    if (ang.markSymbol === "dot") {
      const mx = vx + Math.cos(midAng) * (rArc - 4);
      const my = vy + Math.sin(midAng) * (rArc - 4);
      elements.push(
        `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${isEd ? "2.1" : "1.9"}" fill="${markColor}" />`
      );
    } else if (ang.markSymbol === "cross") {
      const mx = vx + Math.cos(midAng) * (rArc - 4);
      const my = vy + Math.sin(midAng) * (rArc - 4);
      const s = 2.2;
      elements.push(
        `<path d="M ${(mx - s).toFixed(1)} ${(my - s).toFixed(1)} L ${(mx + s).toFixed(1)} ${(my + s).toFixed(1)} M ${(mx - s).toFixed(1)} ${(my + s).toFixed(1)} L ${(mx + s).toFixed(1)} ${(my - s).toFixed(1)}" stroke="${markColor}" stroke-width="${isEd ? "1.65" : "1.35"}" />`
      );
    }
  }

  return `<g class="geometry-figure-angles">${elements.join("")}</g>`;
}

