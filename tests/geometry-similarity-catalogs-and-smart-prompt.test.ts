/**
 * @file geometry-similarity-catalogs-and-smart-prompt.test.ts
 * @description اختبارات شاملة للموجه الذكي للبرومبت ومحرك تشابه المضلعات التركيبي.
 */

import { describe, it, expect } from "vitest";
import { isGeometryContext, buildSmartGeometryPromptGuidance } from "@math-pdf-core/prompts/smart-geometry-prompt-director";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";

describe("Smart Geometry Prompt Director & Structured Similarity Cards", () => {
  it("detects geometry context from lesson or unit titles", () => {
    expect(isGeometryContext({ branchId: "plane_geometry" })).toBe(true);
    expect(isGeometryContext({ lessonTitleArabic: "تشابه المضلعات" })).toBe(true);
    expect(isGeometryContext({ unitTitleArabic: "الوحدة الثالثة: الهندسة" })).toBe(true);
    expect(isGeometryContext({ lessonTitleArabic: "حل المعادلات في ح", branchId: "algebra" })).toBe(false);
  });

  it("builds detailed geometry prompt guidance for NotebookLM with polygon & scene specs", () => {
    const prompt = buildSmartGeometryPromptGuidance({
      branchId: "plane_geometry",
      lessonTitleArabic: "تشابه المضلعات",
    });

    expect(prompt).toContain("بطاقة الشكل الهندسي");
    expect(prompt).toContain("[شكل: {...}]");
    expect(prompt).toContain("triangle");
    expect(prompt).toContain("quadrilateral");
    expect(prompt).toContain("geometry_scene");
    expect(prompt).toContain("[شكل: null]");
  });

  it("renders similar quads via structured quadrilateral card", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"sides":{"AB":"7","BC":"9"}}]`,
      figureId: "sim_quad",
    });
    expect(res.handled).toBe(true);
    expect(res.figure?.segments.some((s) => s.lengthLabel?.value === "7")).toBe(true);
  });
});
