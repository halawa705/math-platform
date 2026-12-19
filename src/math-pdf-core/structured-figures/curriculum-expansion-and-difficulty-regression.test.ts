/**
 * @file curriculum-expansion-and-difficulty-regression.test.ts
 * @description اختبارات الانحدار الشاملة لجولة التطوير الحالية:
 * 1) إصلاح اختفاء الضلع EB في المقالي #40 (س29)
 * 2) منع تسريب النسبة «2 سم» في اختر #27 ورصد تناقض الاستقامة مع التوازي
 * 3) كشف التكرارات الـ 7 الفعلية بين اختر والمقالي وتوجيه برومبت الإصلاح الذكي
 * 4) التحقق من القوالب الأربعة الجديدة (circular_sector, composite_rectilinear, vector_diagram, linear_programming_region)
 * 5) التحقق من سقف الصعوبة والتأليف المنضبط للفائقين ومنع التكرار مع المرحلة ١ تحت سقف 2700 حرف.
 */

import { describe, expect, it } from "vitest";
import { resolveStructuredFigureFromInput } from "./structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { detectPromptMathContradictions } from "../validation/prompt-math-contradiction-auditor";
import {
  detectCrossFormDuplicateQuestions,
  detectSheetDuplicateQuestions,
} from "../validation/sheet-duplicate-questions-auditor";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";
import { buildQualityGateTargetedRepairPrompt } from "../prompts/quality-gate-repair-prompt-builder";
import {
  buildFinalReviewNotebookLMPrompt,
  extractCompactMcqFingerprintsFromReviewStage1Reply,
} from "../prompts/final-review-prompt-builder";
import {
  allowsControlledAnalogSynthesisSSOT,
  MATH_DIFFICULTY_LEVELS_LIST,
} from "../ssot/math-difficulty-level-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { NOTEBOOKLM_PROMPT_CHAR_BUDGET } from "@/features/generation-studio-hub/studio-prompt-budget-live-meter";

const mkQ = (id: string, promptAr: string, kind: "mcq" | "essay_algebra" = "essay_algebra"): PrintableMathQuestionItem => ({
  id,
  questionNumber: 1,
  branchBadgeAr: "رياضيات",
  kind,
  promptAr,
  modelAnswerAr: kind === "mcq" ? "1" : "إجابة",
  mcqChoicesAr: kind === "mcq" ? ["1", "2", "3", "4"] : undefined,
  correctMcqIndex: kind === "mcq" ? 0 : undefined,
  marks: 1,
  answerLinesCount: 2,
});

describe("PDF Bugs, Quality Gate Contradictions & Duplicate Detection", () => {
  it("Essay #40 (Stage 2 #29): renders full AB edge (never drops EB) alongside DE and right angles", () => {
    const prompt =
      'في الشكل المقابل، \\(\\triangle ABC\\) قائم الزاوية في \\(B\\)، فيه \\(AB = 8\\) سم، \\(BC = 6\\) سم، \\(D\\) منتصف \\(\\overline{AC}\\)، و \\(\\overline{DE} \\perp \\overline{AB}\\). أثبت أن \\(\\triangle ABC \\sim \\triangle AED\\)، ثم أوجد طول كل من \\(\\overline{AC}\\) و \\(\\overline{DE}\\).';
    const raw = `${prompt}\n[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"8 سم","BC":"6 سم"}},"constructions":[{"op":"midpoint","id":"D","from":"A","to":"C"},{"op":"foot_perpendicular","id":"E","from":"D","line":["A","B"]}],"segments":[{"from":"D","to":"E"}],"angles":[{"vertex":"E","arm1":"D","arm2":"B","right":true}]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: raw, figureId: "q40", contextPromptArabic: prompt });
    expect(res.handled).toBe(true);
    expect(res.figure).toBeDefined();
    const fig = res.figure!;
    const hasAB = fig.segments.some(
      (s) => (s.fromVertexId === "A" && s.toVertexId === "B") || (s.fromVertexId === "B" && s.toVertexId === "A")
    );
    const hasDE = fig.segments.some(
      (s) => (s.fromVertexId === "D" && s.toVertexId === "E") || (s.fromVertexId === "E" && s.toVertexId === "D")
    );
    expect(hasDE).toBe(true);
    expect(hasAB).toBe(true);

    const svg = projectGeometryFigureToSVGMarkup(fig, { editorialTextbookStyle: true });
    // Verify the full vertical edge line for AB (from A to B) is actually drawn in SVG
    const vA = fig.vertices.find((v) => v.id === "A")!;
    const vB = fig.vertices.find((v) => v.id === "B")!;
    expect(vA && vB).toBeTruthy();
    // Because AB is a composite span NOT fully covered by sub-segments (EB missing), the projector MUST emit more than just AE
    const lineCount = (svg.match(/<line /g) ?? []).length;
    expect(lineCount).toBeGreaterThanOrEqual(4);
  });

  it("MCQ #27: never leaks ratio '2' as '2 سم' and catches impossible collinear+parallel contradiction", () => {
    const prompt =
      "في الشكل المقابل، \\(\\overline{AB} \\parallel \\overline{DE}\\) و \\(\\overline{BC} \\parallel \\overline{EF}\\)، والنقط \\(D, A, E, C\\) على استقامة واحدة، فإذا كانت النسبة \\(BC : EF = 2 : 3\\) ومحيط \\(\\triangle ABC\\) يساوي \\(24\\) سم، فما محيط \\(\\triangle DEF\\)؟";
    const contradictions = detectPromptMathContradictions(mkQ("rev-mcq-27", prompt, "mcq"));
    expect(contradictions.length).toBeGreaterThanOrEqual(1);
    expect(contradictions[0]).toContain("تناقض هندسي مستحيل");

    const raw = `${prompt}\n[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","C"]},"constructions":[{"op":"extend_ray","id":"E","from":"C","through":"A","scale":1.5},{"op":"extend_ray","id":"F","from":"A","through":"C","scale":0.8},{"op":"parallel_point","id":"D","from":"E","parallelTo":["A","B"],"dist":5}],"segments":[{"from":"E","to":"D"},{"from":"D","to":"F"},{"from":"E","to":"F"}],"parallel":[["AB","DE"],["BC","EF"]]}]`;
    const res = resolveStructuredFigureFromInput({ rawText: raw, figureId: "q27", contextPromptArabic: prompt });
    expect(res.handled).toBe(true);
    // Either flagged as impossible parallel geometry OR if built never leaks "2" as side length
    if (res.figure) {
      expect(res.figure.segments.some((s) => s.lengthLabel?.value === "2")).toBe(false);
    } else {
      expect(res.diagnosticsAr?.some((d) => d.includes("التوازي"))).toBe(true);
    }
  });

  it("detects all 7 real MCQ↔Essay duplicates from the Prep 3 review with zero false positives on distinct items", () => {
    const items: PrintableMathQuestionItem[] = [
      mkQ("rev-mcq-6", "إذا كانت \\(f(x) = kx^2 + (3k + 2)x + 6\\)، وكان الإحداثي \\(x\\) لنقطة رأس المنحنى يساوي \\(-2\\)، فما القيمة الصغرى أو العظمى للدالة \\(f\\)؟", "mcq"),
      mkQ("rev-mcq-17", "ما المجال المشترك للدالتين \\(f(x) = \\frac{x^3 - x^2 - 6x}{x^3 - 9x}\\) و \\(g(x) = \\frac{x^2 - 4}{x^2 + x - 6}\\)؟", "mcq"),
      mkQ("rev-mcq-18", "إذا كانت \\(f(x) = \\frac{x^2 - 2x - 15}{x^2 - 9} \\div \\frac{x^2 - 25}{x^2 - 3x}\\)، وكان \\(f(k) = \\frac{1}{3}\\)، فما قيمة \\(k\\)؟", "mcq"),
      mkQ("rev-mcq-20", "ما أبسط صورة للدالة \\(f(x) = \\frac{x^2 + 2x + 4}{x^3 - 8} + \\frac{x^2 + x - 2}{x^2 - 4}\\) في مجالها؟", "mcq"),
      mkQ("rev-mcq-25", "في الشكل المقابل، \\(\\overline{BD} \\cap \\overline{AC} = \\{M\\}\\)، حيث \\(AM = 18\\) سم، \\(BM = 9\\) سم، \\(AB = 12\\) سم، \\(MD = 15\\) سم، \\(MC = 30\\) سم، فما طول \\(\\overline{DC}\\)؟", "mcq"),
      mkQ("rev-mcq-27", "في الشكل المقابل، \\(\\overline{AB} \\parallel \\overline{DE}\\) و \\(\\overline{BC} \\parallel \\overline{EF}\\)، والنقط \\(D, A, E, C\\) على استقامة واحدة، فإذا كانت النسبة \\(BC : EF = 2 : 3\\) ومحيط \\(\\triangle ABC\\) يساوي \\(24\\) سم، فما محيط \\(\\triangle DEF\\)؟", "mcq"),
      mkQ("rev-mcq-28", "في الشكل المقابل، \\(\\triangle ADE\\) هو صورة \\(\\triangle ABC\\) بتمدد مركزه \\(A\\). إذا كان \\(AD = 9\\) سم، \\(DB = 6\\) سم، \\(DE = 7.5\\) سم، فما معامل التمدد وطول \\(\\overline{BC}\\) على الترتيب؟", "mcq"),
      mkQ("rev-mcq-99", "إذا كان \\(5^x = 11\\) وكان \\(11^y = 125\\)، فما قيمة \\(xy\\)؟", "mcq"),
      // Matching essays:
      mkQ("rev-essay-8", "إذا كانت \\(f(x) = kx^2 + (3k + 2)x + 6\\)، وكان الإحداثي \\(x\\) لنقطة رأس المنحنى يساوي \\(-2\\)، فأوجد قيمة \\(k\\)، ثم أوجد القيمة الصغرى أو العظمى للدالة \\(f\\)."),
      mkQ("rev-essay-17", "إذا كانت \\(f(x) = \\frac{x^3 - x^2 - 6x}{x^3 - 9x}\\) و \\(g(x) = \\frac{x^2 - 4}{x^2 + x - 6}\\)، فأثبت أن \\(f(x) = g(x)\\) لجميع قيم \\(x\\) التي تنتمي إلى المجال المشترك للدالتين، وأوجد هذا المجال."),
      mkQ("rev-essay-23", "أوجد \\(f(x)\\) في أبسط صورة موضحاً مجال \\(f\\)، حيث \\(f(x) = \\frac{x^2 - 2x - 15}{x^2 - 9} \\div \\frac{x^2 - 25}{x^2 - 3x}\\)، وإذا كان \\(f(k) = \\frac{1}{3}\\) فأوجد قيمة \\(k\\)."),
      mkQ("rev-essay-20", "أوجد \\(f(x)\\) في أبسط صورة موضحاً مجال \\(f\\)، حيث \\(f(x) = \\frac{x^2 + 2x + 4}{x^3 - 8} + \\frac{x^2 + x - 2}{x^2 - 4}\\) ."),
      mkQ("rev-essay-30", "في الشكل المقابل، \\(\\overline{BD} \\cap \\overline{AC} = \\{M\\}\\)، حيث \\(AM = 18\\) سم، \\(BM = 9\\) سم، \\(AB = 12\\) سم، \\(MD = 15\\) سم، \\(MC = 30\\) سم. أثبت أن \\(\\triangle ABM \\sim \\triangle CDM\\)، ثم أوجد طول \\(\\overline{DC}\\) ."),
      mkQ("rev-essay-33", "في الشكل المقابل، \\(\\overline{AB} \\parallel \\overline{DE}\\) و \\(\\overline{BC} \\parallel \\overline{EF}\\)، والنقط \\(D, A, E, C\\) على استقامة واحدة. أثبت أن \\(\\triangle ABC \\sim \\triangle DEF\\)، وإذا كان \\(BC : EF = 2 : 3\\) ومحيط \\(\\triangle ABC = 24\\) سم، فأوجد محيط \\(\\triangle DEF\\)."),
      mkQ("rev-essay-34", "في الشكل المقابل، \\(\\triangle ADE\\) هي صورة \\(\\triangle ABC\\) بتمدد مركزه \\(A\\)، حيث \\(AD = 9\\) سم، \\(DB = 6\\) سم، \\(DE = 7.5\\) سم. أوجد معامل التمدد، وأثبت أن \\(\\overline{DE} \\parallel \\overline{BC}\\)، ثم أوجد طول \\(\\overline{BC}\\) ."),
      // Distinct essay:
      mkQ("rev-essay-49", "إذا كان الوسط الحسابي للقيم \\(3, 5, 9, x, x + 1\\) يساوي \\(x\\)، فأوجد الانحراف المعياري لهذه القيم."),
    ];
    const dups = detectSheetDuplicateQuestions(items);
    expect(dups.size).toBe(7);
    expect(dups.has("rev-essay-8")).toBe(true);
    expect(dups.has("rev-essay-17")).toBe(true);
    expect(dups.has("rev-essay-23")).toBe(true);
    expect(dups.has("rev-essay-20")).toBe(true);
    expect(dups.has("rev-essay-30")).toBe(true);
    expect(dups.has("rev-essay-33")).toBe(true);
    expect(dups.has("rev-essay-34")).toBe(true);
    expect(dups.has("rev-essay-49")).toBe(false);

    const report = auditPrintableSheetQualityGate({ questions: items });
    expect(report.flaggedItems.some((f) => f.category === "duplicate_question")).toBe(true);
    const repair = buildQualityGateTargetedRepairPrompt({ report, questions: items });
    expect(repair.promptText).toContain("استبدله بسؤال جديد كلياً غير مكرر");
    expect(repair.promptText).toContain("أصلح التناقض الرياضي أو الهندسي");
  });

  it("detects same-number duplicates across Exam Forms (أ، ب، جـ) without flagging equivalent different-number variants", () => {
    const forms: PrintableExamFormGroup[] = [
      {
        formId: "form-a",
        formIndex: 0,
        fullDocumentTitleAr: "اختبار — النموذج (أ)",
        formLetterAr: "أ",
        formTitleAr: "النموذج (أ)",
        questions: [
          mkQ("f1-q1", "إذا كان \\(\\triangle ABC\\) قائم الزاوية في \\(B\\)، فيه \\(AB = 6\\) سم، \\(BC = 8\\) سم، فأوجد طول \\(\\overline{AC}\\)."),
          mkQ("f1-q2", "ما عدد محاور تماثل الدائرة الواحدة في المستوى الإقليدي؟", "mcq"),
        ],
      },
      {
        formId: "form-b",
        formIndex: 1,
        fullDocumentTitleAr: "اختبار — النموذج (ب)",
        formLetterAr: "ب",
        formTitleAr: "النموذج (ب)",
        questions: [
          // Same idea & template, DIFFERENT numbers -> MUST NOT be flagged!
          mkQ("f2-q1", "إذا كان \\(\\triangle ABC\\) قائم الزاوية في \\(B\\)، فيه \\(AB = 9\\) سم، \\(BC = 12\\) سم، فأوجد طول \\(\\overline{AC}\\)."),
          // Verbatim duplicate of Form A Q1 -> MUST be flagged!
          mkQ("f2-q2", "إذا كان \\(\\triangle ABC\\) قائم الزاوية في \\(B\\)، فيه \\(AB = 6\\) سم، \\(BC = 8\\) سم، فأوجد طول \\(\\overline{AC}\\)."),
        ],
      },
      {
        formId: "form-c",
        formIndex: 2,
        fullDocumentTitleAr: "اختبار — النموذج (جـ)",
        formLetterAr: "جـ",
        formTitleAr: "النموذج (جـ)",
        questions: [
          // Pure verbal duplicate of Form A Q2 -> MUST be flagged!
          mkQ("f3-q1", "ما عدد محاور تماثل الدائرة الواحدة في المستوى الإقليدي؟", "mcq"),
        ],
      },
    ];

    const crossDups = detectCrossFormDuplicateQuestions(forms);
    expect(crossDups.has("1::f2-q1")).toBe(false);
    expect(crossDups.get("1::f2-q2")).toContain("النموذج (أ) — سؤال #1");
    expect(crossDups.get("2::f3-q1")).toContain("النموذج (أ) — سؤال #2");

    const report = auditPrintableSheetQualityGate({ forms });
    expect(report.flaggedItems.some((f) => f.formIdx === 1 && f.questionId === "f2-q2" && f.category === "duplicate_question")).toBe(true);
    expect(report.flaggedItems.some((f) => f.formIdx === 2 && f.questionId === "f3-q1" && f.category === "duplicate_question")).toBe(true);
    expect(report.flaggedItems.some((f) => f.formIdx === 1 && f.questionId === "f2-q1")).toBe(false);

    const repair = buildQualityGateTargetedRepairPrompt({ report, forms });
    expect(repair.promptText).toContain("=== [REPAIR_TARGET: F2_Q2] ===");
    expect(repair.promptText).toContain("=== [REPAIR_TARGET: F3_Q1] ===");
    expect(repair.promptText).toContain("هذا السؤال مكرر من نموذج امتحاني آخر");
  });
});

describe("4 New Curriculum Templates Across Primary, Prep & Sec 1", () => {
  it("renders circular_sector in sector, segment, and annulus modes", () => {
    for (const mode of ["sector", "segment", "annulus"] as const) {
      const res = resolveStructuredFigureFromInput({
        rawText: `[شكل: {"template":"circular_sector","mode":"${mode}","radius":10,"innerRadius":6,"angleDeg":120,"radiusLabel":"10 سم","innerRadiusLabel":"6 سم","regionLabel":"؟"}]`,
        figureId: `cs_${mode}`,
        numeralMode: "eastern",
      });
      expect(res.handled).toBe(true);
      expect(res.rawSvgMarkup).toContain("<svg");
      expect(res.rawSvgMarkup).toContain("١٠ سم");
    }
  });

  it("renders composite_rectilinear in L, T, U, stepped, and frame modes", () => {
    for (const shapeKind of ["L", "T", "U", "stepped", "frame"] as const) {
      const res = resolveStructuredFigureFromInput({
        rawText: `[شكل: {"template":"composite_rectilinear","shapeKind":"${shapeKind}","outerWidth":12,"outerHeight":8,"cutWidth":4,"cutHeight":3,"innerWidth":6,"innerHeight":4,"regionLabel":"؟"}]`,
        figureId: `comp_${shapeKind}`,
      });
      expect(res.handled).toBe(true);
      expect(res.rawSvgMarkup).toContain("<svg");
      expect(res.rawSvgMarkup).toContain("<path");
    }
  });

  it("renders vector_diagram with polar angle and parallelogram completion", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"vector_diagram","showGrid":true,"showParallelogramCompletion":true,"vectors":[{"from":[0,0],"to":[3,4],"label":"A","color":"accent"},{"from":[0,0],"to":[4,1],"label":"B","color":"primary"}],"polarAngle":{"deg":53,"label":"θ"}}]`,
      figureId: "vec_1",
    });
    expect(res.handled).toBe(true);
    expect(res.rawSvgMarkup).toContain("<polygon");
    expect(res.rawSvgMarkup).toContain("θ");
  });

  it("renders linear_programming_region with clipped feasible vertices and region badge", () => {
    const res = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"linear_programming_region","nonNegativeOnly":true,"inequalities":[{"a":1,"b":1,"op":"<=","c":6,"label":"x+y≤6"},{"a":2,"b":1,"op":"<=","c":8,"label":"2x+y≤8"}]}]`,
      figureId: "lp_1",
    });
    expect(res.handled).toBe(true);
    expect(res.rawSvgMarkup).toContain("منطقة الحل");
    expect(res.rawSvgMarkup).toContain("(2, 4)");
  });
});

describe("Difficulty Ceiling, Controlled Synthesis & Stage 2 Anti-Duplication", () => {
  it("enforces gifted+hard merge, controlled synthesis, and strict ceilings across all 5 levels", () => {
    expect(allowsControlledAnalogSynthesisSSOT("gifted")).toBe(true);
    expect(allowsControlledAnalogSynthesisSSOT("hard")).toBe(true);
    expect(allowsControlledAnalogSynthesisSSOT("above_medium")).toBe(false);
    expect(allowsControlledAnalogSynthesisSSOT("medium")).toBe(false);
    expect(allowsControlledAnalogSynthesisSSOT("easy")).toBe(false);

    const gifted = MATH_DIFFICULTY_LEVELS_LIST.find((x) => x.id === "gifted")!;
    expect(gifted.promptDirectiveAr).toContain("الصعب والفائقين معاً");
    expect(gifted.promptDirectiveAr).toContain("فألّف مسائل جديدة مشابهة");
    expect(gifted.promptDirectiveAr).toContain("فوق المتوسط");
    expect(gifted.promptDirectiveAr).toContain("يُمنع منعاً باتاً إدراج أي سؤال متوسط أو سهل");

    const hard = MATH_DIFFICULTY_LEVELS_LIST.find((x) => x.id === "hard")!;
    expect(hard.promptDirectiveAr).toContain("يُمنع الصعود لمستوى الفائقين");
  });

  it("injects Stage 1 MCQ fingerprints & anti-duplication into Final Review Stage 2 within 2700 chars", () => {
    const stage1Reply = `#1 إذا كان 2^x = 5 فما قيمة 8^x؟\n#2 ما مجموعة حل 5^(x^2-4) = 125^x؟\n#3 إذا كان 9 × 5^(x-2) = 25 × 3^(x-2) فما قيمة x؟`;
    const fps = extractCompactMcqFingerprintsFromReviewStage1Reply(stage1Reply);
    expect(fps.length).toBe(3);

    const stage2 = buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 2,
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "algebra",
      coveredUnitsTitlesArabic: ["الدوال الكسرية"],
      totalReviewQuestionsCount: 50,
      mcqCount: 40,
      essayCount: 50,
      difficultyLevel: "gifted",
      extractedStage1McqFingerprints: fps,
    });
    expect(stage2).toContain("منع التكرار مع المرحلة ١");
    expect(stage2).toContain("أفكار اختر السابقة");
    expect(stage2).toContain("ألّف مسائل مشابهة");
    expect(stage2.length).toBeLessThanOrEqual(NOTEBOOKLM_PROMPT_CHAR_BUDGET);
  });
});
