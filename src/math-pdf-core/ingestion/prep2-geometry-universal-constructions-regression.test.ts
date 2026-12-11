import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";

describe("Prep 2 Universal Geometry Constructions, Rays, Bisectors & Attachments Regression", () => {
  it("1. Isolates proof conclusions from givens (Q61 AM⊥BC, Q57 bisectors, Q18 AD⊥BC & EA=EB)", () => {
    const q61 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"asked":"AM ⊥ BC"}]',
      figureId: "test_q61_incenter",
      contextPromptArabic:
        "في الشكل المقابل، △ABC متساوي الساقين فيه AB = AC، \\overrightarrow{BX} ينصف \\angle B، \\overrightarrow{CY} ينصف \\angle C، \\overrightarrow{BX} \\cap \\overrightarrow{CY} = \\{M\\}، أثبت أن \\overleftrightarrow{AM} \\perp \\overline{BC}.",
    });
    expect(q61.figure).toBeDefined();
    const pos61 = new Map(q61.figure!.vertices.map((v) => [v.id, v.position]));
    const pB61 = pos61.get("B")!, pC61 = pos61.get("C")!, pM61 = pos61.get("M")!;
    expect(pM61).toBeDefined();
    expect(Math.abs(pM61.y - (pB61.y + pC61.y) / 2)).toBeGreaterThan(0.4);
    expect(verifyGeometryFigure(q61.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);

    const q57 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"angles":{"A":"72°"},"asked":"△DBC متساوي الساقين"}]',
      figureId: "test_q57_bisectors",
      contextPromptArabic:
        "في الشكل المقابل، △ABC فيه AB = AC، m(∠A) = 72°، \\overrightarrow{BD} ينصف \\angle ABC، \\overrightarrow{CD} ينصف \\angle ACB، أثبت أن △DBC متساوي الساقين.",
    });
    expect(q57.figure).toBeDefined();
    expect(q57.figure!.vertices.some((v) => v.id === "D")).toBe(true);
    expect(q57.figure!.segments.some((s) => (s.fromVertexId === "B" && s.toVertexId === "D") || (s.fromVertexId === "D" && s.toVertexId === "B"))).toBe(true);

    const q18 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"midpoints":{"BC":"D"},"asked":"x"}]',
      figureId: "test_q18_perp_ticks",
      contextPromptArabic:
        "في الشكل المقابل، △ABC فيه AB = AC، \\overline{AD} \\perp \\overline{BC}، والنقطة E \\in \\overline{AD} بحيث EA = EB، فإذا كان m(\\angle EBD) = 48°، فما قيمة x = m(\\angle BAE)؟",
    });
    expect(q18.figure).toBeDefined();
    const pos18 = new Map(q18.figure!.vertices.map((v) => [v.id, v.position]));
    const pA18 = pos18.get("A")!, pB18 = pos18.get("B")!, pE18 = pos18.get("E")!;
    expect(Math.hypot(pE18.x - pA18.x, pE18.y - pA18.y)).toBeCloseTo(Math.hypot(pE18.x - pB18.x, pE18.y - pB18.y), 1);
    expect(q18.figure!.angles.some((a) => a.vertexId === "D" && a.isRightAngle)).toBe(true);
    expect(q18.figure!.angles.some((a) => a.degreesLabel === "48°")).toBe(true);
    expect(verifyGeometryFigure(q18.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("2. Connects missing base/asked segments, extends rays outside segments, and draws parallels/intersections (Q20, Q42, Q55, Q19, Q37, Q39, Q49)", () => {
    const q20 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"square","vertices":["A","B","C","D"],"asked":"مساحة المربع ABCD"}]',
      figureId: "test_q20_sq",
      contextPromptArabic:
        "في الشكل المقابل، ABCD مربع، E \\in \\overline{BC}، \\overline{DF} \\perp \\overline{AE}، فإذا كان m(\\angle BAE) = 30°، AF = 4 سم، فما مساحة المربع ABCD؟",
    });
    expect(q20.figure).toBeDefined();
    expect(q20.figure!.vertices.some((v) => v.id === "E")).toBe(true);
    expect(q20.figure!.vertices.some((v) => v.id === "F")).toBe(true);
    expect(q20.figure!.segments.some((s) => (s.fromVertexId === "A" && s.toVertexId === "F") || (s.fromVertexId === "F" && s.toVertexId === "A"))).toBe(true);
    expect(q20.figure!.segments.some((s) => (s.fromVertexId === "D" && s.toVertexId === "F") || (s.fromVertexId === "F" && s.toVertexId === "D"))).toBe(true);
    expect(q20.figure!.angles.some((a) => a.vertexId === "F" && a.isRightAngle)).toBe(true);
    expect(q20.figure!.angles.some((a) => a.degreesLabel === "30°")).toBe(true);

    const q42 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"parallelogram","vertices":["A","B","C","D"],"asked":"CY = HY"}]',
      figureId: "test_q42_ray",
      contextPromptArabic:
        "في الشكل المقابل، ABCD متوازي أضلاع، H \\in \\overrightarrow{BA} بحيث AB = AH، تقاطع \\overline{HC} مع \\overline{AD} في Y، أثبت أن CY = HY.",
    });
    expect(q42.figure).toBeDefined();
    const pos42 = new Map(q42.figure!.vertices.map((v) => [v.id, v.position]));
    expect(pos42.get("H")!.x).toBeLessThan(pos42.get("A")!.x - 0.5);
    expect(pos42.get("Y")).toBeDefined();

    const q55 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"asked":"AE ينصف ∠DAC"}]',
      figureId: "test_q55_ext",
      contextPromptArabic:
        "في الشكل المقابل، △ABC فيه AB = AC، \\overrightarrow{AE} // \\overline{BC}، أثبت أن \\overrightarrow{AE} ينصف \\angle DAC (حيث D \\in \\overrightarrow{BA}).",
    });
    expect(q55.figure).toBeDefined();
    const pos55 = new Map(q55.figure!.vertices.map((v) => [v.id, v.position]));
    expect(pos55.get("D")!.y).toBeGreaterThan(pos55.get("A")!.y + 0.5);
    expect(pos55.get("E")).toBeDefined();

    const q19 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"triangle","vertices":["B","A","C"],"rightAt":"B","medians":[["B","D"]],"centroid":"G","midpoints":{"AB":"E"},"angles":{"C":"30°"},"sides":{"GD":"4 سم"},"asked":"ED"}]',
      figureId: "test_q19_ed",
      contextPromptArabic: "في الشكل المقابل، △ABC قائم الزاوية في B، D منتصف AC، E منتصف AB، فما طول \\overline{ED}؟",
    });
    expect(q19.figure!.segments.some((s) => (s.fromVertexId === "E" && s.toVertexId === "D") || (s.fromVertexId === "D" && s.toVertexId === "E"))).toBe(true);

    const q37 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"diagonals":true,"sides":{"AB":"15","BD":"17"},"asked":"طول القلم"}]',
      figureId: "test_q37_ef",
      contextPromptArabic: "ABCD مستطيل، فأوجد طول القلم \\overline{EF} (حيث E \\in \\overline{AD}، F \\in \\overline{BC}).",
    });
    expect(q37.figure!.segments.some((s) => (s.fromVertexId === "E" && s.toVertexId === "F") || (s.fromVertexId === "F" && s.toVertexId === "E"))).toBe(true);

    const q39 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"parallelogram","vertices":["A","B","C","D"],"diagonals":true,"intersection":"M","asked":"H منتصف BC"}]',
      figureId: "test_q39_mh",
      contextPromptArabic: "ABCD متوازي أضلاع تقاطع قطراه في M، \\overrightarrow{MH} // \\overrightarrow{AB} ويقطع \\overline{BC} في H، أثبت أن H منتصف BC.",
    });
    expect(q39.figure!.vertices.some((v) => v.id === "H")).toBe(true);
    expect(q39.figure!.segments.some((s) => (s.fromVertexId === "M" && s.toVertexId === "H") || (s.fromVertexId === "H" && s.toVertexId === "M"))).toBe(true);

    const q49 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"parallelogram","vertices":["A","B","C","D"],"diagonals":true,"intersection":"M","asked":"E منتصف AB"}]',
      figureId: "test_q49_cne",
      contextPromptArabic: "ABCD متوازي أضلاع تقاطع قطراه في M، N \\in \\overline{BM} بحيث BN = 2 NM، رسم \\overrightarrow{CN} فقطع \\overline{AB} في E، أثبت أن E منتصف AB.",
    });
    expect(q49.figure!.vertices.some((v) => v.id === "N")).toBe(true);
    expect(q49.figure!.vertices.some((v) => v.id === "E")).toBe(true);
    expect(q49.figure!.segments.some((s) => (s.fromVertexId === "C" && s.toVertexId === "N") || (s.fromVertexId === "N" && s.toVertexId === "C"))).toBe(true);
  });

  it("3. Builds multi-midpoints (Q40, Q44) and attached polygon shapes on regular polygons (Q67, Q68, Q70)", () => {
    const q40 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"parallelogram","vertices":["A","B","C","D"],"diagonals":true,"asked":"AC = 3AG"}]',
      figureId: "test_q40_dual",
      contextPromptArabic: "ABCD متوازي أضلاع فيه F، E منتصفا \\overline{AD}، \\overline{BC} على الترتيب، تقاطع \\overline{BF} مع \\overline{AC} في G، وتقاطع \\overline{DE} مع \\overline{AC} في H، أثبت أن AC = 3 AG.",
    });
    const v40 = new Set(q40.figure!.vertices.map((v) => v.id));
    expect(["F", "E", "G", "H"].every((id) => v40.has(id))).toBe(true);

    const q44 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"general","vertices":["A","B","C","D"],"asked":"KLST متوازي أضلاع"}]',
      figureId: "test_q44_varignon",
      contextPromptArabic: "T, S, L, K منتصفات أضلاع الشكل الرباعي ABCD على الترتيب، أثبت أن الشكل KLST متوازي أضلاع.",
    });
    const v44 = new Set(q44.figure!.vertices.map((v) => v.id));
    expect(["T", "S", "L", "K"].every((id) => v44.has(id))).toBe(true);
    expect(q44.figure!.segments.some((s) => (s.fromVertexId === "K" && s.toVertexId === "L") || (s.fromVertexId === "L" && s.toVertexId === "K"))).toBe(true);

    const q67 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"polygon_regular","sidesCount":6,"vertices":["A","B","C","D","E","F"],"asked":"m(∠G)"}]',
      figureId: "test_q67_hex",
      contextPromptArabic: "ABCDEF سداسي منتظم، C \\in \\overline{HD}، m(\\angle H) = 110°، m(\\angle GBC) = 135°، فما قياس \\angle G؟",
    });
    const v67 = new Set(q67.figure!.vertices.map((v) => v.id));
    expect(v67.has("H") && v67.has("G")).toBe(true);

    const q70 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"polygon_regular","sidesCount":6,"vertices":["A","B","C","D","E","F"],"asked":"m(∠ABH)"}]',
      figureId: "test_q70_hex_para",
      contextPromptArabic: "BCMH متوازي أضلاع، ABCDEF سداسي منتظم، أوجد بالبرهان m(\\angle ABH).",
    });
    const v70 = new Set(q70.figure!.vertices.map((v) => v.id));
    expect(v70.has("M") && v70.has("H")).toBe(true);

    const q68 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"polygon_regular","sidesCount":5,"vertices":["A","B","C","D","G"],"asked":"m(∠FAG)"}]',
      figureId: "test_q68_pent_rhom",
      contextPromptArabic: "ABCDG خماسي منتظم، GDEF معين، أوجد بالبرهان قياس \\angle FAG.",
    });
    const v68 = new Set(q68.figure!.vertices.map((v) => v.id));
    expect(v68.has("E") && v68.has("F")).toBe(true);
  });

  it("4. Heals kite symmetry (Q22) and projects paired_polygons labels cleanly outside each polygon (Q1)", () => {
    const q22 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"geometry_scene","points":{"M":"0,3","L":"6,0","N":"2,5","G":"2,-1"},"polygons":[["M","N","L"],["M","G","L"]],"labels":{"NL":"8 سم","MG":"11 سم"}}]',
      figureId: "test_q22_kite",
      contextPromptArabic: "MN = MG، NL = GL، m(\\angle N) = 100°، برهن أن △NLM ≅ △GLM.",
    });
    expect(q22.figure).toBeDefined();
    const p22 = new Map(q22.figure!.vertices.map((v) => [v.id, v.position]));
    const mn = Math.hypot(p22.get("N")!.x - p22.get("M")!.x, p22.get("N")!.y - p22.get("M")!.y);
    const mg = Math.hypot(p22.get("G")!.x - p22.get("M")!.x, p22.get("G")!.y - p22.get("M")!.y);
    expect(mn).toBeCloseTo(mg, 2);
    expect(q22.figure!.segments.filter((s) => Boolean(s.tickMarks)).length).toBeGreaterThanOrEqual(4);
    expect(q22.figure!.angles.some((a) => a.degreesLabel === "100°")).toBe(true);
    expect(verifyGeometryFigure(q22.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);

    const q1 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"paired_polygons","mode":"congruent","shape":"quadrilateral","quadSubtype":"general","leftVertices":["A","B","C","D"],"rightVertices":["L","M","N","O"],"leftSides":{"AB":"(2x-2) سم","BC":"15 سم"},"rightSides":{"LM":"8 سم","MN":"(3y-6) سم"}}]',
      figureId: "test_q1_paired",
      contextPromptArabic: "إذا كان المضلع ABCD ≅ المضلع LMNO",
    });
    expect(q1.figure).toBeDefined();
    const svg1 = projectGeometryFigureToSVGMarkup(q1.figure!);
    expect(svg1).toContain("<svg");
    expect(svg1).toContain(">B<");
    expect(svg1).toContain(">L<");
  });
});
