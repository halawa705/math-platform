/**
 * @file geometry-audit-hardening-regression.test.ts
 * @description اختبارات التحقق الشامل لضمان معالجة ثغرات تدقيق الهندسة:
 * 1) منع اختراع زاوية 60° في التوازي والقاطع بدون معطى
 * 2) الحفاظ على زاوية القاطع الصريحة
 * 3) توجيه المرحلة الابتدائية في برومبت التدريبات/الواجبات
 * 4) حفظ التشخيصات في ورقة العمل على الوسوم التالفة أو الوصف غير المهيكل
 * 5) رفض نشر واجب إلكتروني فارغ
 * 6) تعقيم كود SVG الخام
 * 7) تكبير صندوق الأشكال الهندسية المركبة ذات التعقيد العالي
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { buildWorksheetDrillNotebookLMPrompt } from "../prompts/worksheet-drill-prompt-builder";
import { resolveWorksheetItemDiagram } from "../ingestion/notebooklm-worksheet-diagram-matcher";
import { publishOnlineHomeworkAssignment } from "@/features/homework-drills-hub/homework-auto-grading-engine";
import { sanitizeRawSvgMarkupForEmbed } from "../pdf-layout-engine/svg-raw-markup-sanitizer";
import {
  computeFigureBoxSizePx,
  computeGeometryFigureComplexityScore,
} from "../pdf-layout-engine/question-figure-box-size";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";

describe("Geometry Audit Hardening Regression", () => {
  it("1. Does NOT invent a synthetic 60° given label on parallel_transversal without angle input", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"parallel_transversal","lines":["AB","CD"],"transversal":"EF"}]',
      figureId: "pt_no_angle",
    });

    expect(res.handled).toBe(true);
    expect(res.figure).toBeDefined();
    expect(res.figure?.titleArabic).toContain("غير مرسوم بمقياس رسم");
    const labels = (res.figure?.angles ?? []).map((a) => a.degreesLabel ?? "");
    expect(labels.some((l) => l.includes("60"))).toBe(false);
    expect(res.figure?.angles ?? []).toHaveLength(0);
  });

  it("2. Preserves explicit givenAngleDeg on parallel_transversal", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"parallel_transversal","givenAngleDeg":72}]',
      figureId: "pt_explicit_72",
    });

    expect(res.handled).toBe(true);
    expect(res.figure).toBeDefined();
    const givenAngle = res.figure?.angles.find((a) => a.labelKind === "given");
    expect(givenAngle?.degreesLabel).toBe("72°");
  });

  it("3. Routes worksheet/homework prompt with prim5 gradeId to Primary guidance", () => {
    const prompt = buildWorksheetDrillNotebookLMPrompt({
      gradeId: "prim5",
      gradeNameArabic: "الصف الخامس الابتدائي",
      branchId: "plane_geometry",
      lessonTitleArabic: "المثلث والأشكال الهندسية",
      quickMcqCount: 4,
      quickEssayCount: 2,
      durationMinutes: 25,
    });

    expect(prompt).toContain("bar_model|analog_clock");
    expect(prompt).not.toContain("parallel_transversal");
  });

  it("4. Preserves figureDiagnosticsAr in resolveWorksheetItemDiagram on malformed tags and untagged descriptions", () => {
    const malformed = resolveWorksheetItemDiagram({
      promptText: "أوجد قيمة س في الشكل المقابل",
      diagramDesc: '[شكل: {"template":"triangle", broken_json]',
      branchId: "plane_geometry",
      gradeId: "prep-2",
      stage: "preparatory",
    });
    expect(malformed.figureDiagnosticsAr?.length).toBeGreaterThan(0);

    const untagged = resolveWorksheetItemDiagram({
      promptText: "أوجد قياس الزاوية",
      diagramDesc: "مثلث ABC فيه D منتصف BC و AD عمودي على AC",
      branchId: "plane_geometry",
      gradeId: "prep-2",
      stage: "preparatory",
    });
    expect(untagged.figureDiagnosticsAr?.length).toBeGreaterThan(0);
  });

  it("5. Blocks publishing an empty online homework assignment", () => {
    const res = publishOnlineHomeworkAssignment({
      assignmentId: "hw_empty_test",
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      unitId: "u1",
      unitTitleArabic: "الهندسة",
      lessonId: "l1",
      lessonTitleArabic: "متوسطات المثلث",
      branchId: "plane_geometry",
      createdAtIso: "2026-12-15",
      questions: [],
    });

    expect(res.ok).toBe(false);
    expect(res.errorAr).toBeTruthy();
  });

  it("6. Sanitizes dangerous tags/attributes from raw SVG while preserving valid vector markup", () => {
    const dirty =
      '<svg viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><a xlink:href="javascript:alert(3)"><circle cx="50" cy="50" r="20" onclick="hack()"/></a></svg>';
    const clean = sanitizeRawSvgMarkupForEmbed(dirty);

    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("<foreignObject");
    expect(clean).not.toContain("onload");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("<circle");
    expect(clean).toContain('r="20"');
  });

  it("7. Allocates a larger box for complex geometry figures within bounded limits", () => {
    const simpleFigure: CanonicalGeometryFigureIR = {
      figureId: "simple_fig",
      familyId: "triangle_family",
      branchId: "triangle_base_general",
      titleArabic: "مثلث بسيط",
      notationLanguage: "english",
      vertices: [
        { id: "A", label: "A", position: { x: 0, y: 0 } },
        { id: "B", label: "B", position: { x: 4, y: 0 } },
        { id: "C", label: "C", position: { x: 2, y: 3 } },
      ],
      segments: [
        { id: "s1", fromVertexId: "A", toVertexId: "B" },
        { id: "s2", fromVertexId: "B", toVertexId: "C" },
        { id: "s3", fromVertexId: "C", toVertexId: "A" },
      ],
      angles: [],
    };

    const complexFigure: CanonicalGeometryFigureIR = {
      ...simpleFigure,
      figureId: "complex_fig",
      vertices: [
        ...simpleFigure.vertices,
        { id: "D", label: "D", position: { x: 2, y: 0 } },
        { id: "E", label: "E", position: { x: 1, y: 1.5 } },
        { id: "F", label: "F", position: { x: 3, y: 1.5 } },
        { id: "M", label: "M", position: { x: 2, y: 1 } },
      ],
      segments: [
        ...simpleFigure.segments,
        { id: "s4", fromVertexId: "A", toVertexId: "F" },
        { id: "s5", fromVertexId: "B", toVertexId: "E" },
        { id: "s6", fromVertexId: "C", toVertexId: "D" },
        { id: "s7", fromVertexId: "E", toVertexId: "F" },
      ],
      angles: [
        { id: "a1", vertexId: "A", arm1VertexId: "B", arm2VertexId: "C", degreesLabel: "40°" },
        { id: "a2", vertexId: "B", arm1VertexId: "A", arm2VertexId: "C", degreesLabel: "60°" },
        { id: "a3", vertexId: "D", arm1VertexId: "C", arm2VertexId: "B", isRightAngle: true },
        { id: "a4", vertexId: "M", arm1VertexId: "E", arm2VertexId: "F", degreesLabel: "؟" },
      ],
    };

    const simpleScore = computeGeometryFigureComplexityScore(simpleFigure);
    const complexScore = computeGeometryFigureComplexityScore(complexFigure);
    expect(complexScore).toBeGreaterThan(12);
    expect(simpleScore).toBeLessThan(12);

    const simpleBox = computeFigureBoxSizePx({
      aspect: 1.4,
      figureScale: 1,
      columnsCount: 2,
      complexityScore: simpleScore,
    });
    const complexBox = computeFigureBoxSizePx({
      aspect: 1.4,
      figureScale: 1,
      columnsCount: 2,
      complexityScore: complexScore,
    });

    expect(complexBox.svgWidthPx).toBeGreaterThan(simpleBox.svgWidthPx);
    expect(complexBox.svgHeightPx).toBeGreaterThan(simpleBox.svgHeightPx);
    expect(complexBox.svgWidthPx).toBeLessThanOrEqual(206);
  });
});
