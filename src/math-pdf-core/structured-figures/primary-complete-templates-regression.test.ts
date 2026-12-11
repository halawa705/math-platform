import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { APPROVED_PRIMARY_STRUCTURED_TEMPLATE_IDS } from "./structured-primary-spec-types";
import { buildPrimaryStageFigurePromptGuidance } from "../prompts/geometry-prompt-guidance-primary";
import { saveFigureToLibrarySSOT } from "@/core/ssot/saved-figures-library-ssot";
import { STRUCTURED_LAB_TEMPLATES_CATALOG } from "../../features/generation-studio-hub/studio-geometry-lab-templates-catalog";

describe("Complete Primary Stage Templates, Geometry Lab Catalog & Library SSOT", () => {
  it("1. validates and renders every single sample in the 41-template Geometry Lab Catalog cleanly", () => {
    expect(APPROVED_PRIMARY_STRUCTURED_TEMPLATE_IDS).toHaveLength(19);
    expect(STRUCTURED_LAB_TEMPLATES_CATALOG).toHaveLength(42);

    for (const sample of STRUCTURED_LAB_TEMPLATES_CATALOG) {
      const res = resolveStructuredFigureFromInput({
        rawText: sample.cardText,
        figureId: `cat_${sample.id}`,
        notationLanguage: "english",
        numeralMode: "western",
      });
      expect(res.handled, `Sample ${sample.id} should be handled`).toBe(true);
      expect(res.diagnosticsAr ?? [], `Sample ${sample.id} had diagnostics`).toHaveLength(0);
      const svg =
        res.rawSvgMarkup ||
        res.figure?.rawSvgMarkup ||
        (res.figure ? projectGeometryFigureToSVGMarkup(res.figure) : "");
      expect(svg, `Sample ${sample.id} should produce SVG`).toContain("<svg");
    }
  });

  it("2. guards protractor angle against answer leaks by default and formats Eastern numerals when requested", () => {
    const hiddenRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"protractor_angle","angleDeg":65,"startDeg":0,"vertexLabel":"B","arm1Label":"A","arm2Label":"C"}]`,
      figureId: "prot_hidden",
      numeralMode: "eastern",
    });
    expect(hiddenRes.rawSvgMarkup).toContain("<svg");
    expect(hiddenRes.rawSvgMarkup).toContain("؟");
    expect(hiddenRes.rawSvgMarkup).not.toContain("65°");
    expect(hiddenRes.rawSvgMarkup).not.toContain("٦٥°");

    const shownRes = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"protractor_angle","angleDeg":65,"showMeasurement":true}]`,
      figureId: "prot_shown",
      numeralMode: "eastern",
    });
    expect(shownRes.rawSvgMarkup).toContain("٦٥°");
  });

  it("3. renders shifted-zero ruler measurements, all 4 solid nets, nested number sets Venn, and area model division", () => {
    const ruler = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"ruler_measurement","startCm":2,"endCm":7.5,"showLengthLabel":true,"unit":"سم"}]`,
      figureId: "ruler_shift",
    });
    expect(ruler.rawSvgMarkup).toContain("5.5 سم");

    for (const solid of ["cube", "cuboid", "square_pyramid", "triangular_prism"] as const) {
      const net = resolveStructuredFigureFromInput({
        rawText: `[شكل: {"template":"solid_net","solid":"${solid}","length":6,"width":4,"height":3,"side":5,"base":4,"slantHeight":6}]`,
        figureId: `net_${solid}`,
      });
      expect(net.diagnosticsAr ?? []).toHaveLength(0);
      expect(net.rawSvgMarkup).toContain("<svg");
    }

    const nestedVenn = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"number_sets_venn","nested":true,"layers":["أعداد العد","الأعداد الطبيعية","الأعداد الصحيحة","الأعداد النسبية"]}]`,
      figureId: "venn_nested",
    });
    expect(nestedVenn.diagnosticsAr ?? []).toHaveLength(0);
    expect(nestedVenn.rawSvgMarkup).toContain("الأعداد النسبية");

    const divArea = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"area_model","operation":"division","divisor":4,"topQuotients":[100,20,1],"remainder":2}]`,
      figureId: "area_div",
    });
    expect(divArea.diagnosticsAr ?? []).toHaveLength(0);
    expect(divArea.rawSvgMarkup).toContain("400");
  });

  it("4. saves rawCardTag to Saved Figures Library with automatic primary classification and keeps primary prompt compact", () => {
    const rec = saveFigureToLibrarySSOT({
      titleAr: "منقلة قياس زاوية",
      rawSvgMarkup: "<svg></svg>",
      rawCardTag: `[شكل: {"template":"protractor_angle","angleDeg":65}]`,
    });
    expect(rec.categoryId).toBe("primary");
    expect(rec.rawCardTag).toContain("protractor_angle");

    const guidance = buildPrimaryStageFigurePromptGuidance("english");
    expect(guidance.length).toBeLessThan(550);
    expect(guidance).toContain("protractor_angle");
    expect(guidance).toContain("ruler_measurement");
    expect(guidance).toContain("solid_net");
  });
});
