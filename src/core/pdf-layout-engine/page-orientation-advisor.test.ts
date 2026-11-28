import { describe, it, expect } from "vitest";
import { advisePageOrientationForQuestions } from "./page-orientation-advisor";
import { resolveExamAwarePDFSettings } from "./pdf-doc-autofit-defaults-resolver";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";

function makeQuestionWithTableCols(cols: number): PrintableMathQuestionItem {
  return {
    id: "q-1",
    questionNumber: 1,
    kind: "mcq",
    branchBadgeAr: "الهندسة",
    marks: 1,
    promptAr: "سؤال تجريبي",
    modelAnswerAr: "5",
    worksheetLawsTables: [
      {
        titleAr: "جدول مقارنة",
        headerCells: Array.from({ length: cols }, (_, i) => `ع${i + 1}`),
        rows: [
          {
            ideaNumber: 1,
            labelAr: "البيان",
            valueCells: Array.from({ length: Math.max(1, cols - 2) }, () => "1"),
          },
        ],
        ideaTitlesByNumber: { 1: "الفكرة" },
        diagnosticsAr: [],
      },
    ],
  };
}

describe("page-orientation-advisor", () => {
  it("recommends landscape automatically for wide tables (>= 7 columns) with explanation message", () => {
    const questions = [makeQuestionWithTableCols(9)];
    const advice = advisePageOrientationForQuestions(questions);
    expect(advice.hasWideTable).toBe(true);
    expect(advice.recommendedOrientation).toBe("landscape");
    expect(advice.maxTableColumns).toBe(9);
    expect(advice.adviceMessageAr).toContain("بالعرض تلقائياً");

    const resolved = resolveExamAwarePDFSettings({
      persisted: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      customTitle: "ورقة عمل: المضلعات",
      customQuestions: questions,
    });
    expect(resolved.pageOrientation).toBe("landscape");
  });

  it("defaults to portrait for normal tables (<= 6 columns) or no tables", () => {
    const narrowQuestions = [makeQuestionWithTableCols(3)];
    const advice = advisePageOrientationForQuestions(narrowQuestions);
    expect(advice.hasWideTable).toBe(false);
    expect(advice.recommendedOrientation).toBe("portrait");

    const resolved = resolveExamAwarePDFSettings({
      persisted: { ...DEFAULT_PDF_PRINT_SETTINGS_SSOT, pageOrientation: "landscape" },
      customTitle: "ورقة عمل: المثلث",
      customQuestions: narrowQuestions,
    });
    expect(resolved.pageOrientation).toBe("portrait");
  });
});
