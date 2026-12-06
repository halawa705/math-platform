import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "@math-pdf-core/geometry-engine/vector-svg-figure-projector";
import {
  GIVEN_LABEL_BACKGROUND_FILL,
  GIVEN_LABEL_HALO_STROKE,
  GIVEN_LABEL_HALO_WIDTH,
  UNKNOWN_LABEL_BORDER,
} from "@math-pdf-core/geometry-engine/svg-given-label-style-constants";

describe("SVG No-Fill Givens Rendering with Crisp Text Halo (Track C)", () => {
  it("renders given segment lengths without opaque white <rect> fill and applies paint-order stroke halo", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6","BC":"8"},"asked":"AC"}]`,
      figureId: "fig_no_fill",
      notationLanguage: "english",
    });
    expect(res.figure).toBeDefined();

    const svg = projectGeometryFigureToSVGMarkup(res.figure!, {
      numeralMode: "western",
      notationLanguage: "english",
    });

    expect(GIVEN_LABEL_BACKGROUND_FILL).toBe("none");
    expect(svg).not.toMatch(/<rect[^>]*height="11"[^>]*fill="#FFFFFF"/i);
    expect(svg).not.toMatch(/<rect[^>]*height="11"[^>]*fill="#FFFBEB"/i);
    expect(svg).toContain(`stroke="${GIVEN_LABEL_HALO_STROKE}"`);
    expect(svg).toContain(`stroke-width="${GIVEN_LABEL_HALO_WIDTH}"`);
    expect(svg).toContain(`paint-order="stroke"`);
    if (svg.includes("؟")) {
      expect(svg).toContain(`fill="none" stroke="${UNKNOWN_LABEL_BORDER}"`);
    }
  });

  it("never draws an opaque white pill behind interior composite diagonal labels (AC = 10 سم, BD = 8 سم)", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[6,0],"C":[7.5,6.614],"D":[1.5,6.614]},"segments":[{"from":"A","to":"B","label":"6"},{"from":"B","to":"C"},{"from":"C","to":"D"},{"from":"D","to":"A"},{"from":"A","to":"C","label":"10","dashed":true},{"from":"B","to":"D","label":"8","dashed":true}],"polygons":[["A","B","C","D"]]}]`,
      figureId: "fig_diag_no_fill",
      notationLanguage: "english",
    });
    expect(res.figure).toBeDefined();
    const svg = projectGeometryFigureToSVGMarkup(res.figure!, {
      numeralMode: "western",
      notationLanguage: "english",
    });
    expect(svg).toContain("10 سم");
    expect(svg).toContain("8 سم");
    expect(svg).not.toMatch(/<rect[^>]*height="11"[^>]*fill="#FFFFFF"/i);
    expect(svg).not.toContain('fill-opacity="0.92"');
  });
});
