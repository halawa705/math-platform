/**
 * @file composite-geometry-vertical-angles-and-pdf-label.test.ts
 * @description اختبارات التحقق للمسار ١ (تسمية الإجابة المختصرة في الـ PDF)
 * والمسار ٢ (الأشكال المركّبة وتوجيه بطاقة الهوية التركيبية).
 */

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StudentAnswerSpaceDocker } from "@math-pdf-core/pdf-layout-engine/student-answer-space-docker";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { measureAngleDegrees } from "@math-pdf-core/geometry-engine/verification/figure-vector-measure-helpers";
import { buildPrepStageFigurePromptGuidance } from "@math-pdf-core/prompts/geometry-prompt-guidance-prep";
import { projectGeometryFigureToSVGMarkup } from "@math-pdf-core/geometry-engine/vector-svg-figure-projector";

describe("Track 1 — StudentAnswerSpaceDocker Compact Label", () => {
  it("renders 'الإجابة:' only for drill, homework, and general essay modes", () => {
    const modes = [
      { isBookletDrill: true, isBookletHomework: false },
      { isBookletDrill: false, isBookletHomework: true },
      { isBookletDrill: false, isBookletHomework: false },
    ] as const;

    for (const m of modes) {
      const html = renderToStaticMarkup(
        createElement(StudentAnswerSpaceDocker, {
          ...m,
          primaryHex: "#0f766e",
          answerSpaceStyle: "dotted",
          isMcq: false,
          lineCount: 2,
        })
      );
      expect(html).toContain("الإجابة:");
      expect(html).not.toContain("إجابة تدريب حاول بنفسك");
      expect(html).not.toContain("إجابة الواجب المنزلي");
      expect(html).not.toContain("مساحة الحل");
    }
  });
});

describe("Track 2 — Composite Geometry & Prompt Guidance", () => {
  it("composes Quad ABCD + Triangle CEF cleanly via geometry_scene", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[6,0],"C":[8,3.464],"D":[2,3.464]},"constructions":[{"op":"extend_ray","id":"E","from":"B","through":"C","distance":5},{"op":"extend_ray","id":"F","from":"D","through":"C","distance":4}],"segments":[{"from":"A","to":"B","label":"6"},{"from":"B","to":"C","label":"4"},{"from":"C","to":"D"},{"from":"D","to":"A"},{"from":"C","to":"E","label":"5"},{"from":"C","to":"F","label":"4"},{"from":"E","to":"F"}],"polygons":[["A","B","C","D"],["C","E","F"]]}]`,
      figureId: "comp_vert_inter",
      notationLanguage: "english",
    });
    expect(res.figure).toBeDefined();
    const posOf = (k: string) => res.figure!.vertices.find((v) => v.label === k)?.position;
    expect(measureAngleDegrees(posOf("C")!, posOf("B")!, posOf("E")!)).toBeGreaterThanOrEqual(178);
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
  });

  it("keeps prep prompt guidance compact and supports triangle & geometry_scene cards", () => {
    const ar = buildPrepStageFigurePromptGuidance("arabic");
    const en = buildPrepStageFigurePromptGuidance("english");
    expect(ar.length).toBeLessThan(800);
    expect(en.length).toBeLessThan(800);
    expect(ar).toContain("[شكل:");
    expect(ar).toContain("[شكل: null]");
    expect(en).toContain("`triangle`");
    expect(en).toContain("`geometry_scene`");

    const trigRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"3 سم","BC":"4 سم","AC":"5 سم"}}]`,
      figureId: "iso_trig",
      notationLanguage: "english",
    });
    expect(trigRes.figure).toBeDefined();
  });
});
