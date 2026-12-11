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
  for (const poly of fig.polygons ?? []) {
    if (poly.some((id) => !pos.has(id))) issues.push({ rule: "polygon-refs", severity: "error", message: "مضلع يشير إلى رأس غير موجود." });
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

  const xs = fig.vertices.map((v) => v.position.x); const ys = fig.vertices.map((v) => v.position.y);
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  for (let i = 0; i < fig.vertices.length; i++) for (let j = i + 1; j < fig.vertices.length; j++) {
    if (fig.vertices[i].hideVertexDot || fig.vertices[j].hideVertexDot) continue;
    const d = measureDistance(fig.vertices[i].position, fig.vertices[j].position);
    if (diag > 0 && d / diag < 0.005) {
      issues.push({ rule: "collapsed-points", severity: "error", message: `النقطتان ${fig.vertices[i].label} و${fig.vertices[j].label} منطبقتان على نفس الإحداثيات تماماً.` });
    } else if (diag > 0 && d / diag < 0.04) {
      issues.push({ rule: "crowded-points", severity: "warning", message: `النقطتان ${fig.vertices[i].label} و${fig.vertices[j].label} متقاربتان جداً في الرسم.` });
    }
  }
  return issues;
}
