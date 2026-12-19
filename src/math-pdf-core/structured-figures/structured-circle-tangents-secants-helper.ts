/**
 * @file structured-circle-tangents-secants-helper.ts
 * @description مساعد ذري متطور لبناء المماسين من نقطة خارجية، القاطعين المتشعبين من نفس النقطة،
 * المماس المفرد المتعامد مع نصف القطر (`90.0°` بدقة `@flatten-js/core`)، والدوائر متحدة المركز.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 185 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalCircleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { CircleFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";
import {
  computeCircleTangentsFromExternalPointFlatten,
  intersectLineWithCircleFlatten,
} from "../geometry-engine/euclidean-flatten-primitives-kernel";
import { parsePureCircleNum } from "./structured-circle-inscribed-and-chords-helper";

export const MODULE_ID_STRUCTURED_CIRCLE_TANGENTS_SECANTS_HELPER =
  "structured_circle_tangents_secants_helper" as const;

const r3 = (n: number): number => Number(n.toFixed(3));

export function applyCircleTangentsAndSecants(params: {
  readonly spec: CircleFigureSpec;
  readonly figureId: string;
  readonly centerId: string;
  readonly r: number;
  readonly vertices: CanonicalVertexNode[];
  readonly segments: CanonicalSegmentNode[];
  readonly angles: CanonicalAngleNode[];
  readonly circles: CanonicalCircleNode[];
  readonly posMap: Map<string, { x: number; y: number }>;
  readonly addRimPoint: (label: string, angleDeg: number) => { x: number; y: number };
}): void {
  const { spec, figureId, centerId, r, vertices, segments, angles, circles, posMap, addRimPoint } = params;
  const centerPos = { x: 0, y: 0 };

  if (spec.externalTangents) {
    const extSpec = spec.externalTangents;
    const extId = extSpec.point.trim() || "P";
    const [t1Id, t2Id] = extSpec.touchPoints ?? ["A", "B"];
    const apexDeg = parsePureCircleNum(extSpec.apexAngleLabel);
    const rNum = parsePureCircleNum(spec.radius);
    const tanNum = parsePureCircleNum(extSpec.tangentLengthLabel);

    let dFactor = extSpec.distanceFactor ?? 2.0;
    if (apexDeg !== undefined && apexDeg >= 18 && apexDeg <= 136) {
      dFactor = 1 / Math.sin((apexDeg * Math.PI) / 360);
    } else if (rNum && tanNum && rNum > 0 && tanNum > 0) {
      dFactor = Math.hypot(rNum, tanNum) / rNum;
    }
    dFactor = Math.max(1.32, Math.min(3.2, dFactor));

    const dist = r * dFactor;
    const extPos = posMap.get(extId) ?? { x: r3(dist), y: 0 };
    if (!posMap.has(extId)) {
      vertices.push({ id: extId, label: extId, position: extPos });
      posMap.set(extId, extPos);
    }

    const touchHits = computeCircleTangentsFromExternalPointFlatten(extPos, centerPos, r);
    const fallbackAlpha = (Math.acos(r / Math.hypot(extPos.x, extPos.y)) * 180) / Math.PI;
    if (touchHits) {
      if (!posMap.has(t1Id)) {
        vertices.push({ id: t1Id, label: t1Id, position: touchHits[0] });
        posMap.set(t1Id, touchHits[0]);
      }
      if (!posMap.has(t2Id)) {
        vertices.push({ id: t2Id, label: t2Id, position: touchHits[1] });
        posMap.set(t2Id, touchHits[1]);
      }
    } else {
      addRimPoint(t1Id, fallbackAlpha);
      addRimPoint(t2Id, -fallbackAlpha);
    }

    const tanLen = extSpec.tangentLengthLabel !== undefined ? parseEdgeLengthLabel(extSpec.tangentLengthLabel) : undefined;
    segments.push(
      { id: `${figureId}_etan1_${extId}${t1Id}`, fromVertexId: extId, toVertexId: t1Id, tickMarks: 1, lengthLabel: tanLen },
      { id: `${figureId}_etan2_${extId}${t2Id}`, fromVertexId: extId, toVertexId: t2Id, tickMarks: 1 }
    );
    if (extSpec.drawRadii !== false) {
      segments.push(
        { id: `${figureId}_rad1_${centerId}${t1Id}`, fromVertexId: centerId, toVertexId: t1Id, strokeStyle: "dashed" },
        { id: `${figureId}_rad2_${centerId}${t2Id}`, fromVertexId: centerId, toVertexId: t2Id, strokeStyle: "dashed" }
      );
      angles.push(
        { id: `${figureId}_rt1_${t1Id}`, vertexId: t1Id, arm1VertexId: centerId, arm2VertexId: extId, degrees: 90, isRightAngle: true },
        { id: `${figureId}_rt2_${t2Id}`, vertexId: t2Id, arm1VertexId: centerId, arm2VertexId: extId, degrees: 90, isRightAngle: true }
      );
    }
    if (extSpec.drawCenterLine) {
      segments.push({ id: `${figureId}_cl_${centerId}${extId}`, fromVertexId: centerId, toVertexId: extId, strokeStyle: "dashed" });
    }
    if (extSpec.drawChordOfContact) {
      segments.push({ id: `${figureId}_coc_${t1Id}${t2Id}`, fromVertexId: t1Id, toVertexId: t2Id });
    }
    if (extSpec.apexAngleLabel) {
      angles.push({
        id: `${figureId}_apex_${extId}`,
        vertexId: extId,
        arm1VertexId: t1Id,
        arm2VertexId: t2Id,
        degrees: apexDeg,
        degreesLabel: extSpec.apexAngleLabel,
        labelKind: extSpec.apexAngleLabel.includes("؟") || extSpec.apexAngleLabel.includes("?") ? "unknown" : "given",
      });
    }
  }

  // قواطع متعددة على استقامة واحدة 100% من نفس النقطة الخارجية باستخدام `@flatten-js/core` `Line.intersect(Circle)`
  const secantRayAngles = [14, -15, 24, -23];
  (spec.secants ?? []).forEach((sec, secIdx) => {
    const extId = sec.externalPoint.trim();
    if (!posMap.has(extId)) {
      const extPos = { x: r3(r * 2.15), y: 0 };
      vertices.push({ id: extId, label: extId, position: extPos });
      posMap.set(extId, extPos);
    }
    const pExt = posMap.get(extId)!;
    const baseToCenter = Math.atan2(-pExt.y, -pExt.x);
    const maxOffset = Math.max(0.15, Math.asin(Math.min(0.85, (r * 0.72) / Math.hypot(pExt.x, pExt.y))));
    const desiredRad = Math.max(-maxOffset, Math.min(maxOffset, (secantRayAngles[secIdx % secantRayAngles.length] * Math.PI) / 180));
    const aimPt = { x: pExt.x + Math.cos(baseToCenter + desiredRad), y: pExt.y + Math.sin(baseToCenter + desiredRad) };
    const hits = intersectLineWithCircleFlatten(pExt, aimPt, centerPos, r);

    if (!posMap.has(sec.nearPoint)) {
      const np = hits[0] ?? addRimPoint(sec.nearPoint, 25);
      if (!posMap.has(sec.nearPoint)) {
        vertices.push({ id: sec.nearPoint, label: sec.nearPoint, position: np });
        posMap.set(sec.nearPoint, np);
      }
    }
    if (!posMap.has(sec.farPoint)) {
      const fp = hits[1] ?? addRimPoint(sec.farPoint, 165);
      if (!posMap.has(sec.farPoint)) {
        vertices.push({ id: sec.farPoint, label: sec.farPoint, position: fp });
        posMap.set(sec.farPoint, fp);
      }
    }

    segments.push(
      { id: `${figureId}_sec_out_${extId}${sec.nearPoint}`, fromVertexId: extId, toVertexId: sec.nearPoint, lengthLabel: sec.externalLength !== undefined ? parseEdgeLengthLabel(sec.externalLength) : undefined },
      { id: `${figureId}_sec_in_${sec.nearPoint}${sec.farPoint}`, fromVertexId: sec.nearPoint, toVertexId: sec.farPoint, lengthLabel: sec.chordLength !== undefined ? parseEdgeLengthLabel(sec.chordLength) : undefined }
    );
  });

  // مماسات مفردة: إن كانت النقطة الخارجية معرفة مسبقاً (مماس + قاطع من نفس النقطة P) نحسب نقطة التماس بزاوية 90.0° دقيقة!
  for (const tan of spec.tangents ?? []) {
    if (posMap.has(tan.from) && !posMap.has(tan.to)) {
      const pFrom = posMap.get(tan.from)!;
      const touchPair = computeCircleTangentsFromExternalPointFlatten(pFrom, centerPos, r);
      const tPos = touchPair?.[0];
      if (tPos) {
        vertices.push({ id: tan.to, label: tan.to, position: tPos });
        posMap.set(tan.to, tPos);
      }
    }
    const toPt = posMap.get(tan.to) ?? addRimPoint(tan.to, 90);
    if (!posMap.has(tan.from)) {
      const radialLen = Math.hypot(toPt.x, toPt.y) || r;
      const ext = { x: r3(toPt.x - (toPt.y / radialLen) * 4.2), y: r3(toPt.y + (toPt.x / radialLen) * 4.2) };
      vertices.push({ id: tan.from, label: tan.from, position: ext });
      posMap.set(tan.from, ext);
    }
    segments.push({ id: `${figureId}_tan_${tan.from}${tan.to}`, fromVertexId: tan.from, toVertexId: tan.to, lengthLabel: tan.length !== undefined ? parseEdgeLengthLabel(tan.length) : undefined });
    if (tan.drawRadius !== false && (tan.drawRadius || posMap.has(tan.from))) {
      segments.push({ id: `${figureId}_trad_${centerId}${tan.to}`, fromVertexId: centerId, toVertexId: tan.to, strokeStyle: "dashed" });
      angles.push({ id: `${figureId}_trt_${tan.to}`, vertexId: tan.to, arm1VertexId: centerId, arm2VertexId: tan.from, degrees: 90, isRightAngle: true });
    }
  }

  (spec.concentricRadii ?? []).forEach((item, idx) => {
    const rawR = typeof item === "number" ? item : item.radius;
    const clampedR = Math.max(1.2, Math.min(r * 1.4, rawR));
    circles.push({ id: `${figureId}_conc_${idx + 1}`, centerVertexId: centerId, radius: clampedR, strokeStyle: "dashed" });
  });
}
