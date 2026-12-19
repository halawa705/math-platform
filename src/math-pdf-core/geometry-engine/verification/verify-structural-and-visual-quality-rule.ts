/**
 * @file verify-structural-and-visual-quality-rule.ts
 * @description قاعدة: سلامة المراجع (رؤوس/أضلاع/مضلعات)، تفرّد الأسماء، وعدم تقارب النقاط أو انهيار الأشكال بصرياً.
 */
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { VerificationIssue } from "./verification-report-types-ssot";
import { buildVertexPositionMap, measureDistance } from "./figure-vector-measure-helpers";
import { hasFigurePolygonSelfIntersection } from "./polygon-winding-and-self-intersection-guard";

export const MODULE_ID_VERIFY_STRUCTURAL_AND_VISUAL_QUALITY_RULE = "verify_structural_and_visual_quality_rule" as const;

export function verifyStructuralAndVisualQualityRule(fig: CanonicalGeometryFigureIR): VerificationIssue[] {
  const pos = buildVertexPositionMap(fig);
  const issues: VerificationIssue[] = [];
  for (const s of fig.segments) {
    if (!pos.has(s.fromVertexId) || !pos.has(s.toVertexId)) issues.push({ rule: "segment-refs", severity: "error", message: `الضلع ${s.fromVertexId}${s.toVertexId} يشير إلى رأس غير موجود.` });
  }
  const segPairs = new Set(fig.segments.map((s) => [s.fromVertexId, s.toVertexId].sort().join("|")));
  const hasEdgeChain = (u: string, v: string): boolean => {
    if (segPairs.has([u, v].sort().join("|"))) return true;
    const pu = pos.get(u), pv = pos.get(v);
    if (!pu || !pv) return false;
    const dx = pv.x - pu.x, dy = pv.y - pu.y, len2 = dx * dx + dy * dy;
    const len = Math.sqrt(len2);
    if (len < 1e-4) return false;
    const mids = Array.from(pos.entries())
      .filter(([id, p]) => {
        if (id === u || id === v) return false;
        const t = ((p.x - pu.x) * dx + (p.y - pu.y) * dy) / len2;
        const perp = Math.abs((p.x - pu.x) * dy - (p.y - pu.y) * dx) / len;
        return t > 0.02 && t < 0.98 && perp <= len * 0.02;
      })
      .map(([id, p]) => ({ id, t: ((p.x - pu.x) * dx + (p.y - pu.y) * dy) / len2 }))
      .sort((a, b) => a.t - b.t)
      .map((m) => m.id);
    if (mids.length === 0) return false;
    const chain = [u, ...mids, v];
    return chain.every((id, idx) => idx === chain.length - 1 || segPairs.has([id, chain[idx + 1]].sort().join("|")));
  };

  for (const poly of fig.polygons ?? []) {
    if (poly.some((id) => !pos.has(id))) {
      issues.push({ rule: "polygon-refs", severity: "error", message: "مضلع يشير إلى رأس غير موجود." });
      continue;
    }
    if (poly.length >= 3) {
      for (let i = 0; i < poly.length; i++) {
        const u = poly[i], v = poly[(i + 1) % poly.length];
        if (!hasEdgeChain(u, v)) {
          issues.push({ rule: "missing-polygon-edge", severity: "error", message: `الضلع ${u}${v} من المضلع غير مرسوم في الشكل.` });
        }
      }
      if (poly.length === 3) {
        const pa = pos.get(poly[0])!, pb = pos.get(poly[1])!, pc = pos.get(poly[2])!;
        const area2 = Math.abs((pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x));
        const maxSide = Math.max(measureDistance(pa, pb), measureDistance(pb, pc), measureDistance(pa, pc)) || 1;
        if ((0.5 * area2) / (maxSide * maxSide) < 0.01) {
          issues.push({ rule: "collapsed-polygon", severity: "error", message: `المثلث ${poly.join("")} منهار على خط واحد بصرياً.` });
        }
      }
    }
  }
  if (!fig.coordinateGrid?.enabled && fig.segments.length > 0) {
    const connected = new Set<string>();
    for (const s of fig.segments) { connected.add(s.fromVertexId); connected.add(s.toVertexId); }
    for (const c of fig.circles ?? []) connected.add(c.centerVertexId);
    for (const a of fig.arcs ?? []) connected.add(a.centerVertexId);
    const liesOnSegOrCircle = (vId: string): boolean => {
      const p = pos.get(vId);
      if (!p) return false;
      for (const s of fig.segments) {
        const pa = pos.get(s.fromVertexId), pb = pos.get(s.toVertexId);
        if (!pa || !pb) continue;
        const dx = pb.x - pa.x, dy = pb.y - pa.y, l2 = dx * dx + dy * dy;
        const len = Math.sqrt(l2);
        if (len < 1e-4) continue;
        const t = ((p.x - pa.x) * dx + (p.y - pa.y) * dy) / l2;
        const perp = Math.abs((p.x - pa.x) * dy - (p.y - pa.y) * dx) / len;
        if (t > 0.01 && t < 0.99 && perp <= len * 0.025) return true;
      }
      for (const c of fig.circles ?? []) {
        const pc = pos.get(c.centerVertexId);
        if (pc && c.radius > 0 && Math.abs(measureDistance(pc, p) - c.radius) <= Math.max(0.2, c.radius * 0.06)) return true;
      }
      return false;
    };
    for (const v of fig.vertices) {
      if (v.label.trim() && !v.hideVertexDot && !connected.has(v.id) && !liesOnSegOrCircle(v.id)) {
        issues.push({ rule: "floating-vertex", severity: "error", message: `النقطة ${v.label} عائمة بدون أي ضلع متصل بها في الرسم.` });
      }
    }
  }
  if (hasFigurePolygonSelfIntersection(fig)) {
    issues.push({ rule: "polygon-self-intersection", severity: "error", message: "أضلاع المضلع متقاطعة ذاتياً بشكل غير سليم هندسياً." });
  }
  const seen = new Map<string, Set<string>>();
  for (const v of fig.vertices) {
    const lbl = v.label.trim();
    if (!lbl) continue;
    const scope = v.id.startsWith("L_") ? "L" : v.id.startsWith("R_") ? "R" : "G";
    const key = `${scope}:${lbl}`;
    const set = seen.get(key) ?? new Set<string>();
    set.add(v.id);
    seen.set(key, set);
  }
  for (const [key, ids] of seen) {
    if (ids.size > 1) {
      issues.push({ rule: "duplicate-label", severity: "error", message: `الاسم «${key.slice(2)}» مكرر على ${ids.size} رؤوس.` });
    }
  }

  const isolateLbl = (raw: string): string => `\u2066${raw}\u2069`;
  const xs = fig.vertices.map((v) => v.position.x); const ys = fig.vertices.map((v) => v.position.y);
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  for (let i = 0; i < fig.vertices.length; i++) for (let j = i + 1; j < fig.vertices.length; j++) {
    if (fig.vertices[i].hideVertexDot || fig.vertices[j].hideVertexDot) continue;
    const d = measureDistance(fig.vertices[i].position, fig.vertices[j].position);
    if (diag > 0 && d / diag < 0.005) {
      issues.push({ rule: "collapsed-points", severity: "error", message: `النقطتان ${isolateLbl(fig.vertices[i].label)} و ${isolateLbl(fig.vertices[j].label)} منطبقتان على نفس الإحداثيات تماماً.` });
    } else if (diag > 0 && d / diag < 0.04) {
      issues.push({ rule: "crowded-points", severity: "warning", message: `النقطتان ${isolateLbl(fig.vertices[i].label)} و ${isolateLbl(fig.vertices[j].label)} متقاربتان جداً في الرسم.` });
    }
  }
  return issues;
}
