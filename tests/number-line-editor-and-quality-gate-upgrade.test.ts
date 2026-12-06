import { describe, it, expect } from "vitest";
import {
  formatEgyptianIntervalLabel,
  parseNumberLineSpecFromSvg,
  serializeNumberLineSpecToSvg,
  shouldHighlightNumberLineEditorForPrompt,
} from "@math-pdf-core/structured-figures/studio-number-line-interval-serializer";
import { auditPrintableSheetQualityGate } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";

describe("Visual Number-Line Intervals Editor & Smarter Quality Gate Upgrade", () => {
  it("formats Egyptian intervals cleanly across closed, open, half-open, and infinite endpoints", () => {
    expect(formatEgyptianIntervalLabel({ from: -2, to: 5, fromClosed: true, toClosed: true })).toBe("[-2, 5]");
    expect(formatEgyptianIntervalLabel({ from: 1, to: 4, fromClosed: false, toClosed: false })).toBe("]1, 4[");
    expect(formatEgyptianIntervalLabel({ from: 0, to: 3, fromClosed: true, toClosed: false })).toBe("[0, 3[");
    expect(formatEgyptianIntervalLabel({ from: -1, to: 6, fromClosed: false, toClosed: true })).toBe("]-1, 6]");
    expect(formatEgyptianIntervalLabel({ to: 3, toClosed: true })).toBe("]−∞, 3]");
    expect(formatEgyptianIntervalLabel({ from: 2, fromClosed: false })).toBe("]2, +∞[");
  });

  it("round-trips stacked 2-interval and infinite number line specs cleanly through SVG attributes", () => {
    const svg = serializeNumberLineSpecToSvg(
      {
        template: "number_line",
        min: -5,
        max: 5,
        step: 1,
        intervals: [
          { from: -3, to: 2, fromClosed: true, toClosed: false },
          { from: 0, fromClosed: true },
        ],
        points: [{ value: 4, style: "hollow", label: "A" }],
      },
      "western",
      "english"
    );

    expect(svg).toContain("<svg");
    expect(svg).toContain('data-nl-spec="');
    expect(svg).toContain("#0284C7");
    expect(svg).toContain("#059669");

    const parsed = parseNumberLineSpecFromSvg(svg);
    expect(parsed).not.toBeNull();
    expect(parsed?.min).toBe(-5);
    expect(parsed?.max).toBe(5);
    expect(parsed?.intervals).toHaveLength(2);
    expect(parsed?.intervals?.[0]).toEqual({ from: -3, to: 2, fromClosed: true, toClosed: false });
    expect(parsed?.intervals?.[1]).toEqual({ from: 0, fromClosed: true });
    expect(parsed?.points).toEqual([{ value: 4, style: "hollow", label: "A" }]);
    expect(parseNumberLineSpecFromSvg('<svg><rect width="10" height="10"/></svg>')).toBeNull();
  });

  it("detects Egyptian interval prompts automatically for editor highlighting", () => {
    expect(shouldHighlightNumberLineEditorForPrompt("أوجد ناتج ]2, 5[ ∪ [-1, 3]")).toBe(true);
    expect(shouldHighlightNumberLineEditorForPrompt("مثل الفترة على خط الأعداد")).toBe(true);
    expect(shouldHighlightNumberLineEditorForPrompt("احسب مساحة المربع")).toBe(false);
  });

  it("classifies missing figures, text/choice errors, and protected theory/manual-draw questions separately", () => {
    const baseMcq = {
      kind: "mcq" as const,
      ideaBannerTitleAr: "اختبار",
      mcqChoicesAr: ["1", "2", "3", "4"] as const,
      correctMcqIndex: 0 as const,
      marks: 1,
    };
    const questions: PrintableMathQuestionItem[] = [
      // 1. سؤال يشير للشكل المقابل بلا رسم -> missing_figure
      {
        ...baseMcq,
        id: "q1",
        questionNumber: 1,
        promptAr: "في الشكل المقابل أوجد قيمة x.",
      },
      // 2. سؤال نظري بحت بلا رسم -> محمي (لا يُعد خطأ)
      {
        ...baseMcq,
        id: "q2",
        questionNumber: 2,
        promptAr: "مثلث قياسا زاويتين فيه 55° و 35°، فإن نوع هذا المثلث بالنسبة لزواياه هو:",
      },
      // 3. سؤال يطلب من الطالب الرسم بنفسه -> محمي (لا يُعد خطأ)
      {
        ...baseMcq,
        id: "q3",
        questionNumber: 3,
        promptAr: "ارسم المثلث ABC ثم حدد نوعه.",
      },
      // 4. سؤال به اختيار مكرر -> mcq_or_text
      {
        ...baseMcq,
        id: "q4",
        questionNumber: 4,
        promptAr: "احسب $2 + 3$.",
        mcqChoicesAr: ["5", "5", "7", "8"],
      },
    ];

    const report = auditPrintableSheetQualityGate({ questions });
    expect(report.protectedTheoryCount).toBe(2);
    expect(report.redCount).toBe(2);
    expect(report.greenCount).toBe(2);
    expect(report.flaggedItems.find((f) => f.questionId === "q1")?.category).toBe("missing_figure");
    expect(report.flaggedItems.find((f) => f.questionId === "q4")?.category).toBe("mcq_or_text");
  });
});
