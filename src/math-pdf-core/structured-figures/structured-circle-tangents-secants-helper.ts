/**
 * @file structured-circle-tangents-secants-helper.ts
 * @description مساعد ذري لبناء المماسين من نقطة خارجية، القواطع، المماسات المفردة، والدوائر متحدة المركز.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type {
  CanonicalAngleNode,
  CanonicalCircleNode,
  CanonicalSegmentNode,
  CanonicalVertexNode,
} from "../ssot/geometry-archetype-ssot";
import type { CircleFigureSpec } from "./structured-extended-geometry-spec-types";
import { parseEdgeLengthLabel } from "./structured-geometry-segment-splitter-helper";

export const MODULE_ID_STRUCTURED_CIRCLE_TANGENTS_SECANTS_HELPER =
  "structured_circle_tangents_secants_helper" as const;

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

  if (spec.externalTangents) {
    const extSpec = spec.externalTangents;
    const extId = extSpec.point.trim() || "P";
    const [t1Id, t2Id] = extSpec.touchPoints ?? ["A", "B"];
    const dFactor = Math.max(1.35, extSpec.distanceFactor ?? 2.0);
    const dist = r * dFactor;
    const extPos = { x: Number(dist.toFixed(3)), y: 0 };
    if (!posMap.has(extId)) {
      vertices.push({ id: extId, label: extId, position: extPos });
      posMap.set(extId, extPos);
    }
    const alphaDeg = (Math.acos(r / dist) * 180) / Math.PI;
    addRimPoint(t1Id, alphaDeg);
    addRimPoint(t2Id, -alphaDeg);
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
        degreesLabel: extSpec.apexAngleLabel,
        labelKind: extSpec.apexAngleLabel.includes("؟") || extSpec.apexAngleLabel.includes("?") ? "unknown" : "given",
      });
    }
  }

  for (const sec of spec.secants ?? []) {
    const extId = sec.externalPoint.trim();
    const pNear = posMap.get(sec.nearPoint) ?? addRimPoint(sec.nearPoint, 25);
    const pFar = posMap.get(sec.farPoint) ?? addRimPoint(sec.farPoint, 165);
    if (!posMap.has(extId)) {
      const dx = pNear.x - pFar.x;
      const dy = pNear.y - pFar.y;
      const norm = Math.hypot(dx, dy) || 1;
      const extPos = { x: Number((pNear.x + (dx / norm) * 3.4).toFixed(3)), y: Number((pNear.y + (dy / norm) * 3.4).toFixed(3)) };
      vertices.push({ id: extId, label: extId, position: extPos });
      posMap.set(extId, extPos);
    }
    segments.push(
      { id: `${figureId}_sec_out_${extId}${sec.nearPoint}`, fromVertexId: extId, toVertexId: sec.nearPoint, lengthLabel: sec.externalLength !== undefined ? parseEdgeLengthLabel(sec.externalLength) : undefined },
      { id: `${figureId}_sec_in_${sec.nearPoint}${sec.farPoint}`, fromVertexId: sec.nearPoint, toVertexId: sec.farPoint, lengthLabel: sec.chordLength !== undefined ? parseEdgeLengthLabel(sec.chordLength) : undefined }
    );
  }

  for (const tan of spec.tangents ?? []) {
    const toPt = posMap.get(tan.to) ?? addRimPoint(tan.to, 0);
    if (!posMap.has(tan.from)) {
      const radialLen = Math.hypot(toPt.x, toPt.y) || r;
      const ext = { x: Number((toPt.x - (toPt.y / radialLen) * 4.2).toFixed(3)), y: Number((toPt.y + (toPt.x / radialLen) * 4.2).toFixed(3)) };
      vertices.push({ id: tan.from, label: tan.from, position: ext });
      posMap.set(tan.from, ext);
    }
    segments.push({ id: `${figureId}_tan_${tan.from}${tan.to}`, fromVertexId: tan.from, toVertexId: tan.to, lengthLabel: tan.length !== undefined ? parseEdgeLengthLabel(tan.length) : undefined });
    if (tan.drawRadius) {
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
