import { describe, expect, it } from "vitest";
import { tryBuildAnyCoordinatePlaneFigure } from "./universal-coordinate-plane-dispatcher";

describe("Coordinate Anti-Leak, Circle Center, ABCD Cycle, Triangle Median & Four-Point Distance", () => {
  it("blocks Quadrant/Axis & Discrete Projection Student Leaks and fixes Circle Center, ABCD Cycle, Triangle Median & Four-Point Distance", () => {
    expect(
      tryBuildAnyCoordinatePlaneFigure({
        figureId: "leak_quad",
        description: "حدد الربع الذي تقع فيه أو المحور الذي تنتمي إليه كل نقطة: A(2, 7)، B(-5, 3)، C(-1, -4)، D(6, -2).",
      })
    ).toBeUndefined();
    expect(
      tryBuildAnyCoordinatePlaneFigure({
        figureId: "leak_pt_proj",
        description: "أوجد إحداثيي مسقط كل نقطة من النقاط الآتية على محور $y$: $P(-6, 2)$، $Q(0, -9)$، $R(8, 0)$.",
      })
    ).toBeUndefined();

    const drillSegProj = tryBuildAnyCoordinatePlaneFigure({
      figureId: "drill_seg_proj",
      description: "أوجد طرفي مسقط القطعة المستقيمة $\\overline{CD}$ على محور $y$ حيث $C(-3, 6)$ و $D(4, 1)$.",
      notationLanguage: "english",
      isWorkedExample: false,
    });
    expect(drillSegProj?.vertices.some((v) => v.label.includes("(0, 6)") || v.label.includes("C'"))).toBe(false);
    expect(drillSegProj?.segments).toHaveLength(1);

    const exSegProjY = tryBuildAnyCoordinatePlaneFigure({
      figureId: "ex_seg_proj_y",
      description: "إذا كانت $C(-3, 6)$ و $D(4, 1)$ فأوجد طرفي مسقط القطعة المستقيمة $\\overline{CD}$ على محور $y$ وطول المسقط.",
      notationLanguage: "english",
      isWorkedExample: true,
    });
    expect(exSegProjY?.vertices.some((v) => v.position.x === 0 && v.position.y === 6)).toBe(true);
    expect(exSegProjY?.vertices.some((v) => v.position.y === 0 && v.position.x === -3)).toBe(false);

    const circleCenterFig = tryBuildAnyCoordinatePlaneFigure({
      figureId: "circle_center",
      description: "في الدائرة التي مركزها النقطة $M(3, -2)$، إذا كان $\\overline{AB}$ قطراً فيها، وكانت النقطة $A(-1, 4)$، فأوجد إحداثيي النقطة $B$.",
      notationLanguage: "english",
    });
    expect(circleCenterFig?.circles?.[0]?.centerVertexId).toContain("_ccen");
    expect(circleCenterFig?.vertices.some((v) => v.label === "M(3, -2)")).toBe(true);
    expect(circleCenterFig?.vertices.some((v) => v.label === "B(؟, ؟)" && v.position.x === 7 && v.position.y === -8)).toBe(true);

    const quadMissingC = tryBuildAnyCoordinatePlaneFigure({
      figureId: "quad_no_c",
      description: "متوازي أضلاع $ABCD$ فيه $A(4, -2)$، $B(1, 3)$، $D(2, -1)$؛ أوجد إحداثيي الرأس الثالث $C$.",
      notationLanguage: "english",
    });
    expect(quadMissingC?.segments.filter((s) => s.strokeStyle === "solid")).toHaveLength(2);
    expect(quadMissingC?.segments.filter((s) => s.strokeStyle === "dashed")).toHaveLength(1);

    const triMed = tryBuildAnyCoordinatePlaneFigure({
      figureId: "tri_med",
      description: "في المثلث $ABC$، إذا كانت الرؤوس $A(1, 3)$ و $B(5, 7)$ و $C(3, -1)$؛ والنقطة $D$ هي منتصف الضلع $\\overline{BC}$، احسب إحداثيي النقطة $D$، ثم احسب إحداثيي النقطة $M$ منتصف القطعة المستقيمة المتوسطة $\\overline{AD}$.",
      notationLanguage: "english",
    });
    expect(triMed?.polygons).toHaveLength(1);
    expect(triMed?.vertices.some((v) => v.label === "D(؟, ؟)")).toBe(true);
    expect(triMed?.vertices.some((v) => v.label === "M(؟, ؟)")).toBe(true);

    const bisectSegs = tryBuildAnyCoordinatePlaneFigure({
      figureId: "bisect_segs",
      description: "إذا كانت النقطة $M(a, b)$ منتصف $\\overline{AB}$ حيث $A(2, 7)$ و $B(-6, 3)$، وكانت النقطة $M$ هي نفسها منتصف القطعة المستقيمة $\\overline{CD}$ حيث $C(4, -1)$؛ فأوجد إحداثيي النقطة $D$.",
      notationLanguage: "english",
    });
    expect(bisectSegs?.vertices.some((v) => v.label === "D(؟, ؟)" && v.position.x === -8 && v.position.y === 11)).toBe(true);

    const seqMid = tryBuildAnyCoordinatePlaneFigure({
      figureId: "seq_mid",
      description: "إذا كانت النقطة $C$ منتصف $\\overline{AB}$ والنقطة $D$ منتصف $\\overline{CB}$؛ فإذا كانت $A(1, 5)$ و $D(7, -1)$، فأوجد إحداثيي كل من النقطتين $C$ و $B$.",
      notationLanguage: "english",
    });
    expect(seqMid?.vertices.some((v) => v.label === "C(؟, ؟)")).toBe(true);
    expect(seqMid?.vertices.some((v) => v.label === "B(؟, ؟)")).toBe(true);

    const twoPairsDist = tryBuildAnyCoordinatePlaneFigure({
      figureId: "two_pairs_dist",
      description: "احسب البعد الأفقي بين النقطتين $A(-3, 4)$ و $B(5, 4)$، والبعد الرأسي بين النقطتين $C(2, -1)$ و $D(2, 6)$.",
      notationLanguage: "english",
    });
    expect(twoPairsDist?.polygons?.length ?? 0).toBe(0);
    expect(twoPairsDist?.segments).toHaveLength(2);
  });
});
