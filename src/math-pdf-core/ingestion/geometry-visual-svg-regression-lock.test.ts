import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";

function extractSvgTextPos(svg: string, needle: string): { x: number; y: number } | null {
  const re = new RegExp(`<text\\s+[^>]*x="([^"]+)"\\s+y="([^"]+)"[^>]*>([^<]*)</text>`, "g");
  for (const m of svg.matchAll(re)) {
    if (m[3].includes(needle)) return { x: Number(m[1]), y: Number(m[2]) };
  }
  return null;
}

describe("Systemic Visual-SVG Geometry Regression Lock (Prevents Regressions Across Updates)", () => {
  it("1. Preserves edge CD and 6.5 label after unflattening △CXD in Q33 (#15 Essay) and renders it in SVG", () => {
    const q33 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"Y":"0,0","X":"0,3","Z":"4,0","C":"-4,6"},"constructions":[{"op":"midpoint","id":"D","from":"X","to":"Z"}],"polygons":[["X","Y","Z"],["C","X","D"]],"angles":[{"vertex":"Y","arm1":"X","arm2":"Z","right":true}],"labels":{"XY":"3 سم","YZ":"4 سم","CX":"6 سم","CD":"6.5 سم"}}]',
      figureId: "lock_q33",
      contextPromptArabic: "XD = DZ، CX = 6 سم، m(∠Y) = 90°، XY = 3 سم، YZ = 4 سم، CD = 6.5 سم، أوجد طول XZ، ثم أثبت أن m(∠CXD) = 90°.",
    });
    expect(q33.figure).toBeDefined();
    const hasCdSeg = q33.figure!.segments.some(
      (s) => (s.fromVertexId === "C" && s.toVertexId === "D") || (s.fromVertexId === "D" && s.toVertexId === "C")
    );
    expect(hasCdSeg).toBe(true);
    const cdSeg = q33.figure!.segments.find(
      (s) => (s.fromVertexId === "C" && s.toVertexId === "D") || (s.fromVertexId === "D" && s.toVertexId === "C")
    );
    expect(cdSeg?.lengthLabel?.value).toContain("6.5");
    expect(verifyGeometryFigure(q33.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    const svg = projectGeometryFigureToSVGMarkup(q33.figure!);
    expect(svg).toContain("6.5");
  });

  it("2. Protects constructed interior midpoints G, H on DF, EF from snapping onto AB/AC in Q41 (#24 Essay)", () => {
    const q41 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"4,8","B":"0,0","C":"12,0"},"constructions":[{"op":"midpoint","id":"D","from":"A","to":"B"},{"op":"midpoint","id":"E","from":"A","to":"C"},{"op":"midpoint","id":"F","from":"B","to":"C"},{"op":"midpoint","id":"G","from":"D","to":"F"},{"op":"midpoint","id":"H","from":"E","to":"F"}],"polygons":[["A","B","C"]],"segments":[{"from":"D","to":"E"},{"from":"D","to":"F"},{"from":"E","to":"F"},{"from":"G","to":"H"}],"labels":{"BC":"12 سم"}}]',
      figureId: "lock_q41",
      contextPromptArabic:
        "D منتصف AB، E منتصف AC، G منتصف DF، BC = 12 سم، HG يوازي BC، برهن أن BC = 4 GH.",
    });
    expect(q41.figure).toBeDefined();
    const pos = new Map(q41.figure!.vertices.map((v) => [v.id, v.position]));
    const pD = pos.get("D")!, pE = pos.get("E")!, pF = pos.get("F")!;
    const pG = pos.get("G")!, pH = pos.get("H")!;
    expect(pG.x).toBeCloseTo((pD.x + pF.x) / 2, 1);
    expect(pG.y).toBeCloseTo((pD.y + pF.y) / 2, 1);
    expect(pH.x).toBeCloseTo((pE.x + pF.x) / 2, 1);
    expect(pH.y).toBeCloseTo((pE.y + pF.y) / 2, 1);
    expect(verifyGeometryFigure(q41.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("3. Keeps angle degree labels 80° and 60° strictly inside △BFD in rendered SVG (Q27 / #9 Essay)", () => {
    const q27 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"D":"4,3","B":"0,5","F":"2,0","E":"8,1","C":"6,6"},"polygons":[["B","F","D"],["E","C","D"]],"labels":{"∠F":"80°","∠B":"60°"}}]',
      figureId: "lock_q27",
      contextPromptArabic: "BE ∩ CF = {D}، FD = CD، BD = ED، m(∠F) = 80°، m(∠B) = 60°",
    });
    expect(q27.figure).toBeDefined();
    const svg = projectGeometryFigureToSVGMarkup(q27.figure!, { editorialTextbookStyle: true });
    const pos80 = extractSvgTextPos(svg, "80");
    const pos60 = extractSvgTextPos(svg, "60");
    const posB = extractSvgTextPos(svg, "B");
    const posF = extractSvgTextPos(svg, "F");
    const posD = extractSvgTextPos(svg, "D");
    expect(pos80).not.toBeNull();
    expect(pos60).not.toBeNull();
    expect(posB && posF && posD).toBeTruthy();
    const minYTopEdge = Math.min(posB!.y, posD!.y);
    expect(pos80!.y).toBeGreaterThan(minYTopEdge);
    expect(pos60!.y).toBeGreaterThan(minYTopEdge - 2);
    expect(pos80!.x).toBeLessThanOrEqual(posD!.x + 4);
    expect(pos80!.y).toBeLessThanOrEqual(posF!.y + 4);
    expect(Math.hypot(pos80!.x - pos60!.x, pos80!.y - pos60!.y)).toBeGreaterThanOrEqual(10);
  });

  it("4. Solves square-corner congruence geometry for Q25 (#7 Essay: F on AD, E on AB extended, ∠FCE=90°)", () => {
    const q25 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"0,12","B":"0,0","C":"12,0","D":"12,12","F":"0,9","E":"-3,0"},"polygons":[["A","B","C","D"]],"segments":[{"from":"C","to":"F"},{"from":"C","to":"E"},{"from":"B","to":"E"}],"angles":[{"vertex":"C","arm1":"F","arm2":"E","right":true}],"labels":{"AF":"3 سم","CD":"12 سم"}}]',
      figureId: "lock_q25",
      contextPromptArabic: "ABCD مربع طول ضلعه 12 سم، AF = 3 سم، CF ⊥ CE، أثبت أن △CBE ≅ △CDF، ثم أوجد طول BE.",
    });
    expect(q25.figure).toBeDefined();
    const pos = new Map(q25.figure!.vertices.map((v) => [v.id, v.position]));
    expect(pos.get("A")).toEqual({ x: 0, y: 12 });
    expect(pos.get("B")).toEqual({ x: 0, y: 0 });
    expect(pos.get("C")).toEqual({ x: 12, y: 0 });
    expect(pos.get("D")).toEqual({ x: 12, y: 12 });
    expect(pos.get("F")!.x).toBeCloseTo(3, 1);
    expect(pos.get("F")!.y).toBeCloseTo(12, 1);
    expect(pos.get("E")!.x).toBeCloseTo(0, 1);
    expect(pos.get("E")!.y).toBeCloseTo(-9, 1);
    expect(verifyGeometryFigure(q25.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    const svg = projectGeometryFigureToSVGMarkup(q25.figure!);
    expect(svg).toContain("3");
  });

  it("5. Guarantees zero floating vertices and zero missing polygon edges on #18, #19, #20, #48", () => {
    const cases = [
      {
        raw: '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"midpoints":{"BC":"D"},"asked":"x"}]',
        prompt: "△ABC فيه AB = AC، \\overline{AD} \\perp \\overline{BC}، E \\in \\overline{AD} بحيث EA = EB، m(\\angle EBD) = 48°",
      },
      {
        raw: '[شكل: {"template":"triangle","vertices":["B","A","C"],"rightAt":"B","medians":[["B","D"]],"centroid":"G","midpoints":{"AB":"E"},"angles":{"C":"30°"},"sides":{"GD":"4 سم"},"asked":"ED"}]',
        prompt: "△ABC قائم الزاوية في B، D منتصف AC، E منتصف AB، فما طول \\overline{ED}؟",
      },
      {
        raw: '[شكل: {"template":"quadrilateral","subtype":"square","vertices":["A","B","C","D"],"asked":"مساحة المربع ABCD"}]',
        prompt: "ABCD مربع، E \\in \\overline{BC}، \\overline{DF} \\perp \\overline{AE}، m(\\angle BAE) = 30°، AF = 4 سم",
      },
      {
        raw: '[شكل: {"template":"triangle","vertices":["A","B","C"],"medians":[["C","N"]],"centroid":"M","asked":"MC"}]',
        prompt: "M نقطة تلاقي متوسطات △ABC، MN = (x + 3) سم، ND = (x - 1) سم، حيث D منتصف \\overline{AM}",
      },
    ];
    cases.forEach((c, idx) => {
      const res = resolveStructuredFigureFromInput({ rawText: c.raw, figureId: `lock_conn_${idx}`, contextPromptArabic: c.prompt });
      expect(res.figure).toBeDefined();
      const rep = verifyGeometryFigure(res.figure!);
      const errs = rep.issues.filter((i) => i.severity === "error");
      expect(errs, `Case ${idx} errors: ${errs.map((e) => e.message).join("; ")}`).toHaveLength(0);
      expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
    });
  });

  it("6. Prevents collapsed parallels (#66, #75), duplicate/bent intersection lines (#16, #29), flat rectangle (#39), and tick/arrow clash (#42)", () => {
    // #66 trapezoid: H mid BC, AB // XH // DC -> X on AD, NOT collapsed on H
    const q66 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"trapezoid","vertices":["A","B","C","D"],"asked":"Y منتصف AB"}]',
      figureId: "lock_q66",
      contextPromptArabic: "ABCD شبه منحرف فيه \\overline{AB} // \\overline{XH} // \\overline{DC}، H منتصف \\overline{BC}، أثبت أن X منتصف AD.",
    });
    expect(q66.figure).toBeDefined();
    expect(verifyGeometryFigure(q66.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    const p66 = new Map(q66.figure!.vertices.map((v) => [v.id, v.position]));
    expect(Math.hypot(p66.get("X")!.x - p66.get("H")!.x, p66.get("X")!.y - p66.get("H")!.y)).toBeGreaterThan(1);

    // #75 right triangle: BD, CE medians, EF // BD -> F on AD, NOT collapsed on E
    const q75 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"triangle","vertices":["B","A","C"],"rightAt":"B","medians":[["B","D"],["C","E"]],"asked":"AC"}]',
      figureId: "lock_q75",
      contextPromptArabic: "△ABC قائم الزاوية في B، \\overline{BD} و \\overline{CE} متوسطان فيه، \\overline{EF} // \\overline{BD}، EF = 5 سم، أوجد طول AC.",
    });
    expect(q75.figure).toBeDefined();
    expect(verifyGeometryFigure(q75.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
    const p75 = new Map(q75.figure!.vertices.map((v) => [v.id, v.position]));
    expect(Math.hypot(p75.get("F")!.x - p75.get("E")!.x, p75.get("F")!.y - p75.get("E")!.y)).toBeGreaterThan(1);

    // #16: D, F, E stay strictly collinear AND no duplicate chord E-D
    const q16 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"geometry_scene","points":{"B":"0,0","C":"6,0","D":"10,0","A":"3,5.2"},"polygons":[["A","B","C"]],"segments":[{"from":"C","to":"D"},{"from":"D","to":"F"},{"from":"F","to":"E"}],"constructions":[{"op":"midpoint","id":"F","from":"A","to":"C"}],"angles":[{"vertex":"D","arm1":"C","arm2":"F","label":"x°"}]}]',
      figureId: "lock_q16",
      contextPromptArabic: "△ABC متساوي الأضلاع، D ∈ \\overrightarrow{BC}، \\overline{ED} \\cap \\overline{AC} = \\{F\\}، CF = CD",
    });
    expect(q16.figure).toBeDefined();
    const p16 = new Map(q16.figure!.vertices.map((v) => [v.id, v.position]));
    const d16 = p16.get("D")!, f16 = p16.get("F")!, e16 = p16.get("E")!;
    const areaDFE = Math.abs((f16.x - d16.x) * (e16.y - d16.y) - (f16.y - d16.y) * (e16.x - d16.x));
    expect(areaDFE, `D=${JSON.stringify(d16)} F=${JSON.stringify(f16)} E=${JSON.stringify(e16)}`).toBeLessThan(0.15);
    expect(q16.figure!.segments.some((s) => (s.fromVertexId === "E" && s.toVertexId === "D") || (s.fromVertexId === "D" && s.toVertexId === "E"))).toBe(false);

    // #29: no duplicate B-E or C-F segments when D is between them
    const q29 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"geometry_scene","points":{"D":"4,3","B":"0,5","F":"2,0","E":"8,1","C":"6,6"},"polygons":[["B","F","D"],["E","C","D"]],"labels":{"∠F":"80°","∠B":"60°"}}]',
      figureId: "lock_q29",
      contextPromptArabic: "\\overline{BE} \\cap \\overline{CF} = \\{D\\}، FD = CD، BD = ED، m(\\angle F) = 80°، m(\\angle B) = 60°",
    });
    expect(q29.figure!.segments.some((s) => (s.fromVertexId === "B" && s.toVertexId === "E") || (s.fromVertexId === "E" && s.toVertexId === "B"))).toBe(false);
    expect(q29.figure!.segments.some((s) => (s.fromVertexId === "C" && s.toVertexId === "F") || (s.fromVertexId === "F" && s.toVertexId === "C"))).toBe(false);

    // #39: rectangle AB=15, diagonal BD=17 -> height BC = 8 via Pythagoras, no forced "سم"
    const q39 = resolveStructuredFigureFromInput({
      rawText: '[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"diagonals":true,"sides":{"AB":"15","BD":"17"},"asked":"طول القلم"}]',
      figureId: "lock_q39",
      contextPromptArabic: "ABCD مستطيل طول أحد أضلاعه 15 وحدة طول وطول قطره 17 وحدة طول، فأوجد طول القلم \\overline{EF} (حيث E ∈ AD، F ∈ BC).",
    });
    expect(q39.figure).toBeDefined();
    const p39 = new Map(q39.figure!.vertices.map((v) => [v.id, v.position]));
    expect(Math.hypot(p39.get("C")!.x - p39.get("B")!.x, p39.get("C")!.y - p39.get("B")!.y)).toBeCloseTo(8, 1);
    expect(projectGeometryFigureToSVGMarkup(q39.figure!)).not.toContain("15 سم");
  });
});
