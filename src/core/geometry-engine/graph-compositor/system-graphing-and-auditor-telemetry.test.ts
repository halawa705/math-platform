import { describe, expect, it } from "vitest";
import {
  enrichGraphingQuestionWithTableAndSolutionGraph,
  isFunctionGraphingQuestionPrompt,
} from "./function-graphing-solution-synthesizer";
import { isSystemGraphingQuestionPrompt } from "./system-graphing-solution-synthesizer";
import { parseNotebookLMExamQuestionsToIR } from "../../ingestion/notebooklm-exam-questions-parser";
import { auditFinalReviewStagesQuality } from "../../ingestion/review-stages-quality-auditor";

describe("System Graphing (2-Line & Parabola+Line), Implicit Linear, & Auditor Telemetry", () => {
  it("1. synthesizes table & solutionGraphSpec for implicit Ax + By = C graphing prompts", () => {
    const prompt = "مثل المستقيم 2x + 3y = 6 بيانياً.";
    expect(isFunctionGraphingQuestionPrompt(prompt)).toBe(true);
    const res = enrichGraphingQuestionWithTableAndSolutionGraph({ promptText: prompt });
    expect(res).not.toBeNull();
    expect(res?.solutionGraphSpec).toBeDefined();
    expect(res?.solutionGraphSpec?.functions[0]?.a).toBeCloseTo(-2 / 3);
    expect(res?.solutionGraphSpec?.functions[0]?.b).toBeCloseTo(2);
    // خطوة 3 للجدول حتى تكون القيم أعداداً صحيحة
    expect(res?.enrichedSteps[0]).toContain("$0$");
    expect(res?.enrichedSteps[0]).toContain("$2$");
  });

  it("2. synthesizes 2-line system table & multi-curve graph with highlighted intersection (2, 1) without prompt leak", () => {
    const raw = "[1] أوجد بيانياً مجموعة حل المعادلتين: 2x + y = 5 ، x - y = 1";
    expect(isSystemGraphingQuestionPrompt(raw)).toBe(true);
    const parsed = parseNotebookLMExamQuestionsToIR({
      rawText: raw,
      branchId: "algebra",
      unitId: "u1",
      lessonId: "sys1",
      lessonTitleArabic: "حل معادلتين بيانياً",
    });
    expect(parsed.length).toBe(1);
    expect(parsed[0].graphSpec).toBeUndefined();
    expect(parsed[0].promptArabic).not.toContain("|");
    expect(parsed[0].solutionGraphSpec).toBeDefined();
    expect(parsed[0].solutionGraphSpec?.functions.length).toBe(2);
    expect(parsed[0].solutionGraphSpec?.points).toContainEqual({
      x: 2,
      y: 1,
      style: "solid",
      hideCoordinates: false,
    });
    expect(parsed[0].modelSolutionStepsArabic[0]).toContain("$y_1$");
    expect(parsed[0].modelSolutionStepsArabic[0]).toContain("$y_2$");
  });

  it("3. synthesizes quadratic + linear intersection curves & points (-1, -1) and (2, 2)", () => {
    const prompt = "أوجد بيانياً نقطتي تقاطع المنحنى f(x) = x^2 - 2 والمستقيم y = x";
    const res = enrichGraphingQuestionWithTableAndSolutionGraph({ promptText: prompt });
    expect(res).not.toBeNull();
    expect(res?.solutionGraphSpec?.functions.length).toBe(2);
    expect(res?.solutionGraphSpec?.points).toContainEqual({
      x: -1,
      y: -1,
      style: "solid",
      hideCoordinates: false,
    });
    expect(res?.solutionGraphSpec?.points).toContainEqual({
      x: 2,
      y: 2,
      style: "solid",
      hideCoordinates: false,
    });
  });

  it("4. reports autoSynthesizedSolutionGraphCount & infoNoticesAr in quality auditor while preserving status ok", () => {
    const report = auditFinalReviewStagesQuality({
      stage1Raw: "",
      stage2Raw: "1. مثل بيانياً الدالة f(x) = x^2 - 4x + 3\n2. أوجد رأس المنحنى للدالة g(x) = (x - 1)^2.",
      stage3Raw: "1. رأس المنحنى (2, -1)\n2. الرأس (1, 0)",
      expectedMcqCount: 0,
      expectedEssayCount: 2,
      branchId: "algebra",
      branchNameAr: "جبر",
      titleArabic: "مراجعة الوحدة الثانية",
    });
    expect(report.status).toBe("ok");
    expect(report.autoSynthesizedSolutionGraphCount).toBe(1);
    expect(report.infoNoticesAr.length).toBe(1);
    expect(report.infoNoticesAr[0]).toContain("#1");
  });
});
