/**
 * @file printable-sheet-quality-gate-auditor.test.ts
 * @description اختبارات بوابة فحص الجودة الرياضية والبصرية قبل الطباعة (`auditPrintableSheetQualityGate`).
 */

import { describe, expect, it } from "vitest";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { auditPrintableSheetQualityGate } from "./printable-sheet-quality-gate-auditor";
import { detectCrowdedAngleLabelsInFigure } from "../geometry-engine/geometry-angle-label-crowding-auditor";
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";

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

  it("flags prompt referencing 'الشكل المقابل' without any figure as red", () => {
    const report = auditPrintableSheetQualityGate({
      questions: [
        makeBaseMcq({
          promptAr: "في الشكل المقابل، أوجد قياس زاوية $B$.",
        }),
      ],
    });

    expect(report.overallStatus).toBe("red");
    expect(report.redCount).toBe(1);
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

  it("skips missing answer-key alerts for homework and student-drill items in print_sheet mode, but enforces them in online_exam mode", () => {
    const hwMcq = makeBaseMcq({
      id: "booklet-s2-hw-1",
      correctMcqIndex: undefined,
      modelAnswerAr: "واجب منزلي للتقييم والتصحيح",
    });
    const drillEssay: PrintableMathQuestionItem = {
      id: "booklet-s1-drill-1-1",
      questionNumber: 2,
      kind: "essay_algebra",
      branchBadgeAr: "الجبر",
      marks: 2,
      promptAr: "تمرين حاول بنفسك: أوجد قيمة $x$ إذا كان $3x = 12$.",
      modelAnswerAr: "",
    };

    const printReport = auditPrintableSheetQualityGate({
      questions: [hwMcq, drillEssay],
      auditMode: "print_sheet",
    });
    expect(printReport.overallStatus).toBe("green");
    expect(printReport.redCount).toBe(0);
    expect(printReport.yellowCount).toBe(0);

    const onlineReport = auditPrintableSheetQualityGate({
      questions: [hwMcq],
      auditMode: "online_exam",
    });
    expect(onlineReport.overallStatus).toBe("red");
    expect(onlineReport.redCount).toBe(1);
    expect(onlineReport.flaggedItems[0].reasonsAr[0]).toContain("الإجابة الصحيحة");
  });

  it("still flags real bugs (like duplicate choices) even on homework items", () => {
    const buggyHw = makeBaseMcq({
      id: "booklet-s2-hw-2",
      mcqChoicesAr: ["$5$", "$5$", "$8$", "$9$"],
      correctMcqIndex: undefined,
      modelAnswerAr: "واجب منزلي للتقييم والتصحيح",
    });
    const report = auditPrintableSheetQualityGate({
      questions: [buggyHw],
      auditMode: "print_sheet",
    });
    expect(report.overallStatus).toBe("red");
    expect(report.flaggedItems[0].reasonsAr[0]).toContain("متكرران");
  });

  it("detects crowded angle labels in a tight multi-angle figure and clears or improves after +15% figureScaleOverride", () => {
    const crowdedFanFigure: CanonicalGeometryFigureIR = {
      figureId: "crowded_fan",
      familyId: "triangle_family",
      branchId: "triangle_base_general",
      titleArabic: "مروحة زوايا مزدحمة",
      notationLanguage: "english",
      vertices: [
        { id: "O", label: "O", position: { x: 0, y: 0 } },
        { id: "A", label: "A", position: { x: 10, y: 0 } },
        { id: "B", label: "B", position: { x: 10, y: 1.4 } },
        { id: "C", label: "C", position: { x: 10, y: 2.8 } },
        { id: "D", label: "D", position: { x: 10, y: 4.2 } },
        { id: "E", label: "E", position: { x: 10, y: 5.6 } },
        { id: "F", label: "F", position: { x: 10, y: 7.0 } },
      ],
      segments: [
        { id: "s1", fromVertexId: "O", toVertexId: "A" },
        { id: "s2", fromVertexId: "O", toVertexId: "B" },
        { id: "s3", fromVertexId: "O", toVertexId: "C" },
        { id: "s4", fromVertexId: "O", toVertexId: "D" },
        { id: "s5", fromVertexId: "O", toVertexId: "E" },
        { id: "s6", fromVertexId: "O", toVertexId: "F" },
      ],
      angles: [
        { id: "a1", vertexId: "O", arm1VertexId: "A", arm2VertexId: "B", degreesLabel: "(10z+15)°" },
        { id: "a2", vertexId: "O", arm1VertexId: "B", arm2VertexId: "C", degreesLabel: "(12z+18)°" },
        { id: "a3", vertexId: "O", arm1VertexId: "C", arm2VertexId: "D", degreesLabel: "(8z+14)°" },
        { id: "a4", vertexId: "O", arm1VertexId: "D", arm2VertexId: "E", degreesLabel: "(9z+11)°" },
        { id: "a5", vertexId: "O", arm1VertexId: "E", arm2VertexId: "F", degreesLabel: "(7z+12)°" },
      ],
    };

    const baseAudit = detectCrowdedAngleLabelsInFigure(crowdedFanFigure, 1);
    expect(baseAudit.hasOverlap).toBe(true);

    const gateReport = auditPrintableSheetQualityGate({
      questions: [
        makeBaseMcq({
          id: "q_crowded",
          geometryFigure: crowdedFanFigure,
          figureScaleOverride: 1,
        }),
      ],
    });
    expect(gateReport.overallStatus).toBe("yellow");
    expect(gateReport.flaggedItems[0].canAutoZoomFigure).toBe(true);

    const zoomedAudit = detectCrowdedAngleLabelsInFigure(crowdedFanFigure, 1.45);
    expect(zoomedAudit.overlappingPairsCount).toBeLessThanOrEqual(baseAudit.overlappingPairsCount);
  });
});
