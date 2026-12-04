/**
 * @file printable-sheet-quality-gate-auditor.test.ts
 * @description اختبارات بوابة فحص الجودة الرياضية والبصرية قبل الطباعة (`auditPrintableSheetQualityGate`).
 */

import { describe, expect, it } from "vitest";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { auditPrintableSheetQualityGate } from "./printable-sheet-quality-gate-auditor";

function makeBaseMcq(overrides: Partial<PrintableMathQuestionItem> = {}): PrintableMathQuestionItem {
  return {
    id: "q_1",
    questionNumber: 1,
    kind: "mcq",
    branchBadgeAr: "الجبر",
    marks: 1,
    promptAr: "إذا كان $x + 2 = 5$، فإن $x = ...$",
    mcqChoicesAr: ["$3$", "$4$", "$5$", "$7$"],
    correctMcqIndex: 0,
    modelAnswerAr: "$3$",
    ...overrides,
  };
}

describe("Printable Sheet Quality Gate Auditor", () => {
  it("returns green when all MCQ and essay questions are valid", () => {
    const report = auditPrintableSheetQualityGate({
      questions: [
        makeBaseMcq(),
        {
          id: "q_2",
          questionNumber: 2,
          kind: "essay_algebra",
          branchBadgeAr: "الجبر",
          marks: 2,
          promptAr: "حل المعادلة $2x = 10$.",
          modelAnswerAr: "$x = 5$",
        },
      ],
    });

    expect(report.overallStatus).toBe("green");
    expect(report.greenCount).toBe(2);
    expect(report.redCount).toBe(0);
    expect(report.yellowCount).toBe(0);
  });

  it("flags duplicate MCQ choices as red", () => {
    const report = auditPrintableSheetQualityGate({
      questions: [makeBaseMcq({ mcqChoicesAr: ["$3$", "$4$", "$3$", "$7$"] })],
    });

    expect(report.overallStatus).toBe("red");
    expect(report.redCount).toBe(1);
    expect(report.flaggedItems[0].reasonsAr[0]).toContain("متكرران");
  });

  it("flags missing figure diagnostics as red", () => {
    const report = auditPrintableSheetQualityGate({
      questions: [
        makeBaseMcq({
          figureDiagnosticsAr: ["الشكل خارج قائمة القوالب المعتمدة — يحتاج مراجعة يدوية."],
        }),
      ],
    });

    expect(report.overallStatus).toBe("red");
    expect(report.redCount).toBe(1);
  });

  it("flags prompt referencing 'الشكل المقابل' without any figure as yellow", () => {
    const report = auditPrintableSheetQualityGate({
      questions: [
        makeBaseMcq({
          promptAr: "في الشكل المقابل، أوجد قياس زاوية $B$.",
        }),
      ],
    });

    expect(report.overallStatus).toBe("yellow");
    expect(report.yellowCount).toBe(1);
  });

  it("flags probability outside [0, 1] as red", () => {
    const report = auditPrintableSheetQualityGate({
      questions: [
        {
          id: "q_prob",
          questionNumber: 1,
          kind: "essay_algebra",
          branchBadgeAr: "الإحصاء",
          marks: 1,
          promptAr: "احسب احتمال ظهور عدد أكبر من 2.",
          modelAnswerAr: "1.4",
        },
      ],
    });

    expect(report.overallStatus).toBe("red");
    expect(report.flaggedItems[0].reasonsAr[0]).toContain("احتمال");
  });
});
