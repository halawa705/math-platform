/**
 * @file structured-two-circles-figure-builder.ts
 * @description الباني الحتمي الشامل لقالب الدائرتين (`two_circles`): يغطي الحالات الـ 6 الكلاسيكية
 * (متباعدتان، متماستان من الخارج، متقاطعتان مع الوتر المشترك وخط المركزين، متماستان من الداخل،
 * متداخلتان، متحدتا المركز) + المماسات المشتركة + تظليل التقاطع والاتحاد والفرق بالرموز الإنجليزية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 265 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalCircleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { TwoCirclesFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_TWO_CIRCLES_FIGURE_BUILDER =
  "structured_two_circles_figure_builder" as const;

function buildShadedTwoCirclesSvg(params: {
  readonly figureId: string;
  readonly cx1: number;
  readonly cy: number;
  readonly r1: number;
  readonly cx2: number;
  readonly r2: number;
  readonly c1Lbl: string;
  readonly c2Lbl: string;
  readonly shade: NonNullable<TwoCirclesFigureSpec["shade"]>;
  readonly commonChord?: readonly [{ x: number; y: number; lbl: string }, { x: number; y: number; lbl: string }];
}): string {
  const { figureId, cx1, cy, r1, cx2, r2, c1Lbl, c2Lbl, shade, commonChord } = params;
  const maxR = Math.max(r1, r2);
  const scale = 22;
  const x1 = 150 + cx1 * scale;
  const x2 = 150 + cx2 * scale;
  const yc = 105 - cy * scale;
  const sr1 = r1 * scale;
  const sr2 = r2 * scale;
  const minX = Math.min(x1 - sr1, x2 - sr2) - 24;
  const maxX = Math.max(x1 + sr1, x2 + sr2) + 24;
  const vbW = Math.max(300, maxX - minX);
  const shiftX = -minX + (vbW - (maxX - minX)) / 2;
  const sx1 = x1 + shiftX;
  const sx2 = x2 + shiftX;
  const sy = Math.max(maxR * scale + 26, yc);
  const vbH = sy + maxR * scale + 28;
  const fillCol = "#BFDBFE";

  let defs = `<clipPath id="${figureId}_c1"><circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr1.toFixed(1)}" /></clipPath>`;
  let shadeLayer = "";
  if (shade === "intersection") {
    shadeLayer = `<circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr2.toFixed(1)}" fill="${fillCol}" fill-opacity="0.72" clip-path="url(#${figureId}_c1)" />`;
  } else if (shade === "union") {
    shadeLayer = `<circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr1.toFixed(1)}" fill="${fillCol}" fill-opacity="0.65" /><circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr2.toFixed(1)}" fill="${fillCol}" fill-opacity="0.65" />`;
  } else if (shade === "circle1_only") {
    defs += `<mask id="${figureId}_m1"><rect x="0" y="0" width="${vbW}" height="${vbH}" fill="white" /><circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr2.toFixed(1)}" fill="black" /></mask>`;
    shadeLayer = `<circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr1.toFixed(1)}" fill="${fillCol}" fill-opacity="0.72" mask="url(#${figureId}_m1)" />`;
  } else if (shade === "circle2_only") {
    defs += `<mask id="${figureId}_m2"><rect x="0" y="0" width="${vbW}" height="${vbH}" fill="white" /><circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr1.toFixed(1)}" fill="black" /></mask>`;
    shadeLayer = `<circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr2.toFixed(1)}" fill="${fillCol}" fill-opacity="0.72" mask="url(#${figureId}_m2)" />`;
  }

  const chordSvg = commonChord
    ? `<line x1="${(150 + commonChord[0].x * scale + shiftX).toFixed(1)}" y1="${(sy - commonChord[0].y * scale).toFixed(1)}" x2="${(150 + commonChord[1].x * scale + shiftX).toFixed(1)}" y2="${(sy - commonChord[1].y * scale).toFixed(1)}" stroke="#0F172A" stroke-width="1.6" />` +
      `<text x="${(150 + commonChord[0].x * scale + shiftX).toFixed(1)}" y="${(sy - commonChord[0].y * scale - 7).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#0F172A">${commonChord[0].lbl}</text>` +
      `<text x="${(150 + commonChord[1].x * scale + shiftX).toFixed(1)}" y="${(sy - commonChord[1].y * scale + 15).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#0F172A">${commonChord[1].lbl}</text>`
    : "";

  const centerLine = Math.abs(sx1 - sx2) > 2
    ? `<line x1="${sx1.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${sx2.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#475569" stroke-width="1.3" stroke-dasharray="4,3" />`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW.toFixed(0)} ${vbH.toFixed(0)}" class="w-full h-auto select-none" style="background:#ffffff"><defs>${defs}</defs>${shadeLayer}${centerLine}<circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr1.toFixed(1)}" fill="none" stroke="#0F172A" stroke-width="1.8" /><circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr2.toFixed(1)}" fill="none" stroke="#1D4ED8" stroke-width="1.8" />${chordSvg}<circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.6" fill="#0F172A" /><text x="${(sx1 - 10).toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0F172A">${c1Lbl}</text>${Math.abs(sx1 - sx2) > 4 ? `<circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.6" fill="#1D4ED8" /><text x="${(sx2 + 10).toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1D4ED8">${c2Lbl}</text>` : ""}</svg>`;
}

export function buildStructuredTwoCirclesIR(
  spec: TwoCirclesFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  const c1 = (spec.center1 ?? "M").trim() || "M";
  const c2 = (spec.center2 ?? "N").trim() || "N";
  const r1 = spec.radius1 && spec.radius1 > 0 ? Math.max(2.2, Math.min(5, spec.radius1)) : 3.6;
  const r2 = spec.radius2 && spec.radius2 > 0 ? Math.max(1.6, Math.min(4.6, spec.radius2)) : 2.6;

  let d = r1 + r2 - 1.6;
  if (spec.relation === "disjoint_external") d = r1 + r2 + 2.0;
  else if (spec.relation === "tangent_external") d = r1 + r2;
  else if (spec.relation === "tangent_internal") d = Math.max(0.85, Math.abs(r1 - r2));
  else if (spec.relation === "disjoint_internal") d = Math.max(0.6, Math.abs(r1 - r2) * 0.45);
  else if (spec.relation === "concentric") d = 0;
  else d = Math.max(Math.abs(r1 - r2) + 0.85, Math.min(r1 + r2 - 0.7, r1 + r2 - 1.6));

  const vertices: CanonicalVertexNode[] = [{ id: c1, label: c1, position: { x: 0, y: 0 } }];
  if (d > 0.05) {
    vertices.push({ id: c2, label: c2, position: { x: Number(d.toFixed(3)), y: 0 } });
  }
  const segments: CanonicalSegmentNode[] = [];
  const angles: CanonicalAngleNode[] = [];
  const circles: CanonicalCircleNode[] = [
    { id: `${figureId}_c1`, centerVertexId: c1, radius: r1 },
    { id: `${figureId}_c2`, centerVertexId: d > 0.05 ? c2 : c1, radius: r2 },
  ];

  let commonChord: readonly [{ x: number; y: number; lbl: string }, { x: number; y: number; lbl: string }] | undefined;
  if (spec.relation === "intersecting" && d > Math.abs(r1 - r2) && d < r1 + r2) {
    const ix = (d * d + r1 * r1 - r2 * r2) / (2 * d);
    const iy = Math.sqrt(Math.max(0.25, r1 * r1 - ix * ix));
    const [pTop, pBot] = spec.intersectionPoints ?? ["A", "B"];
    const topPos = { x: Number(ix.toFixed(3)), y: Number(iy.toFixed(3)) };
    const botPos = { x: Number(ix.toFixed(3)), y: Number((-iy).toFixed(3)) };
    commonChord = [{ ...topPos, lbl: pTop }, { ...botPos, lbl: pBot }];
    vertices.push({ id: pTop, label: pTop, position: topPos }, { id: pBot, label: pBot, position: botPos });
    if (spec.drawCommonChord !== false) {
      if (spec.chordMidpointLabel) {
        const midId = spec.chordMidpointLabel.trim();
        vertices.push({ id: midId, label: midId, position: { x: Number(ix.toFixed(3)), y: 0 } });
        segments.push(
          { id: `${figureId}_cc1`, fromVertexId: pTop, toVertexId: midId, tickMarks: 1 },
          { id: `${figureId}_cc2`, fromVertexId: midId, toVertexId: pBot, tickMarks: 1 }
        );
        angles.push({ id: `${figureId}_cc_rt`, vertexId: midId, arm1VertexId: pTop, arm2VertexId: c2, degrees: 90, isRightAngle: true });
      } else {
        segments.push({
          id: `${figureId}_cc`,
          fromVertexId: pTop,
          toVertexId: pBot,
          lengthLabel: spec.commonChordLabel !== undefined ? parseEdgeLengthLabel(spec.commonChordLabel) : undefined,
        });
      }
    }
  } else if ((spec.relation === "tangent_external" || spec.relation === "tangent_internal") && d > 0.05) {
    const tPt = (spec.tangencyPoint ?? "A").trim() || "A";
    const tx = spec.relation === "tangent_external" ? r1 : r1 >= r2 ? r1 : -r1;
    vertices.push({ id: tPt, label: tPt, position: { x: Number(tx.toFixed(3)), y: 0 } });
    if (spec.commonTangents?.some((t) => t.kind === "at_tangency")) {
      const topY = Math.max(r1, r2) * 1.1;
      vertices.push(
        { id: "T1", label: "", position: { x: tx, y: topY }, hideVertexDot: true },
        { id: "T2", label: "", position: { x: tx, y: -topY }, hideVertexDot: true }
      );
      segments.push({ id: `${figureId}_tan_v`, fromVertexId: "T1", toVertexId: "T2", isLine: true, arrowAtStart: true, arrowAtEnd: true });
      angles.push({ id: `${figureId}_tan_rt`, vertexId: tPt, arm1VertexId: c1, arm2VertexId: "T1", degrees: 90, isRightAngle: true });
    }
  }

  if (spec.drawLineOfCenters !== false && d > 0.05) {
    segments.push({
      id: `${figureId}_centers`,
      fromVertexId: c1,
      toVertexId: c2,
      strokeStyle: spec.relation === "intersecting" ? "dashed" : "solid",
      lengthLabel: spec.centersDistanceLabel !== undefined ? parseEdgeLengthLabel(spec.centersDistanceLabel) : undefined,
    });
  }

  for (const [idx, tan] of (spec.commonTangents ?? []).entries()) {
    if (tan.kind === "at_tangency" || d <= Math.abs(r1 - r2) + 0.05) continue;
    const isExt = tan.kind === "external_top" || tan.kind === "external_bottom";
    const sign = tan.kind === "external_bottom" || tan.kind === "internal_2" ? -1 : 1;
    const ratio = isExt ? (r1 - r2) / d : (r1 + r2) / d;
    if (Math.abs(ratio) >= 0.99) continue;
    const phi = Math.acos(ratio) * sign;
    const xA = r1 * Math.cos(phi);
    const yA = r1 * Math.sin(phi);
    const xB = isExt ? d + r2 * Math.cos(phi) : d - r2 * Math.cos(phi);
    const yB = isExt ? r2 * Math.sin(phi) : -r2 * Math.sin(phi);
    const [lA, lB] = tan.points ?? [`T${idx * 2 + 1}`, `T${idx * 2 + 2}`];
    vertices.push(
      { id: lA, label: lA, position: { x: Number(xA.toFixed(3)), y: Number(yA.toFixed(3)) } },
      { id: lB, label: lB, position: { x: Number(xB.toFixed(3)), y: Number(yB.toFixed(3)) } }
    );
    segments.push({
      id: `${figureId}_ctan_${idx}`,
      fromVertexId: lA,
      toVertexId: lB,
      lengthLabel: tan.label !== undefined ? parseEdgeLengthLabel(tan.label) : undefined,
    });
  }

  if (spec.radius1Label !== undefined) {
    const rPt = `${c1}_r`;
    vertices.push({ id: rPt, label: "", position: { x: Number((-r1 * 0.85).toFixed(3)), y: Number((r1 * 0.52).toFixed(3)) }, hideVertexDot: true });
    segments.push({ id: `${figureId}_r1_seg`, fromVertexId: c1, toVertexId: rPt, lengthLabel: parseEdgeLengthLabel(spec.radius1Label) });
  }
  if (spec.radius2Label !== undefined && d > 0.05) {
    const rPt2 = `${c2}_r`;
    vertices.push({ id: rPt2, label: "", position: { x: Number((d + r2 * 0.85).toFixed(3)), y: Number((r2 * 0.52).toFixed(3)) }, hideVertexDot: true });
    segments.push({ id: `${figureId}_r2_seg`, fromVertexId: c2, toVertexId: rPt2, lengthLabel: parseEdgeLengthLabel(spec.radius2Label) });
  }

  const rawSvgMarkup =
    spec.shade && spec.shade !== "none"
      ? buildShadedTwoCirclesSvg({ figureId, cx1: 0, cy: 0, r1, cx2: d, r2, c1Lbl: c1, c2Lbl: c2, shade: spec.shade, commonChord })
      : undefined;

  return {
    figureId,
    familyId: "circle_family",
    branchId: "circle_two_intersecting_or_touching",
    titleArabic: spec.title || `الدائرتان ${c1} ، ${c2}`,
    notationLanguage,
    vertices,
    segments,
    angles,
    circles,
    ...(rawSvgMarkup ? { rawSvgMarkup } : {}),
  };
}
