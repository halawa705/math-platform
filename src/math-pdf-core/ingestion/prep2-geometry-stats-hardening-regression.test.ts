import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";
import {
  appendDifficultyToDocumentTitle,
  buildCanonicalVaultFileTitle,
  saveDocumentToOvermathDriveVault,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";

describe("Prep 2 Geometry & Statistics Hardening + Difficulty Archive Regression", () => {
  it("1. Renders paired_polygons with shared vertex letters (△ABC ≅ △HAD, △BCD ≅ △BED) cleanly", () => {
    const q2 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"paired_polygons","mode":"congruent","shape":"triangle","leftVertices":["A","B","C"],"rightVertices":["H","A","D"],"leftSides":{"AB":"15 سم","BC":"25 سم"},"rightSides":{"HA":"(y+6) سم","AD":"(5x) سم"}}]',
      figureId: "test_mcq_2",
      contextPromptArabic: "إذا كان △ABC ≅ △HAD، وكان AB = 15 سم، BC = 25 سم",
    });
    expect(q2.figure).toBeDefined();
    const report2 = verifyGeometryFigure(q2.figure!);
    expect(report2.issues.filter((i) => i.severity === "error")).toHaveLength(0);
    expect(q2.diagnosticsAr?.join(" ") ?? "").not.toContain("L_");

    const q3 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"paired_polygons","mode":"congruent","shape":"triangle","leftVertices":["B","C","D"],"rightVertices":["B","E","D"],"leftAngles":{"C":"78°","B":"36°"},"rightAngles":{"D":"x°"}}]',
      figureId: "test_mcq_3",
      contextPromptArabic: "إذا كان △BCD ≅ △BED",
    });
    expect(q3.figure).toBeDefined();
    expect(verifyGeometryFigure(q3.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("2. Renders triangle medians (BE=15, CD=9 and GD=4, GF=3) without dropping figures", () => {
    const essay39 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"triangle","vertices":["A","B","C"],"medians":[["B","E"],["C","D"]],"sides":{"BE":"15 سم","CD":"9 سم"},"asked":"الفترة التي ينتمي إليها BC"}]',
      figureId: "test_essay_39",
      contextPromptArabic: "BE, CD متوسطان في △ABC حيث BE = 15 سم، CD = 9 سم",
    });
    expect(essay39.figure).toBeDefined();
    expect(verifyGeometryFigure(essay39.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);

    const essay30 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"triangle","vertices":["A","B","C"],"medians":[["A","D"],["B","E"],["C","F"]],"centroid":"G","sides":{"AE":"5 سم","CG":"10 سم","GD":"4 سم","GF":"3 سم"},"asked":"مساحة △ABD"}]',
      figureId: "test_essay_30",
      contextPromptArabic: "G نقطة تلاقي متوسطات △ABC",
    });
    expect(essay30.figure).toBeDefined();
    expect(essay30.figure!.vertices.length).toBeGreaterThanOrEqual(6);
  });

  it("3. Recovers missing dangling ray point E in geometry_scene (MCQ #16)", () => {
    const mcq16 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"B":"0,0","C":"6,0","D":"10,0","A":"3,5.2"},"polygons":[["A","B","C"]],"segments":[{"from":"C","to":"D"},{"from":"D","to":"F"},{"from":"F","to":"E"}],"constructions":[{"op":"midpoint","id":"F","from":"A","to":"C"}],"angles":[{"vertex":"D","arm1":"C","arm2":"F","label":"x°"}]}]',
      figureId: "test_mcq_16",
      contextPromptArabic: "△ABC متساوي الأضلاع، D ∈ BC، ED ∩ AC = {F}، CF = CD",
    });
    expect(mcq16.figure).toBeDefined();
    expect(mcq16.figure!.vertices.some((v) => v.id === "E")).toBe(true);
    expect(verifyGeometryFigure(mcq16.figure!).issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("4. Preserves orthogonal square ABCD against auxiliary perpendicular warping (Essay #7)", () => {
    const essay7 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"0,12","B":"0,0","C":"12,0","D":"12,12","F":"0,9","E":"-3,0"},"polygons":[["A","B","C","D"]],"segments":[{"from":"C","to":"F"},{"from":"C","to":"E"},{"from":"B","to":"E"}],"angles":[{"vertex":"C","arm1":"F","arm2":"E","right":true}],"labels":{"AF":"3 سم","CD":"12 سم"}}]',
      figureId: "test_essay_7",
      contextPromptArabic: "ABCD مربع طول ضلعه 12 سم، AF = 3 سم، CF ⊥ CE",
    });
    expect(essay7.figure).toBeDefined();
    const pos = new Map(essay7.figure!.vertices.map((v) => [v.id, v.position]));
    expect(pos.get("A")).toEqual({ x: 0, y: 12 });
    expect(pos.get("B")).toEqual({ x: 0, y: 0 });
    expect(pos.get("C")).toEqual({ x: 12, y: 0 });
    expect(pos.get("D")).toEqual({ x: 12, y: 12 });
  });

  it("5. Suppresses stray unknown '؟' edge labels on proof/perimeter triangles", () => {
    const essay40 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"asked":"AE ينصف ∠DAC"}]',
      figureId: "test_essay_40",
    });
    expect(essay40.figure).toBeDefined();
    expect(essay40.figure!.segments.some((s) => s.lengthLabel?.value === "؟")).toBe(false);

    const essay49 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC","BC"],"asked":"محيط △ABC"}]',
      figureId: "test_essay_49",
    });
    expect(essay49.figure).toBeDefined();
    expect(essay49.figure!.segments.some((s) => s.lengthLabel?.value === "؟")).toBe(false);
  });

  it("6. Auto-enriches missing tick marks, parallel arrows, and bisector arcs from prompt text", () => {
    const essay1 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"0,4","B":"6,0","C":"5,4","D":"1,0"},"constructions":[{"op":"midpoint","id":"E","from":"A","to":"B"}],"polygons":[["A","E","C"],["B","E","D"]],"segments":[{"from":"A","to":"B"},{"from":"C","to":"D"}]}]',
      figureId: "test_essay_1",
      contextPromptArabic: "E منتصف كل من \\overline{AB} و \\overline{CD}",
    });
    expect(essay1.figure).toBeDefined();
    expect(essay1.figure!.segments.filter((s) => Boolean(s.tickMarks)).length).toBeGreaterThanOrEqual(4);

    const essay2 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"0,0","B":"3,2.5","C":"5,0","D":"3,-2.5"},"polygons":[["A","B","C","D"]],"segments":[{"from":"A","to":"C"}],"labels":{"AB":"3.6 سم","CD":"2.4 سم"}}]',
      figureId: "test_essay_2",
      contextPromptArabic: "\\overline{AC} ينصف \\angle BAD، AB = AD = 3.6 سم",
    });
    expect(essay2.figure).toBeDefined();
    expect(essay2.figure!.segments.filter((s) => Boolean(s.tickMarks)).length).toBe(2);
    expect(essay2.figure!.angles.filter((a) => Boolean(a.arcCount)).length).toBe(2);

    const essay47 = resolveStructuredFigureFromInput({
      rawText:
        '[شكل: {"template":"geometry_scene","points":{"A":"1,4","D":"5,4","B":"0,0","C":"6,0","M":"3,2.4"},"polygons":[["A","M","D"],["B","M","C"]]}]',
      figureId: "test_essay_47",
      contextPromptArabic: "\\overline{AD} // \\overline{BC}، MB = MC",
    });
    expect(essay47.figure).toBeDefined();
    expect(essay47.figure!.segments.filter((s) => Boolean(s.tickMarks)).length).toBe(2);
  });

  it("7. Extracts [شكل: {...}] from Stage 3 and Exam solutions into SVG and strips raw JSON/backticks", () => {
    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: "",
      stage2Raw:
        "#1 الجدول التالي يوضح الأجر اليومي لـ 60 عاملاً:\nأكمل الجدول ثم كوّن المتجمع الصاعد ومثله بيانياً.\n#2 كوّن الجدول التكراري ذا المجموعات.",
      stage3Raw: [
        "حل السؤال #1:",
        "خطوات الحل: - التكرار الناقص للمجموعة `120-` = 11 | - [شكل: {\"template\":\"frequency_polygon\",\"mode\":\"ogive_asc\",\"labels\":\"100-,110-,120-,130-,140-,150-\",\"values\":\"9,12,11,13,8,7\"}]",
        "الناتج النهائي: التكرار الناقص = 11",
        "حل السؤال #2:",
        "خطوات الحل: - [شكل: {\"template\":\"frequency_table\",\"headers\":[\"المجموعات\",\"التكرار\"],\"rows\":[[\"30-\",7],[\"35-\",10]]}]",
        "الناتج النهائي: 43 طالباً",
      ].join("\n"),
      branchId: "statistics_probability",
      branchNameAr: "الإحصاء والاحتمال",
      titleArabic: "مراجعة إحصاء 2ع",
      gradeId: "prep-2",
    });
    expect(items).toHaveLength(2);
    expect(items[0].solutionStepsAr?.join(" ")).not.toContain("[شكل:");
    expect(items[0].solutionStepsAr?.join(" ")).not.toContain("`");
    expect(items[0].solutionRawSvgMarkup).toContain("<svg");
    expect(items[1].solutionStepsAr?.join(" ")).not.toContain("[شكل:");
    expect(items[1].solutionRawSvgMarkup).toContain("<svg");

    const irExam = parseNotebookLMExamQuestionsToIR({
      rawText:
        "#1 مثّل جدولاً تكرارياً.\nخطوات الحل: - الفئة `20-` تكرارها 5 | - [شكل: {\"template\":\"frequency_table\",\"headers\":[\"الفئة\",\"التكرار\"],\"rows\":[[\"20-\",5]]}]\nالناتج النهائي: `20-`",
      branchId: "statistics_probability",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "الإحصاء",
    });
    expect(irExam[0].modelSolutionStepsArabic.join(" ")).not.toContain("[شكل:");
    expect(irExam[0].modelSolutionStepsArabic.join(" ")).not.toContain("`");
    expect(irExam[0].solutionRawSvgMarkup).toContain("<svg");
  });

  it("8. Appends difficulty level cleanly to PDF titles and preserves separate Vault records per difficulty", () => {
    const tagged = appendDifficultyToDocumentTitle("مراجعة ليلة الامتحان 2ع", "hard");
    expect(tagged).toBe("مراجعة ليلة الامتحان 2ع — [مستوى: صعب]");
    expect(appendDifficultyToDocumentTitle(tagged, "hard")).toBe(tagged);

    const canonical = buildCanonicalVaultFileTitle("مراجعة ليلة الامتحان 2ع", "الوحدة الرابعة", "gifted");
    expect(canonical).toContain("الوحدة الرابعة");
    expect(canonical).toContain("مستوى: فائقين");

    const easyRec = saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة هندسة 2ع",
      docKind: "final_review",
      branchAr: "الهندسة المستوية",
      gradeAr: "الصف الثاني الإعدادي",
      termNumber: 1,
      difficultyLevel: "easy",
      pagesCount: 4,
      fontUsed: "Cairo 13pt",
    });
    const hardRec = saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة هندسة 2ع",
      docKind: "final_review",
      branchAr: "الهندسة المستوية",
      gradeAr: "الصف الثاني الإعدادي",
      termNumber: 1,
      difficultyLevel: "hard",
      pagesCount: 6,
      fontUsed: "Cairo 13pt",
    });
    expect(easyRec.difficultyLevel).toBe("easy");
    expect(hardRec.difficultyLevel).toBe("hard");
    expect(easyRec.id).not.toBe(hardRec.id);
  });
});
