/**
 * @file prep3-v2-audit-fixes-regression.test.ts
 * @description اختبارات الانحدار الشاملة لجولة فحص المراجعة الثانية (24 صفحة):
 * 1) فصل جدول الزوايا الخاصة العائم بعد «الناتج النهائي» للسؤال السابق وإرفاقه بأول سؤال زوايا خاصة كجدول واحد.
 * 2) وضع جدول الانحراف المعياري قبل «الناتج النهائي» دائماً.
 * 3) إصلاح معامل التمدد الإحداثي الكسري (1/4 بدلاً من الافتراضي 2) في رسم الحل.
 * 4) استنتاج أسماء رؤوس الصورة وتسميات الأشعة تلقائياً في `dilation_figure` (اختر #27، مقالي #45 و #46).
 * 5) إصلاح مثلثي التوازي المتقابلين بالرأس (اختر #25) والمضلعين الرباعيين العامين المتشابهين (اختر #22 ومقالي #27).
 * 6) إزالة الإنذار الكاذب للتكرار بين اختر #35 ومقالي #47، ورصد تناقض «أثبت أن f1 = f2» مع الحل «f1 ≠ f2».
 */

import { describe, expect, it } from "vitest";
import { mergeFinalReviewThreeStagesToPrintableItems } from "../ingestion/notebooklm-final-review-parser";
import { enrichStandardDeviationSolutionWithTable } from "../statistics-engine/standard-deviation-solution-table-synthesizer";
import { tryBuildCoordinateTransformationOrVectorFigure } from "../geometry-engine/analytic-function-family/coordinate-transformations-and-vectors-builder";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { verifyGeometryFigure } from "../geometry-engine/verification/geometry-figure-verification-orchestrator";
import { detectSheetDuplicateQuestions } from "../validation/sheet-duplicate-questions-auditor";
import { detectPromptMathContradictions } from "../validation/prompt-math-contradiction-auditor";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

const mkQ = (
  id: string,
  promptAr: string,
  kind: "mcq" | "essay_algebra" = "essay_algebra",
  modelAnswerAr = "إجابة"
): PrintableMathQuestionItem => ({
  id,
  questionNumber: 1,
  branchBadgeAr: "رياضيات",
  kind,
  promptAr,
  modelAnswerAr,
  mcqChoicesAr: kind === "mcq" ? ["1", "2", "3", "4"] : undefined,
  correctMcqIndex: kind === "mcq" ? 0 : undefined,
  marks: 1,
  answerLinesCount: 2,
});

describe("Prep 3 v2 24-page Audit Fixes Regression", () => {
  it("detaches floating special-angles table from Essay #38 and attaches it cleanly to Essay #39 as one grouped block", () => {
    const s2 = `#1 شبه منحرف أوجد قيمة المقدار\n#2 أوجد قيمة \\(\\theta\\) حيث \\(2\\cos\\theta = 4\\sin^2 60^\\circ - 2\\tan 45^\\circ\\)`;
    const s3 = [
      "حل السؤال #1:",
      "خطوات الحل: - نحسب المقدار | - نختصر",
      "الناتج النهائي: $1.3$",
      "",
      "| الزاوية | \\(\\sin\\) (جا) | \\(\\cos\\) (جتا) | \\(\\tan\\) (ظا) |",
      "| :--- | :---: | :---: | :---: |",
      "| \\(30^\\circ\\) | \\(\\frac{1}{2}\\) | \\(\\frac{\\sqrt{3}}{2}\\) | \\(\\frac{1}{\\sqrt{3}}\\) |",
      "| \\(45^\\circ\\) | \\(\\frac{1}{\\sqrt{2}}\\) | \\(\\frac{1}{\\sqrt{2}}\\) | \\(1\\) |",
      "| \\(60^\\circ\\) | \\(\\frac{\\sqrt{3}}{2}\\) | \\(\\frac{1}{2}\\) | \\(\\sqrt{3}\\) |",
      "",
      "حل السؤال #2:",
      "خطوات الحل: - $2\\cos\\theta = 1$ | - $\\cos\\theta = \\frac{1}{2}$",
      "الناتج النهائي: $\\theta = 60^\\circ$",
    ].join("\n");

    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: "",
      stage2Raw: s2,
      stage3Raw: s3,
      branchId: "trigonometry",
      branchNameAr: "حساب المثلثات",
      titleArabic: "مراجعة",
      gradeId: "prep-3",
    });

    expect(items.length).toBe(2);
    const q1Steps = items[0].solutionStepsAr ?? [];
    const q2Steps = items[1].solutionStepsAr ?? [];
    expect(q1Steps.some((st) => st.includes("| الزاوية |"))).toBe(false);
    expect(q1Steps[q1Steps.length - 1]).toContain("1.3");
    expect(q2Steps[0]).toContain("| الزاوية |");
    expect(q2Steps[0]).toContain("30");
    expect(q2Steps[0]).toContain("60");
    expect(q2Steps[q2Steps.length - 1]).toContain("60");
  });

  it("inserts synthesized standard-deviation table strictly BEFORE الناتج النهائي", () => {
    const res = enrichStandardDeviationSolutionWithTable({
      promptText:
        'الجدول التالي يمثل التوزيع التكراري: [شكل: {"template":"frequency_table","headers":["العمر","التكرار"],"rows":[["2",1],["5",2],["10",5],["12",2],["16",3],["34",1]]}] احسب الوسط الحسابي والانحراف المعياري.',
      solutionSteps: [
        "\\sum f = 14",
        "\\overline{X} = 12",
        "\\sum f(X - \\overline{X})^2 = 750",
        "الناتج النهائي: $\\overline{X} = 12$، $\\sigma \\approx 7.32$",
      ],
    });
    expect(res).not.toBeNull();
    const steps = res!.enrichedSteps;
    const tableIdx = steps.findIndex((s) => s.trim().startsWith("|"));
    const finalIdx = steps.findIndex((s) => s.startsWith("الناتج النهائي"));
    expect(tableIdx).toBeGreaterThanOrEqual(0);
    expect(finalIdx).toBeGreaterThan(tableIdx);
  });

  it("parses fractional dilation factor (\\frac{1}{4}) accurately instead of defaulting to 2", () => {
    const fig = tryBuildCoordinateTransformationOrVectorFigure({
      figureId: "dil_frac",
      description:
        "ارسم في المستوى الإحداثي الشكل ABCD الذي رؤوسه A(-4, -8)، B(8, 4)، C(8, 8)، D(0, 8)، ثم ارسم صورته A'B'C'D' بتمدد مركزه نقطة الأصل O ومعامله \\(\\frac{1}{4}\\).",
      notationLanguage: "english",
      includeSolvedImage: true,
    });
    expect(fig).toBeDefined();
    const imgA = fig!.vertices.find((v) => v.label.startsWith("A'"));
    const imgB = fig!.vertices.find((v) => v.label.startsWith("B'"));
    expect(imgA?.position).toEqual({ x: -1, y: -2 });
    expect(imgB?.position).toEqual({ x: 2, y: 1 });
  });

  it("infers exact image vertex names and ray side labels for dilation_figure (MCQ #27, Essay #45 & #46)", () => {
    const p27 =
      'في الشكل المقابل: \\(\\triangle ABC\\) صورة \\(\\triangle HDC\\) بتمدد مركزه \\(C\\)، حيث \\(CD = 3\\) سم، \\(DA = 5\\) سم، \\(DH = 4\\) سم، فما طول \\(\\overline{AB}\\)؟ [شكل: {"template":"dilation_figure","center":"C","centerMode":"vertex","scaleFactor":2.67,"originalVertices":["D","H","C"],"originalSides":{"DH":"4 سم"},"imageSides":{"AB":"؟"},"rayLabels":{"CD":"3 سم","DA":"5 سم"}}]';
    const r27 = resolveStructuredFigureFromInput({ rawText: p27, figureId: "d27", contextPromptArabic: p27 });
    expect(r27.figure?.vertices.map((v) => v.label)).toEqual(expect.arrayContaining(["C", "D", "A", "H", "B"]));
    expect(r27.figure?.segments.some((s) => s.lengthLabel?.value === "5")).toBe(true);

    const p45 =
      'في الشكل المقابل: \\(\\triangle ADE\\) هي صورة \\(\\triangle ABC\\) بتمدد مركزه \\(A\\)، حيث \\(AD = 9\\) سم، \\(DB = 6\\) سم، \\(DE = 7.5\\) سم. [شكل: {"template":"dilation_figure","center":"A","centerMode":"vertex","scaleFactor":1.67,"originalVertices":["D","E","A"],"originalSides":{"DE":"7.5 سم"},"imageSides":{"BC":"؟"},"rayLabels":{"AD":"9 سم","DB":"6 سم"}}]';
    const r45 = resolveStructuredFigureFromInput({ rawText: p45, figureId: "d45", contextPromptArabic: p45 });
    expect(r45.figure?.vertices.map((v) => v.label)).toEqual(expect.arrayContaining(["A", "D", "B", "E", "C"]));
    expect(r45.figure?.segments.some((s) => s.lengthLabel?.value === "6")).toBe(true);

    const p46 =
      'في الشكل المقابل: إذا كان المضلع \\(EBGF\\) صورة المضلع \\(ABCD\\) بتمدد مركزه \\(B\\) ومعامله \\(k\\)، حيث \\(BC = 9\\) سم، \\(BG = 6\\) سم، \\(AD = 12\\) سم، \\(EF = x\\) سم. [شكل: {"template":"dilation_figure","center":"B","centerMode":"vertex","scaleFactor":0.67,"originalVertices":["A","B","C","D"],"originalSides":{"BC":"9 سم","AD":"12 سم"},"imageSides":{"BG":"6 سم","EF":"x سم"}}]';
    const r46 = resolveStructuredFigureFromInput({ rawText: p46, figureId: "d46", contextPromptArabic: p46 });
    expect(r46.figure?.vertices.map((v) => v.label)).toEqual(expect.arrayContaining(["B", "A", "E", "C", "G", "D", "F"]));
    expect(r46.figure?.segments.some((s) => s.lengthLabel?.value === "6")).toBe(true);
  });

  it("renders MCQ #25 bowtie parallel triangles with zero errors and accurate parallel marks", () => {
    const p25 =
      'في الشكل المقابل: \\(\\overline{AB} // \\overline{CD}\\)، \\(\\overline{AC} \\cap \\overline{BD} = \\{E\\}\\)، فإذا كان \\(AB = 6\\) سم، \\(CD = 4\\) سم، \\(BD = 7\\) سم، \\(AE = 7.5\\) سم، فما طول \\(\\overline{DE}\\)؟ [شكل: {"template":"geometry_scene","polygons":[["A","B","E"],["C","D","E"]],"parallel":[["A","B"],["C","D"]],"segments":[{"from":"A","to":"B","label":"6 سم"},{"from":"D","to":"C","label":"4 سم"},{"from":"A","to":"E","label":"7.5 سم"},{"from":"B","to":"D","label":"7 سم"}]}]';
    const r25 = resolveStructuredFigureFromInput({ rawText: p25, figureId: "m25", contextPromptArabic: p25 });
    expect(r25.figure).toBeDefined();
    const errs = verifyGeometryFigure(r25.figure!).issues.filter((i) => i.severity === "error");
    expect(errs).toHaveLength(0);
  });

  it("renders paired general quads (MCQ #22 & Essay #27) with zero length-order warnings", () => {
    const m22 = `[شكل: {"template":"paired_polygons","mode":"similar","shape":"quadrilateral","quadSubtype":"general","leftVertices":["A","B","C","D"],"rightVertices":["X","Y","Z","L"],"leftSides":{"AB":"6 سم","BC":"8 سم"},"rightSides":{"YZ":"12 سم"},"leftAngles":{"A":"125°","B":"70°"},"rightAngles":{"Z":"80°"}}]`;
    const r22 = resolveStructuredFigureFromInput({ rawText: m22, figureId: "pp22" });
    expect(r22.figure).toBeDefined();
    expect(verifyGeometryFigure(r22.figure!).issues.filter((i) => i.rule === "length-order")).toHaveLength(0);

    const e27 = `[شكل: {"template":"paired_polygons","mode":"similar","shape":"quadrilateral","quadSubtype":"general","leftVertices":["A","B","C","D"],"rightVertices":["E","F","G","H"],"leftSides":{"AB":"15 سم","BC":"12 سم"},"rightSides":{"EF":"10 سم","GH":"8 سم","EH":"6 سم"},"leftAngles":{"A":"100°","B":"75°"},"rightAngles":{"H":"116°"}}]`;
    const r27 = resolveStructuredFigureFromInput({ rawText: e27, figureId: "pp27" });
    expect(r27.figure).toBeDefined();
    expect(verifyGeometryFigure(r27.figure!).issues.filter((i) => i.rule === "length-order")).toHaveLength(0);
  });

  it("stops false-positive duplicate between MCQ #35 and Essay #47 and catches proof-vs-answer contradiction", () => {
    const dups = detectSheetDuplicateQuestions([
      mkQ("rev-mcq-35", "إذا كان المستقيم الذي معادلته \\(ax + (2-a)y = 5\\) يوازي المستقيم المار بالنقطتين \\((1, 4)\\) و \\((3, 5)\\)، فما قيمة \\(a\\)؟", "mcq"),
      mkQ(
        "rev-essay-47",
        "الشكل المقابل يمثل العلاقة بين المسافة (d) بالكيلومتر والزمن (t) بالساعة. أوجد: (1) مقدار السرعة المنتظمة، (2) بعد السيارة عن نقطة الأصل، (3) معادلة الخط المستقيم، (4) المسافة بعد 3 ساعات."
      ),
    ]);
    expect(dups.size).toBe(0);

    const contradictions = detectPromptMathContradictions(
      mkQ(
        "rev-essay-16",
        "إذا كانت \\(f_1(x) = \\frac{x^2-4x+3}{x^2-x-6}\\) و \\(f_2(x) = \\frac{x^2-9}{x^2-5x+6}\\)، فأثبت أن \\(f_1(x) = f_2(x)\\) لجميع قيم \\(x\\).",
        "essay_algebra",
        "المجال المشترك $\\mathbb{R} - \\{-2, 2, 3\\}$، والدالتان غير متساويتين على المجال المشترك"
      )
    );
    expect(contradictions.length).toBeGreaterThanOrEqual(1);
    expect(contradictions[0]).toContain("غير متساويتين");
  });
});
