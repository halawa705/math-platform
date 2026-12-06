import { describe, expect, it } from "vitest";
import { isSpecialAnglesTrigRule } from "@math-pdf-core/pdf-layout-engine/trig-special-angles-pedagogical-table";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { cleanStudentFacingMathPromptSSOT } from "@math-pdf-core/ingestion/notebooklm-citation-latex-sanitizer";

describe("Trig Special Angles Pedagogical Table & Rules", () => {
  it("detects special angles rule text in both Arabic and English numerals", () => {
    // English numerals
    expect(
      isSpecialAnglesTrigRule(
        "النسب المثلثية للزوايا الخاصة 30° و 60°: sin 30 = 1/2, cos 60 = 1/2, tan 60 = sqrt(3)"
      )
    ).toBe(true);

    // Arabic numerals with Arabic function names
    expect(
      isSpecialAnglesTrigRule(
        "النسب المثلثية للزوايا الخاصة ٣٠° و ٦٠°: جا ٣٠ = ١/٢، جتا ٦٠ = ١/٢، ظا ٦٠ = جذر ٣"
      )
    ).toBe(true);

    // Missing angle 60
    expect(isSpecialAnglesTrigRule("جا 30 = 1/2")).toBe(false);

    // Missing trig function
    expect(isSpecialAnglesTrigRule("الزوايا 30 و 60")).toBe(false);

    // Undefined or empty
    expect(isSpecialAnglesTrigRule(undefined)).toBe(false);
    expect(isSpecialAnglesTrigRule("")).toBe(false);
  });

  it("checks geometry matcher decisions and prompt cleaning for Idea 8 drills", () => {
    const rawDrill1 =
      "- **** [رسم هندسي: مثلثان DBC و ABD مشتركان في الضلع BD ; m(∠C) = 90° ; m(∠CBD) = 60° ; DC = 6√3 سم ; m(∠ADB) = 90° ; m(∠A) = 45° ; المطلوب: طول AB]. | معرف السؤال: practice-08-01";
    const rawDrill3 =
      "- **** [رسم هندسي: ABCD شبه منحرف فيه AB = AD = DC = 10 سم ; BC = 22 سم ; AD // BC ; المطلوب: قياس ∠C لأقرب دقيقة، ومساحة شبه المنحرف ABCD]. | معرف السؤال: practice-08-03";
    const rawDrill4 =
      "- **** [رسم هندسي: ABCD مستطيل فيه AB = 15 سم ; AC = 25 سم ; المطلوب: m(∠ACB) بالدرجات والدقائق والثواني، ومساحة المستطيل]. | معرف السؤال: practice-08-04";

    // 1. Verify cleanStudentFacingMathPromptSSOT extracts natural question text instead of empty string
    const cleanedPrompt1 = cleanStudentFacingMathPromptSSOT(rawDrill1);
    expect(cleanedPrompt1).toContain("في الشكل المقابل");
    expect(cleanedPrompt1).toContain("مثلثان DBC و ABD");
    expect(cleanedPrompt1).toContain("المطلوب: طول AB");

    const cleanedPrompt3 = cleanStudentFacingMathPromptSSOT(rawDrill3);
    expect(cleanedPrompt3).toContain("في الشكل المقابل");
    expect(cleanedPrompt3).toContain("ABCD شبه منحرف");

    const cleanedPrompt4 = cleanStudentFacingMathPromptSSOT(rawDrill4);
    expect(cleanedPrompt4).toContain("في الشكل المقابل");
    expect(cleanedPrompt4).toContain("ABCD مستطيل");

    const d1 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"C":[0,0],"B":[3,0],"D":[0,5.196],"A":[-5.196,2.196]},"segments":[{"from":"B","to":"D"},{"from":"D","to":"C","label":"6√3"},{"from":"B","to":"C"},{"from":"A","to":"D"},{"from":"A","to":"B","label":"؟"}],"angles":[{"vertex":"C","arm1":"B","arm2":"D","right":true},{"vertex":"D","arm1":"A","arm2":"B","right":true}],"polygons":[["B","D","C"],["B","A","D"]]}]`,
      figureId: "t1",
    });
    const d2 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[6,8],"D":[16,8],"B":[0,0],"C":[22,0]},"segments":[{"from":"A","to":"B","label":"10"},{"from":"A","to":"D","label":"10"},{"from":"D","to":"C","label":"10"},{"from":"B","to":"C","label":"22"}],"polygons":[["A","D","C","B"]]}]`,
      figureId: "t2",
    });
    const d3 = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"sides":{"AB":"15","BC":"20"},"diagonals":true}]`,
      figureId: "t3",
    });

    expect(d1.figure).toBeDefined();
    expect(d2.figure).toBeDefined();
    expect(d3.figure).toBeDefined();
    expect(d3.diagnosticsAr ?? []).toHaveLength(0);
  });
});

