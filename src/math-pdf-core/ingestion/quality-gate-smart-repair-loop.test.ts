/**
 * @file quality-gate-smart-repair-loop.test.ts
 * @description اختبارات دورة الإصلاح الذكي الموجَّه داخل بوابة الجودة + التحقق من ملف مرجع صيغ NotebookLM.
 */

import { describe, expect, it } from "vitest";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";
import { buildQualityGateTargetedRepairPrompt } from "../prompts/quality-gate-repair-prompt-builder";
import { applyTargetedQualityGateRepairReply } from "./quality-gate-targeted-patcher";
import { buildNotebookLMFigureSchemaReferenceMarkdown } from "../prompts/notebooklm-figure-schema-reference-generator";
import { APPROVED_STRUCTURED_TEMPLATE_IDS } from "../structured-figures/structured-figure-spec-ssot";

function makeGreenMcq(id: string, num: number): PrintableMathQuestionItem {
  return {
    id,
    questionNumber: num,
    kind: "mcq",
    branchBadgeAr: "الهندسة",
    marks: 1,
    promptAr: `السؤال السليم رقم ${num}: أوجد قيمة 2 + ${num}`,
    mcqChoicesAr: ["3", "4", "5", "6"],
    correctMcqIndex: 1,
    modelAnswerAr: "4",
  };
}

describe("Smart Targeted Quality Gate Repair Loop & Schema Reference", () => {
  it("generates targeted repair prompt only for flagged items and patches them in-place to 100% green", () => {
    const green1 = makeGreenMcq("q1", 1);
    const redMissingFigure: PrintableMathQuestionItem = {
      id: "q2",
      questionNumber: 2,
      kind: "mcq",
      branchBadgeAr: "الهندسة",
      marks: 1,
      promptAr: "في الشكل المقابل: المثلث ABC قائم الزاوية في B، أوجد طول AC.",
      mcqChoicesAr: ["5 سم", "10 سم", "12 سم", "14 سم"],
      correctMcqIndex: 1,
      modelAnswerAr: "10 سم",
    };
    const green3 = makeGreenMcq("q3", 3);
    const redBrokenMcq: PrintableMathQuestionItem = {
      id: "q4",
      questionNumber: 4,
      kind: "mcq",
      branchBadgeAr: "الجبر",
      marks: 1,
      promptAr: "إذا كان 2س = 10 فإن س = ...",
      mcqChoicesAr: ["5", "5", "7", "8"],
      correctMcqIndex: 0,
      modelAnswerAr: "5",
    };
    const green5 = makeGreenMcq("q5", 5);

    const sheet = [green1, redMissingFigure, green3, redBrokenMcq, green5];
    const beforeReport = auditPrintableSheetQualityGate({ questions: sheet });
    expect(beforeReport.redCount).toBe(2);
    expect(beforeReport.greenCount).toBe(3);

    const { promptText, targetCount } = buildQualityGateTargetedRepairPrompt({
      report: beforeReport,
      questions: sheet,
      notationLanguage: "english",
    });
    expect(targetCount).toBe(2);
    expect(promptText).toContain("REPAIR_TARGET: Q2");
    expect(promptText).toContain("REPAIR_TARGET: Q4");
    expect(promptText).not.toContain("السؤال السليم رقم 1");

    const simulatedNotebookLMRepairReply = `
=== [REPAIR_TARGET: Q2] ===
[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"asked":"AC"}]

=== [REPAIR_TARGET: Q4] ===
النص: إذا كان 2س = 10 فإن س = ...
الاختيارات: (أ) 2 (ب) 5 (ج) 8 (د) 10
الإجابة الصحيحة: ب
`;

    const patchResult = applyTargetedQualityGateRepairReply({
      rawRepairReply: simulatedNotebookLMRepairReply,
      report: beforeReport,
      questions: sheet,
      branchId: "plane_geometry",
      notationLanguage: "english",
    });

    expect(patchResult.matchedCount).toBe(2);
    expect(patchResult.patchedGreenCount).toBe(2);
    expect(patchResult.unresolvedCount).toBe(0);
    expect(patchResult.updatedQuestions).toBeDefined();
    expect(patchResult.updatedQuestions![0]).toBe(green1);
    expect(patchResult.updatedQuestions![2]).toBe(green3);
    expect(patchResult.updatedQuestions![4]).toBe(green5);

    const afterReport = auditPrintableSheetQualityGate({ questions: patchResult.updatedQuestions });
    expect(afterReport.overallStatus).toBe("green");
    expect(afterReport.redCount).toBe(0);
    expect(afterReport.greenCount).toBe(5);
  });

  it("includes strict anti-contamination directive and every approved template ID in NotebookLM schema reference", () => {
    const md = buildNotebookLMFigureSchemaReferenceMarkdown();
    expect(md).toContain("يُمنع منعاً باتاً اقتباس أي مسألة أو رقم");
    for (const tpl of APPROVED_STRUCTURED_TEMPLATE_IDS) {
      expect(md).toContain(tpl);
    }
  });
});
