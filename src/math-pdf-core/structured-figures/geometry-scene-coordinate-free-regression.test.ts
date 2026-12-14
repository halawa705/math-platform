/**
 * @file geometry-scene-coordinate-free-regression.test.ts
 * @description اختبارات شاملة لإلغاء طلب الإحداثيات الخام من NotebookLM في المشاهد الهندسية المركّبة (`geometry_scene`):
 * تختبر `base` + `polygons` + `constructions` + استرجاع الخطوط المتقاطعة وحزم الأشعة + التوافق الرجعي مع `points`
 * + خلو البرومبتات وملف المرجع من طلب إحداثيات في `geometry_scene`.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { buildPrepStageFigurePromptGuidance } from "../prompts/geometry-prompt-guidance-prep";
import { buildNotebookLMFigureSchemaReferenceMarkdown } from "../prompts/notebooklm-figure-schema-reference-generator";

function pt(fig: NonNullable<ReturnType<typeof resolveStructuredFigureFromInput>["figure"]>, id: string) {
  const v = fig.vertices.find((x) => x.id === id);
  expect(v, `Missing vertex ${id}`).toBeDefined();
  return v!.position;
}

describe("Coordinate-Free geometry_scene Engine & Prompts", () => {
  it("1. builds Euclid right triangle + foot_perpendicular + midpoint from base WITHOUT any raw points", () => {
    const tag = `[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"}},"constructions":[{"op":"foot_perpendicular","id":"D","from":"B","line":["A","C"]},{"op":"midpoint","id":"E","from":"B","to":"C"}],"segments":[{"from":"B","to":"D","label":"؟"}],"angles":[{"vertex":"D","arm1":"B","arm2":"C","right":true}]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: "cf_euclid" });
    expect(res.diagnosticsAr?.filter((d) => !d.startsWith("تحذير تخطيطي:")) ?? []).toEqual([]);
    expect(res.figure).toBeDefined();

    const pA = pt(res.figure!, "A");
    const pB = pt(res.figure!, "B");
    const pC = pt(res.figure!, "C");
    const pD = pt(res.figure!, "D");
    const pE = pt(res.figure!, "E");

    // التعامد عند B وعند مسقط العمود D على AC
    const dotB = (pA.x - pB.x) * (pC.x - pB.x) + (pA.y - pB.y) * (pC.y - pB.y);
    const dotD = (pB.x - pD.x) * (pC.x - pD.x) + (pB.y - pD.y) * (pC.y - pD.y);
    expect(Math.abs(dotB)).toBeLessThan(1e-2);
    expect(Math.abs(dotD)).toBeLessThan(1e-2);
    expect(pE.x).toBeCloseTo((pB.x + pC.x) / 2, 2);
    expect(pE.y).toBeCloseTo((pB.y + pC.y) / 2, 2);

    const svg = projectGeometryFigureToSVGMarkup(res.figure!);
    expect(svg).toContain("<svg");
  });

  it("2. builds square/rectangle base with midpoint and perpendicular construction WITHOUT any raw points", () => {
    const tag = `[شكل: {"template":"geometry_scene","base":{"shape":"square","vertices":["A","B","C","D"]},"constructions":[{"op":"midpoint","id":"E","from":"A","to":"B"},{"op":"foot_perpendicular","id":"F","from":"E","lineA":"A","lineB":"C"}],"segments":[{"from":"A","to":"C"},{"from":"E","to":"F"}]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: "cf_sq" });
    expect(res.figure).toBeDefined();
    expect(pt(res.figure!, "E").x).toBeCloseTo((pt(res.figure!, "A").x + pt(res.figure!, "B").x) / 2, 2);
    expect(pt(res.figure!, "F")).toBeDefined();
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
  });

  it("3. places two edge-sharing triangles non-overlapping from polygons alone WITHOUT points or base", () => {
    const tag = `[شكل: {"template":"geometry_scene","polygons":[["A","B","C"],["A","C","D"]],"equal_sides":[["AB","AD"],["BC","DC"]],"angles":[{"vertex":"B","arm1":"A","arm2":"C","label":"70°"}]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: "cf_2tri" });
    expect(res.figure).toBeDefined();
    const pB = pt(res.figure!, "B");
    const pD = pt(res.figure!, "D");
    // B و D يجب ألا ينطبقا على نفس المكان (على جهتين متقابلتين من الضلع المشترك AC)
    expect(Math.hypot(pB.x - pD.x, pB.y - pD.y)).toBeGreaterThan(2);
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
  });

  it("4. attaches triangle to square cleanly from polygons alone WITHOUT points or base", () => {
    const tag = `[شكل: {"template":"geometry_scene","polygons":[["A","B","C","D"],["C","D","E"]] ,"rightAngles":["A","B"]}]`;
    const res = resolveStructuredFigureFromInput({
      rawText: tag,
      figureId: "cf_sq_tri",
      contextPromptArabic: "في الشكل المقابل ABCD مربع والمثلث CDE متساوي الأضلاع.",
    });
    expect(res.figure).toBeDefined();
    const pA = pt(res.figure!, "A");
    const pC = pt(res.figure!, "C");
    const pD = pt(res.figure!, "D");
    const pE = pt(res.figure!, "E");
    // E خارج المربع بعيداً عن A
    expect(Math.hypot(pE.x - pA.x, pE.y - pA.y)).toBeGreaterThan(Math.hypot(pC.x - pD.x, pC.y - pD.y));
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
  });

  it("5. builds bowtie triangles sharing one vertex from polygons alone WITHOUT points or base", () => {
    const tag = `[شكل: {"template":"geometry_scene","polygons":[["A","B","M"],["C","D","M"]] ,"parallel":[["A","B"],["C","D"]]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: "cf_bowtie" });
    expect(res.figure).toBeDefined();
    const pA = pt(res.figure!, "A");
    const pM = pt(res.figure!, "M");
    const pC = pt(res.figure!, "C");
    // A و C في جهتين متقابلتين من M
    expect((pA.x - pM.x) * (pC.x - pM.x) + (pA.y - pM.y) * (pC.y - pM.y)).toBeLessThan(0);
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
  });

  it("6. builds circle base + tangent_points construction WITHOUT any raw points", () => {
    const tag = `[شكل: {"template":"geometry_scene","base":{"shape":"circle","center":"M","radius":4,"pointsOnCircle":["A","B"]},"constructions":[{"op":"tangent_points","ids":["T1","T2"],"from":"P","center":"M","radius":4}],"segments":[{"from":"P","to":"T1"},{"from":"P","to":"T2"},{"from":"M","to":"P"}]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: "cf_circ" });
    expect(res.figure).toBeDefined();
    expect(res.figure?.circles?.length).toBe(1);
    const pM = pt(res.figure!, "M");
    const pT1 = pt(res.figure!, "T1");
    expect(Math.hypot(pT1.x - pM.x, pT1.y - pM.y)).toBeCloseTo(4, 2);
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<circle");
  });

  it("7. builds intersecting lines / ray fan from segments + angles alone WITHOUT points key", () => {
    const tag = `[شكل: {"template":"geometry_scene","segments":[{"from":"M","to":"A","ray":true},{"from":"M","to":"B","ray":true},{"from":"M","to":"C","ray":true},{"from":"M","to":"D","ray":true}],"angles":[{"vertex":"M","arm1":"A","arm2":"D","right":true},{"vertex":"M","arm1":"A","arm2":"B","label":"130°"},{"vertex":"M","arm1":"B","arm2":"C","label":"100°"}]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: "cf_fan" });
    expect(res.figure).toBeDefined();
    expect(res.figure!.vertices.length).toBeGreaterThanOrEqual(5);
    expect(projectGeometryFigureToSVGMarkup(res.figure!)).toContain("<svg");
  });

  it("8. supports construction aliases (ratio_on_segment and perp_offset) and keeps legacy points intact", () => {
    const aliasTag = `[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","C"],"rightAt":"B"},"constructions":[{"op":"ratio_on_segment","id":"K","from":"A","to":"C","ratio":0.5},{"op":"perp_offset","id":"P","from":"A","alongA":"A","alongB":"C","distance":3}],"segments":[{"from":"A","to":"P"},{"from":"B","to":"K"}]}]`;
    const resAlias = resolveStructuredFigureFromInput({ rawText: aliasTag, figureId: "cf_alias" });
    expect(resAlias.figure).toBeDefined();
    expect(pt(resAlias.figure!, "K")).toBeDefined();
    expect(pt(resAlias.figure!, "P")).toBeDefined();

    const legacyTag = `[شكل: {"template":"geometry_scene","points":{"A":[0,0],"B":[6,0],"C":[2,4]},"polygons":[["A","B","C"]]}]`;
    const resLegacy = resolveStructuredFigureFromInput({ rawText: legacyTag, figureId: "cf_legacy" });
    expect(pt(resLegacy.figure!, "A")).toEqual({ x: 0, y: 0 });
    expect(pt(resLegacy.figure!, "B")).toEqual({ x: 6, y: 0 });
    expect(pt(resLegacy.figure!, "C")).toEqual({ x: 2, y: 4 });
  });

  it("9. NotebookLM prep prompt and schema reference strictly avoid asking for raw coordinates in geometry_scene", () => {
    const prepGuidance = buildPrepStageFigurePromptGuidance("english");
    expect(prepGuidance).toContain("بلا إحداثيات");
    expect(prepGuidance).not.toContain('"A":"-3,0"');
    expect(prepGuidance.length).toBeLessThanOrEqual(575);

    const schemaDoc = buildNotebookLMFigureSchemaReferenceMarkdown();
    expect(schemaDoc).not.toContain('"A":"0,5"');
    expect(schemaDoc).toContain('"base"');
    expect(schemaDoc).toContain("لا تكتب أو تخمّن إحداثيات");
  });
});
