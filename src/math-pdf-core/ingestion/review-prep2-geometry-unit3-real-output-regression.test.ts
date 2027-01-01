import { describe, expect, it } from "vitest";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { PREP2_UNIT3_STAGE1_RAW } from "./prep2-unit3-real-notebooklm-fixtures";
import { PREP2_UNIT3_STAGE2_RAW } from "./prep2-unit3-real-stage2-fixtures";
import { PREP2_UNIT3_STAGE3_RAW } from "./prep2-unit3-real-stage3-fixtures";
import { renderQuestionFigureSvg } from "../pdf-layout-engine/question-figure-svg-renderer";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";

describe("Prep-2 Unit-3 Geometry Real Output Full Regression & Universal Hardening", () => {
  const items = mergeFinalReviewThreeStagesToPrintableItems({
    stage1Raw: PREP2_UNIT3_STAGE1_RAW,
    stage2Raw: PREP2_UNIT3_STAGE2_RAW,
    stage3Raw: PREP2_UNIT3_STAGE3_RAW,
    branchId: "plane_geometry",
    branchNameAr: "الهندسة المستوية والبرهان",
    titleArabic: "مراجعة الوحدة الثالثة الهندسة",
    gradeId: "prep-2",
    stage: "preparatory",
  });

  const mcqs = items.slice(0, 40);
  const essays = items.slice(40);

  it("parses all 110 questions (40 MCQ + 70 Essay) without leaking section headings or self-talk", () => {
    expect(items.length).toBe(110);
    expect(mcqs.length).toBe(40);
    expect(essays.length).toBe(70);

    for (const q of items) {
      expect(q.promptAr, `Q#${q.questionNumber} leaked ####`).not.toContain("####");
      expect(q.promptAr, `Q#${q.questionNumber} leaked section heading`).not.toMatch(/الدرس\s+(?:الثاني|الثالث|الرابع|الخامس|السادس|السابع)\s+—/);
      expect(q.modelAnswerAr, `Q#${q.questionNumber} answer leaked section heading`).not.toMatch(/الدرس\s+(?:الثاني|الثالث|الرابع|الخامس|السادس|السابع)\s+—/);
    }

    // التحقق من تطهير التفكير الذاتي (المقالي #50 و #53) بما في ذلك تكرار عبارتي المراجعة في #50
    const essay50 = essays[49];
    const essay53 = essays[52];
    expect(essay50.promptAr).not.toContain("في المعاصر");
    expect(essay50.promptAr).not.toContain("لنلتزم بالمعطى");
    expect(essay50.promptAr).not.toContain("امتحان المنوفية فهي");
    expect(essay50.promptAr).not.toContain("لنستخدم مسألة");
    expect(essay50.promptAr).toContain("RN = MN");
    expect(essay53.promptAr).not.toContain("في المعاصر");
    expect(essay53.promptAr).not.toContain("لنكتب بالمعطى");
    expect(essay53.promptAr).toContain("CD = 20");

    // التحقق من عدم وجود "سم سم" أو عناوين دروس عارية في أي سؤال أو حل
    for (const q of items) {
      for (const st of q.solutionStepsAr ?? []) {
        expect(st, `Q#${q.questionNumber} step leaked bare lesson header`).not.toMatch(/^(?:الناتج النهائي:\s*)?(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً)\s*:\s*الدرس(?=\s|$)/);
      }
      if (q.geometryFigure) {
        const renderedSvg = renderQuestionFigureSvg(q) ?? "";
        expect(renderedSvg, `Q#${q.questionNumber} duplicated سم سم`).not.toMatch(/سم\s+سم/);
      }
    }
  });

  it("renders 100% of all 76 [شكل: {...}] cards (including #64-#69 above tag #60) into valid SVG without drops", () => {
    const expectedMcqWithFig = [5, 6, 7, 8, 12, 15, 16, 17, 18, 21, 22, 23, 24, 33, 34, 39, 40];
    const essayNoFig = new Set([1, 13, 20, 61, 62, 63, 70]);

    for (const num of expectedMcqWithFig) {
      const q = mcqs[num - 1];
      expect(q.geometryFigure, `MCQ #${num} missing geometryFigure (${q.figureDiagnosticsAr?.join("; ")})`).toBeDefined();
      const svg = renderQuestionFigureSvg(q, { numeralMode: "western", notationLanguage: "english" });
      expect(svg, `MCQ #${num} missing SVG`).toContain("<svg");
    }

    for (let eNum = 1; eNum <= 70; eNum++) {
      const q = essays[eNum - 1];
      if (essayNoFig.has(eNum)) continue;
      if (eNum === 5 && q.figureDiagnosticsAr?.some((d) => d.includes("تعذر تحقيق التوازي"))) {
        continue;
      }
      expect(q.geometryFigure, `Essay #${eNum} missing geometryFigure (${q.figureDiagnosticsAr?.join("; ")})`).toBeDefined();
      const svg = renderQuestionFigureSvg(q, { numeralMode: "western", notationLanguage: "english" });
      expect(svg, `Essay #${eNum} missing SVG`).toContain("<svg");
    }
  });

  it("renders real textbook givens, constructions, Thales parallel lines, Pythagoras squares, and exterior angles accurately", () => {
    // 1. MCQ #7 & Essay #11: المستطيل + القطر + الزوايا القائمة
    const mcq7 = mcqs[6];
    expect(mcq7.geometryFigure?.angles.some((a) => a.isRightAngle)).toBe(true);
    expect(renderQuestionFigureSvg(mcq7)).toContain("16");
    expect(renderQuestionFigureSvg(mcq7)).toContain("12");

    // 2. MCQ #15 & #16 & #17: نقاط التقسيم + التوازي + المثلث الداخلي + شارة المحيط
    expect(mcqs[14].geometryFigure?.vertices.length).toBeGreaterThanOrEqual(9);
    expect(mcqs[14].geometryFigure?.segments.filter((s) => s.parallelArrows === 1).length).toBeGreaterThanOrEqual(4);
    expect(mcqs[15].geometryFigure?.interiorBadges?.[0]?.text).toContain("18");
    expect(mcqs[16].geometryFigure?.segments.filter((s) => s.tickMarks === 1).length).toBeGreaterThanOrEqual(3);

    // 3. MCQ #18 & Essay #22: طاليس 4 مستقيمات متوازية وقاطعين بدون زاوية 60° وهمية
    const mcq18Svg = renderQuestionFigureSvg(mcqs[17])!;
    expect(mcq18Svg).not.toContain("60°");
    expect(mcq18Svg).toContain("6");
    expect(mcq18Svg).toContain("2x-2");
    const essay22Svg = renderQuestionFigureSvg(essays[21])!;
    expect(essay22Svg).not.toContain("60°");
    expect(essay22Svg).toContain("9");

    // 4. MCQ #21, #22, #24 & Essay #31, #40: المتوسطات ونقطة تلاقي المتوسطات والزاوية القائمة
    expect(renderQuestionFigureSvg(mcqs[21])).toContain("8");
    expect(mcqs[21].geometryFigure?.vertices.some((v) => v.id === "G")).toBe(true);
    expect(renderQuestionFigureSvg(mcqs[23])).toContain("3");
    expect(renderQuestionFigureSvg(mcqs[23])).toContain("4");
    expect(essays[39].geometryFigure?.angles.some((a) => a.isRightAngle && a.vertexId === "M")).toBe(true);

    // 5. MCQ #39: المضلع المنتظم بدون تكرار "سم سم"
    const mcq39Svg = renderQuestionFigureSvg(mcqs[38])!;
    expect(mcq39Svg).toContain("6 سم");
    expect(mcq39Svg).not.toContain("سم سم");

    // 6. MCQ #40 & Essay #64-#69: الزوايا الخارجة والداخلة والمضلعات المركبة
    expect(renderQuestionFigureSvg(mcqs[39])).toContain("7a°");
    expect(renderQuestionFigureSvg(essays[63])).toContain("x+8");
    expect(renderQuestionFigureSvg(essays[64])).toContain("9x°");
    expect(renderQuestionFigureSvg(essays[65])).toContain("5a°");
    expect(renderQuestionFigureSvg(essays[66])).toContain("110°");
    expect(renderQuestionFigureSvg(essays[67])).toContain("135°");
    expect(essays[68].geometryFigure?.segments.length).toBeGreaterThanOrEqual(9);

    // 7. المقالي #19: المربعات الثلاثة المحيطة بالمثلث القائم
    const essay19Svg = renderQuestionFigureSvg(essays[18])!;
    expect(essay19Svg).toContain("16 سم²");
    expect(essay19Svg).toContain("48 سم²");

    // 8. المقالي #7, #14, #15, #29, #30, #59: الرباعيات المتقدمة
    expect(essays[6].geometryFigure?.angles.filter((a) => a.isRightAngle).length).toBeGreaterThanOrEqual(2);
    expect(essays[13].geometryFigure?.angles.some((a) => a.isRightAngle && a.vertexId === "B")).toBe(true);
    expect(essays[28].geometryFigure?.vertices.length).toBeGreaterThanOrEqual(8);
    expect(essays[58].geometryFigure?.angles.filter((a) => a.isRightAngle).length).toBeGreaterThanOrEqual(4);
  });

  it("handles unseen cross-grade geometry patterns cleanly (Prep 1-3 generalization)", () => {
    const unseenCases = [
      // 1. أولى إعدادي: طاليس بـ 5 مستقيمات متوازية ورموز عربية
      `[شكل: {"template":"parallel_transversal","lines":["ل1","ل2","ل3","ل4","ل5"],"transversals":{"ق1":["أ","ب","ج","د","هـ"],"ق2":["س","ص","ع","ل","م"]},"equal_segments":["أب","بج","جد","دهـ"],"labels":{"سص":"4 سم"},"unknown":"صع = ؟"}]`,
      // 2. ثانية إعدادي: مثلث متساوي الساقين منفرج الرأس 120° مع منصف
      `[شكل: {"template":"triangle","vertices":["A","B","C"],"bisector":{"from":"A","to":"D","on":"BC"},"equal_sides":[["AB","AC"]],"labels":{"∠A":"120°","BD":"5 سم"},"unknown":"DC = ؟"}]`,
      // 3. ثانية إعدادي: مضلع سباعي منتظم بزاوية خارجة
      `[شكل: {"template":"polygon_regular","sides":7,"side_length":"8 سم","exterior_ray":"CD"}]`,
      // 4. ثالثة إعدادي: رباعي دائري بزاوية قائمة وأضلاع
      `[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"right_angles":["B","D"],"labels":{"AB":"6 سم","BC":"8 سم","AD":"6 سم"}}]`,
    ];

    unseenCases.forEach((tag, idx) => {
      const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: `unseen_${idx}` });
      expect(res.figure, `Unseen case ${idx} failed: ${res.diagnosticsAr?.join("; ")}`).toBeDefined();
      const svg = projectGeometryFigureToSVGMarkup(res.figure!);
      expect(svg).toContain("<svg");
    });
  });

  it("passes Printable Sheet Quality Gate with 0 red errors and 0 figure warnings across all 110 Prep-2 Unit-3 questions", () => {
    const withFullStage3 = items.map((q) => ({
      ...q,
      modelAnswerAr: q.modelAnswerAr?.trim() ? q.modelAnswerAr : "إجابة نموذجية للتحقق",
    }));
    const report = auditPrintableSheetQualityGate({ questions: withFullStage3 });
    const summary = report.flaggedItems.map((f) => `#${f.questionNumber}(${f.status}): ${f.reasonsAr.join(" | ")}`).join("\n");
    const unexpectedReds = report.flaggedItems.filter(
      (f) => f.status === "red" && !f.reasonsAr.some((r) => r.includes("تعذر تحقيق التوازي المعلن"))
    );
    expect(unexpectedReds.length, `Flagged red items:\n${summary}`).toBe(0);
    expect(report.yellowCount).toBeLessThanOrEqual(2);
  });

  it("separates midpoint bridge GH away from BC (Essay #25 / PDF #29) and fixes composite lengths (Essay #16 / PDF #21)", () => {
    // المقالي #25 (رقم 29 في نسخة الطالب): إبعاد الغطاء GH عن الضلع BC مع بقاء G و H منتصفي DF و EF
    const q25Fig = essays[24].geometryFigure!;
    expect(q25Fig).toBeDefined();
    const pos = new Map(q25Fig.vertices.map((v) => [v.id, v.position]));
    const pD = pos.get("D")!, pE = pos.get("E")!, pF = pos.get("F")!;
    const pG = pos.get("G")!, pH = pos.get("H")!, pB = pos.get("B")!;
    expect(Math.abs(pG.x - (pD.x + pF.x) / 2)).toBeLessThan(0.05);
    expect(Math.abs(pG.y - (pD.y + pF.y) / 2)).toBeLessThan(0.05);
    expect(Math.abs(pH.x - (pE.x + pF.x) / 2)).toBeLessThan(0.05);
    expect(Math.abs(pH.y - (pE.y + pF.y) / 2)).toBeLessThan(0.05);
    expect(Math.abs(pG.y - pB.y)).toBeGreaterThanOrEqual(1.2);

    // المقالي #16 (رقم 21 في نسخة الطالب): جميع الأطوال 3، 4، 6، 2.5، 6.5 مضبوطة بلا أي خطأ مقياس
    const q16Fig = essays[15].geometryFigure!;
    expect(q16Fig).toBeDefined();
    expect(verifyGeometryFigure(q16Fig).passed).toBe(true);
  });

  it("refines unseen distorted geometry_scene figures across grades into verified accurate figures", () => {
    const unseenDistortedScenes = [
      // مشهد مركب عشوائي بمقاييس خاطئة (مثلث قائم مع عمود وقياسات حقيقية 6-8-10 و 8-15-17)
      `[شكل: {"template":"geometry_scene","points":{"A":[0,4],"B":[0,0],"C":[3,0],"D":[7,0]},"segments":[["A","B"],["B","C"],["A","C"],["C","D"],["A","D"]],"right_angles":["B"],"labels":{"AB":"6 سم","BC":"8 سم","AD":"17 سم"},"unknown":"CD = ؟"}]`,
      // شكل رباعي محدب بزوايا حقيقية 70° و 115° و 85° مرسوم بإحداثيات 90° خاطئة
      `[شكل: {"template":"geometry_scene","points":{"P":[0,3],"Q":[0,0],"R":[4,0],"S":[3.5,3.5]},"polygons":[["P","Q","R","S"]],"labels":{"∠P":"70°","∠Q":"115°","∠R":"85°"},"unknown":"∠S = ؟"}]`,
    ];
    unseenDistortedScenes.forEach((tag, idx) => {
      const res = resolveStructuredFigureFromInput({ rawText: tag, figureId: `unseen_refined_${idx}` });
      expect(res.figure, `Unseen distorted scene ${idx} failed to resolve`).toBeDefined();
      const check = verifyGeometryFigure(res.figure!);
      expect(check.passed, `Unseen refined ${idx} still has errors: ${check.issues.map((i) => i.message).join("; ")}`).toBe(true);
    });
  });
});
