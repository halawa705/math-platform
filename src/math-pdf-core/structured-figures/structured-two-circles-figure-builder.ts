/**
 * @file structured-two-circles-figure-builder.ts
 * @description الباني الحتمي الشامل لقالب الدائرتين (`two_circles`):
 * يطبق تحجيماً نسبياً موحّداً يحفظ النسبة الدقيقة بين `r1 : r2 : MN`، ويحسب تقاطع الدائرتين
 * عبر `@flatten-js/core` (`Circle.intersect`) مع تمييز المركزين وتظليل التقاطع والاتحاد والفرق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 255 سطراً).
 */

import { Circle, Point } from "@flatten-js/core";
import type {
  CanonicalAngleNode,
  CanonicalCircleNode,
  CanonicalGeometryFigureIR,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import type { TwoCirclesFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_TWO_CIRCLES_FIGURE_BUILDER =
  "structured_two_circles_figure_builder" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

function parsePureDist(raw: string | number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const s = toWesternNumeralsSSOT(String(raw)).replace(/(سم²|سم|م|مم|كم)/g, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : undefined;
}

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
  readonly numeralMode: NumeralDisplayMode;
  readonly centersDistanceLabel?: string | number;
  readonly radius1Label?: string | number;
  readonly radius2Label?: string | number;
  readonly commonChord?: readonly [{ x: number; y: number; lbl: string }, { x: number; y: number; lbl: string }];
}): string {
  const { figureId, cx1, cy, r1, cx2, r2, c1Lbl, c2Lbl, shade, numeralMode, centersDistanceLabel, radius1Label, radius2Label, commonChord } = params;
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
  const vbH = sy + maxR * scale + 30;
  const fillCol = "#BFDBFE";
  const fmt = (v: string | number) => formatNumeralsByModeSSOT(String(v).trim(), numeralMode);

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
    ? `<line x1="${sx1.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${sx2.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#475569" stroke-width="1.3" stroke-dasharray="4,3" />` +
      (centersDistanceLabel !== undefined
        ? `<rect x="${((sx1 + sx2) / 2 - 22).toFixed(1)}" y="${(sy + 5).toFixed(1)}" width="44" height="14" rx="3" fill="#FFFFFF" fill-opacity="0.9"/><text x="${((sx1 + sx2) / 2).toFixed(1)}" y="${(sy + 15).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0F172A">${fmt(centersDistanceLabel)}</text>`
        : "")
    : "";

  const radLabels =
    (radius1Label !== undefined ? `<text x="${(sx1 - sr1 * 0.52).toFixed(1)}" y="${(sy - sr1 * 0.55).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="800" fill="#0F172A">${fmt(radius1Label)}</text>` : "") +
    (radius2Label !== undefined && Math.abs(sx1 - sx2) > 4 ? `<text x="${(sx2 + sr2 * 0.52).toFixed(1)}" y="${(sy - sr2 * 0.55).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="800" fill="#1D4ED8">${fmt(radius2Label)}</text>` : "");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW.toFixed(0)} ${vbH.toFixed(0)}" class="w-full h-auto select-none" style="background:#ffffff"><defs>${defs}</defs>${shadeLayer}${centerLine}<circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr1.toFixed(1)}" fill="none" stroke="#0F172A" stroke-width="1.8" /><circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr2.toFixed(1)}" fill="none" stroke="#1D4ED8" stroke-width="1.8" />${chordSvg}${radLabels}<circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.8" fill="#0D9488" fill-opacity="0.2" stroke="#0D9488" stroke-width="1.2" /><circle cx="${sx1.toFixed(1)}" cy="${sy.toFixed(1)}" r="2" fill="#0F172A" /><text x="${(sx1 - 11).toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0F172A">${c1Lbl}</text>${Math.abs(sx1 - sx2) > 4 ? `<circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.8" fill="#1D4ED8" fill-opacity="0.18" stroke="#1D4ED8" stroke-width="1.2" /><circle cx="${sx2.toFixed(1)}" cy="${sy.toFixed(1)}" r="2" fill="#1D4ED8" /><text x="${(sx2 + 11).toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1D4ED8">${c2Lbl}</text>` : ""}</svg>`;
}

export function buildStructuredTwoCirclesIR(
  spec: TwoCirclesFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR {
  const c1 = (spec.center1 ?? "M").trim() || "M";
  const c2 = (spec.center2 ?? "N").trim() || "N";
  const rawR1 = spec.radius1 && spec.radius1 > 0 ? spec.radius1 : parsePureDist(spec.radius1Label) ?? 3.6;
  const rawR2 = spec.radius2 && spec.radius2 > 0 ? spec.radius2 : parsePureDist(spec.radius2Label) ?? 2.6;
  const rawD = parsePureDist(spec.centersDistanceLabel);

  // تحجيم نسبي موحّد يحفظ النسبة الدقيقة بين r1 : r2 : MN دون تشويه
  const uniScale = 3.8 / Math.max(rawR1, rawR2, 1);
  const r1 = r3(Math.max(1.2, rawR1 * uniScale));
  const r2 = r3(Math.max(0.95, rawR2 * uniScale));
  const scaledD = rawD !== undefined ? rawD * uniScale : undefined;

  let d: number;
  if (spec.relation === "disjoint_external") {
    d = scaledD !== undefined && scaledD > r1 + r2 + 0.15 ? scaledD : r1 + r2 + 1.8;
  } else if (spec.relation === "tangent_external") {
    d = r1 + r2;
  } else if (spec.relation === "tangent_internal") {
    d = Math.max(0.75, Math.abs(r1 - r2));
  } else if (spec.relation === "disjoint_internal") {
    d =
      scaledD !== undefined && scaledD > 0.25 && scaledD < Math.abs(r1 - r2) - 0.1
        ? scaledD
        : Math.max(0.55, Math.abs(r1 - r2) * 0.45);
  } else if (spec.relation === "concentric") {
    d = 0;
  } else {
    d =
      scaledD !== undefined && scaledD > Math.abs(r1 - r2) + 0.2 && scaledD < r1 + r2 - 0.2
        ? scaledD
        : Math.max(Math.abs(r1 - r2) + 0.7, Math.min(r1 + r2 - 0.55, (r1 + r2) * 0.72));
  }
  d = r3(d);

  const vertices: CanonicalVertexNode[] = [{ id: c1, label: c1, position: { x: 0, y: 0 }, isHighlightCenter: true }];
  if (d > 0.05) {
    vertices.push({ id: c2, label: c2, position: { x: d, y: 0 }, isHighlightCenter: true });
  }
  const segments: CanonicalSegmentNode[] = [];
  const angles: CanonicalAngleNode[] = [];
  const circles: CanonicalCircleNode[] = [
    { id: `${figureId}_c1`, centerVertexId: c1, radius: r1 },
    { id: `${figureId}_c2`, centerVertexId: d > 0.05 ? c2 : c1, radius: r2 },
  ];

  let commonChord: readonly [{ x: number; y: number; lbl: string }, { x: number; y: number; lbl: string }] | undefined;
  if (spec.relation === "intersecting" && d > Math.abs(r1 - r2) && d < r1 + r2) {
    const hits = new Circle(new Point(0, 0), r1).intersect(new Circle(new Point(d, 0), r2));
    if (hits.length >= 2) {
      const sorted = [...hits].sort((a, b) => b.y - a.y);
      const topPos = { x: r3(sorted[0].x), y: r3(sorted[0].y) };
      const botPos = { x: r3(sorted[1].x), y: r3(sorted[1].y) };
      const [pTop, pBot] = spec.intersectionPoints ?? ["A", "B"];
      commonChord = [{ ...topPos, lbl: pTop }, { ...botPos, lbl: pBot }];
      vertices.push({ id: pTop, label: pTop, position: topPos }, { id: pBot, label: pBot, position: botPos });
      if (spec.drawCommonChord !== false) {
        if (spec.chordMidpointLabel) {
          const midId = spec.chordMidpointLabel.trim();
          vertices.push({ id: midId, label: midId, position: { x: topPos.x, y: 0 } });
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
    }
  } else if ((spec.relation === "tangent_external" || spec.relation === "tangent_internal") && d > 0.05) {
    const tPt = (spec.tangencyPoint ?? "A").trim() || "A";
    const tx = spec.relation === "tangent_external" ? r1 : r1 >= r2 ? r1 : -r1;
    vertices.push({ id: tPt, label: tPt, position: { x: r3(tx), y: 0 } });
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
      { id: lA, label: lA, position: { x: r3(xA), y: r3(yA) } },
      { id: lB, label: lB, position: { x: r3(xB), y: r3(yB) } }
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
    vertices.push({ id: rPt, label: "", position: { x: r3(-r1 * 0.85), y: r3(r1 * 0.52) }, hideVertexDot: true });
    segments.push({ id: `${figureId}_r1_seg`, fromVertexId: c1, toVertexId: rPt, lengthLabel: parseEdgeLengthLabel(spec.radius1Label) });
  }
  if (spec.radius2Label !== undefined && d > 0.05) {
    const rPt2 = `${c2}_r`;
    vertices.push({ id: rPt2, label: "", position: { x: r3(d + r2 * 0.85), y: r3(r2 * 0.52) }, hideVertexDot: true });
    segments.push({ id: `${figureId}_r2_seg`, fromVertexId: c2, toVertexId: rPt2, lengthLabel: parseEdgeLengthLabel(spec.radius2Label) });
  }

  const rawSvgMarkup =
    spec.shade && spec.shade !== "none"
      ? buildShadedTwoCirclesSvg({
          figureId, cx1: 0, cy: 0, r1, cx2: d, r2, c1Lbl: c1, c2Lbl: c2,
          shade: spec.shade, numeralMode,
          centersDistanceLabel: spec.centersDistanceLabel,
          radius1Label: spec.radius1Label,
          radius2Label: spec.radius2Label,
          commonChord,
        })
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
