import { describe, expect, it } from "vitest";
import { mergeBookletThreeStagesRepliesToPrintableItems } from "@/core/ingestion/notebooklm-booklet-stages-merger";
import { matchGeometryWithDiagnostics } from "@/core/geometry-engine/natural-arabic-geometry-matcher";
import { projectGeometryFigureToSVGMarkup } from "@/core/geometry-engine/vector-svg-figure-projector";
import { projectCartesianGraphToSVGMarkup } from "@/core/geometry-engine/graph-compositor/graph-svg-projector";
import { tryBuildAnyCoordinatePlaneFigure } from "./universal-coordinate-plane-dispatcher";
import { matchAndRenderStatisticsFigure } from "@/core/statistics-engine/statistics-orchestrator";
import { parseNotebookLMExamQuestionsToIR } from "@/core/ingestion/notebooklm-exam-questions-parser";

const STAGE1_PREP1_COORDINATES_SAMPLE = `
الفكرة الثالثة: المسافة بين نقطتين أفقياً ورأسياً وحساب مساحات الأشكال الهندسية بالمستوى | المستوى: متوسط | نوع المسألة: قياس وحساب مساحات | معرف الفكرة: idea-03
مفهوم الفكرة: لحساب البعد بين نقطتين أفقياً ورأسياً نستخدم القيمة المطلقة.
القاعدة الرياضية: المسافة الأفقية = |x2 - x1|
المثال 1 | معرف المثال: example-03-01
نص المسألة: في المستوى الإحداثي، النقط هي A(3, 2)، B(-1, 2)، C(-3, 0)، D(1, 0). احسب أطوال أضلاع القاعدتين الأفقيتين والارتفاع الرأسي، ثم أوجد مساحة الشكل ABCD.
خطوات الحل:
1. طول AB = 4 وحدات طول.
الناتج النهائي: مساحة الشكل ABCD = 8 وحدات مربعة.
المثال 2 | معرف المثال: example-03-02
نص المسألة: مثل في المستوى الإحداثي رؤوس المثلث PQR حيث P(1, 3)، Q(4, -3)، R(-4, -3). احسب طول القاعدة RQ والارتفاع الساقط من الرأس P، ثم أوجد مساحة المثلث PQR.
خطوات الحل:
1. طول القاعدة RQ = 8 وحدات طول.
الناتج النهائي: مساحة المثلث PQR = 24 وحدة مربعة.
نهاية الفكرة الثالثة

---

الفكرة السابعة: إيجاد إحداثيي أحد طرفي قطعة مستقيمة بمعلومية المنتصف والطرف الآخر | المستوى: متوسط | نوع المسألة: مسائل عكسية ومعادلات جبرية | معرف الفكرة: idea-07
مفهوم الفكرة: إيجاد الطرف المجهول بمعلومية المنتصف والطرف الآخر.
القاعدة الرياضية: x = 2xm - x1
المثال 1 | معرف المثال: example-07-02
نص المسألة: إذا كانت النقطة M(4, -3) هي منتصف القطعة المستقيمة AB، وكانت إحداثيات النقطة A هي (2, 2). أوجد بالبرهان إحداثيي النقطة B.
خطوات الحل:
1. B(6, -8).
الناتج النهائي: B(6, -8).
نهاية الفكرة السابعة

---

الفكرة التاسعة: إثبات أن الشكل الرباعي متوازي أضلاع باستخدام خاصية تناصف القطرين | المستوى: متقدم | نوع المسألة: هندسة تحليلية وبراهين | معرف الفكرة: idea-09
مفهوم الفكرة: منتصف AC = منتصف BD.
القاعدة الرياضية: منتصف AC = منتصف BD
المثال 1 | معرف المثال: example-09-01
نص المسألة: أثبت بالبرهان أن النقط A(3, 2)، B(4, -3)، C(-1, -2)، D(-2, 3) هي رؤوس متوازي أضلاع.
خطوات الحل:
1. منتصف AC = (1, 0).
الناتج النهائي: الشكل ABCD متوازي أضلاع.
المثال 2 | معرف المثال: example-09-02
نص المسألة: في الشكل المقابل، ABCD شكل رباعي فيه A(-3, -1)، B(3, -1)، C(5, 3)، D(-1, 3). بيّن مع كتابة خطوات البرهان هل الشكل ABCD متوازي أضلاع أم لا؟
خطوات الحل:
1. منتصف القطرين = (1, 1).
الناتج النهائي: الشكل ABCD متوازي أضلاع.
نهاية الفكرة التاسعة
`;

const STAGE2_PREP1_COORDINATES_SAMPLE = `
الفكرة الثالثة: المسافة بين نقطتين أفقياً ورأسياً | معرف الفكرة: idea-03
حاول بنفسك:
#3 في المستوى الإحداثي، مثل النقط A(-2, 5)، B(4, 5)، C(4, 1)، D(-2, 1)، ثم احسب محيط ومساحة الشكل المستطيل ABCD. | معرف السؤال: practice-03-03
#4 في المستوى الإحداثي، رؤوس المثلث ABC هي A(1, 4)، B(-3, -2)، C(5, -2)؛ احسب طول القاعدة BC والارتفاع الساقط من A عليها، ثم احسب مساحة المثلث ABC. | معرف السؤال: practice-03-04
تمارين الواجب المنزلي:
#1 [اختر] لكي يكون الشكل الرباعي ABCD متوازي أضلاع، يجب أن تكون نقطة منتصف القطر AC: (أ) تنطبق على منتصف BD (ب) تنطبق على منتصف AB (جـ) هي نقطة الأصل (د) عمودية على CD | معرف السؤال: homework-09-01
#2 [مقالي] مثل بيانياً في المستوى الإحداثي النقط A(1, 4)، B(-2, 1)، C(3, -2)، ثم اذكر اسم الربع الذي تقع فيه كل نقطة منها. | معرف السؤال: homework-01-03
#3 [مقالي] أوجد إحداثيي نقطة منتصف قطر الدائرة التي طرفا قطرها هما النقطتان A(-3, 8) و B(7, -2). | معرف السؤال: homework-06-04
#4 [مقالي] في الشكل المقابل إذا كانت النقط A(3, 1)، B(-1, 2)، C(1, -4)، D(5, -5) تمثل رؤوس شكل رباعي؛ بيّن بالبرهان الرياضي هل القطران ينصف كل منهما الآخر أم لا؟ | معرف السؤال: homework-09-04
نهاية الفكرة الثالثة
`;

describe("Prep 1 Coordinates & Universal Coordinate Plane Engine Regression", () => {
  it("1. Routes all Prep 1 Coordinate problems to analytic_coordinate_family (zero Euclidean hijacking, zero theoretical leaks, crisp SVG pills)", () => {
    const items = mergeBookletThreeStagesRepliesToPrintableItems({
      stage1Raw: STAGE1_PREP1_COORDINATES_SAMPLE,
      stage2Raw: STAGE2_PREP1_COORDINATES_SAMPLE,
      branchId: "analytic_geometry",
      branchNameAr: "الهندسة التحليلية",
      unitId: "u3",
      lessonId: "prep1-coord",
      lessonTitleArabic: "الإحداثيات",
      gradeId: "prep1",
      stage: "preparatory",
    });

    const byText = (a: string, b?: string) =>
      items.find((i) => {
        const clean = i.promptAr.replace(/\$/g, "");
        return clean.includes(a) && (!b || clean.includes(b));
      });

    const ex31 = byText("A(3, 2)", "D(1, 0)");
    expect(ex31?.geometryFigure?.familyId).toBe("analytic_coordinate_family");
    expect(ex31?.geometryFigure?.coordinateGrid?.enabled).toBe(true);

    const ex32 = byText("P(1, 3)");
    const svg32 = ex32?.geometryFigure
      ? projectGeometryFigureToSVGMarkup(ex32.geometryFigure, {
          editorialTextbookStyle: true,
          notationLanguage: "english",
          numeralMode: "western",
        })
      : ex32?.solutionRawSvgMarkup ?? "";
    expect(svg32).toContain("<svg");
    // تأكد من عدم وجود paint-order="stroke" على النصوص الإحداثية (منع تضاعف النصوص في PDF)
    expect(svg32).not.toContain('paint-order="stroke"');
    expect(svg32).toContain("<rect");
    expect(svg32).not.toContain("المساحة = ؟");

    // الفكرة 9 مثال 1 و 2 + الواجب 4: ترسم متوازي الأضلاع على الشبكة الإحداثية وليس كشكل إقليدي عادي
    const ex91 = byText("D(-2, 3)");
    expect(ex91?.geometryFigure?.familyId).toBe("analytic_coordinate_family");
    expect(ex91?.geometryFigure?.coordinateGrid?.enabled).toBe(true);

    const ex92 = byText("A(-3, -1)");
    expect(ex92?.geometryFigure?.familyId).toBe("analytic_coordinate_family");
    expect(ex92?.geometryFigure?.coordinateGrid?.enabled).toBe(true);

    const hw94 = byText("D(5, -5)");
    expect(hw94?.geometryFigure?.familyId).toBe("analytic_coordinate_family");
    expect(hw94?.geometryFigure?.coordinateGrid?.enabled).toBe(true);

    // ص 29 واجب 12: منتصف قطر الدائرة على الشبكة الإحداثية مع مركز مجهول دون تسريب
    const hw64 = byText("A(-3, 8)", "B(7, -2)");
    expect(hw64?.geometryFigure?.familyId).toBe("analytic_coordinate_family");
    expect(hw64?.geometryFigure?.coordinateGrid?.enabled).toBe(true);
    expect(hw64?.geometryFigure?.circles?.length).toBe(1);
    expect(hw64?.geometryFigure?.vertices.some((v) => v.label.includes("M(؟, ؟)"))).toBe(true);
    const svg64 = projectGeometryFigureToSVGMarkup(hw64!.geometryFigure!, { notationLanguage: "english" });
    expect(svg64).toContain("M(?, ?)");
    expect(svg64).not.toContain("؟");

    // ص 26 اختر 17: سؤال نظري لا يُرسم له أي شكل
    const hw91 = byText("لكي يكون الشكل الرباعي", "متوازي أضلاع");
    expect(hw91?.geometryFigure).toBeUndefined();
    expect(hw91?.rawSvgMarkup).toBeUndefined();

    // ص 5 تدريب 11 وص 27 مقالي 1: أسئلة «مثّل» تعطي شبكة فارغة للطالب دون تسريب الشكل في السؤال
    const pr33 = byText("D(-2, 1)");
    expect(pr33?.geometryFigure).toBeUndefined();
    expect(pr33?.blankStudentAxisSvgMarkup).toContain('data-blank-student-axis="true"');

    const hw13 = byText("مثل بيانياً في المستوى الإحداثي النقط");
    expect(hw13?.geometryFigure).toBeUndefined();
    expect(hw13?.blankStudentAxisSvgMarkup).toContain('data-blank-student-axis="true"');

    // الفكرة 7: المسألة العكسية للمنتصف لا تحسب منتصف M و A ولا تسرب B(6, -8)
    const ex72 = byText("M(4, -3)", "(2, 2)");
    expect(ex72?.geometryFigure?.familyId).toBe("analytic_coordinate_family");
    const labels72 = ex72?.geometryFigure?.vertices.map((v) => v.label).join(" ");
    expect(labels72).toContain("B(؟, ؟)");
    expect(labels72).not.toContain("(3, -0.5)");
    expect(labels72).not.toContain("(6, -8)");
  });

  it("2. Supports Transformations (Reflection, Translation, Rotation), Prep 3 Distance, Sec 1 Vectors & Trig/Rational", () => {
    const reflectQ = matchGeometryWithDiagnostics(
      "أوجد صورة المثلث ABC بالانعكاس في محور السينات حيث A(1, 2)، B(4, 2)، C(2, 5)",
      "refl_q",
      "english"
    );
    expect(reflectQ.decision).toBe("green");
    expect(reflectQ.figure?.vertices).toHaveLength(3); // لا يسرب الصورة في وضع السؤال

    const reflectSol = tryBuildAnyCoordinatePlaneFigure({
      figureId: "refl_sol",
      description: "ارسم صورة المثلث ABC بالانعكاس في محور السينات حيث A(1, 2)، B(4, 2)، C(2, 5)",
      notationLanguage: "english",
      includeSolvedTransformImage: true,
    });
    expect(reflectSol?.vertices.some((v) => v.label.includes("A'(1, -2)"))).toBe(true);

    const transSol = tryBuildAnyCoordinatePlaneFigure({
      figureId: "trans_sol",
      description: "أوجد صورة القطعة AB بالانتقال (x + 2, y - 3) حيث A(1, 4)، B(3, 1)",
      notationLanguage: "english",
      includeSolvedTransformImage: true,
    });
    expect(transSol?.vertices.some((v) => v.label.includes("A'(3, 1)"))).toBe(true);

    const rotSol = tryBuildAnyCoordinatePlaneFigure({
      figureId: "rot_sol",
      description: "أوجد صورة النقطة A(2, 3) بالدوران حول نقطة الأصل بزاوية 90°",
      notationLanguage: "english",
      includeSolvedTransformImage: true,
    });
    expect(rotSol?.vertices.some((v) => v.label.includes("A'(-3, 2)"))).toBe(true);

    const distDiag = matchGeometryWithDiagnostics(
      "أوجد البعد بين النقطتين A(1, 2) و B(4, 6) في المستوى الإحداثي",
      "dist_oblique",
      "english"
    );
    expect(distDiag.decision).toBe("green");
    expect(distDiag.figure?.angles.some((a) => a.isRightAngle)).toBe(true);

    const vecFig = tryBuildAnyCoordinatePlaneFigure({
      figureId: "vec_1",
      description: "ارسم متجه الموضع للنقطة A(3, 4) في المستوى الإحداثي",
      notationLanguage: "arabic",
    });
    expect(vecFig?.segments.some((s) => s.arrowAtEnd)).toBe(true);

    const trigFig = tryBuildAnyCoordinatePlaneFigure({
      figureId: "trig_fn",
      description: "مثل بيانياً منحنى الدالة y = 2 sin(x) على الشبكة",
      notationLanguage: "english",
    });
    expect(trigFig?.coordinateGrid?.curves?.length).toBeGreaterThan(0);

    const ratFig = tryBuildAnyCoordinatePlaneFigure({
      figureId: "rat_fn",
      description: "مثل بيانياً الدالة الكسرية f(x) = 2 / (x - 1)",
      notationLanguage: "english",
    });
    expect(ratFig?.coordinateGrid?.curves?.length).toBeGreaterThanOrEqual(2);
  });

  it("3. Fixes Ascending, Descending (هابط), and Dual Ogives + Construction Charts & Blank Grids", () => {
    const asc = matchAndRenderStatisticsFigure(
      "[رسم إحصائي: المنحنى المتجمع الصاعد؛ المجموعات: 10-, 20-, 30-؛ التكرارات: 5, 10, 5]",
      "asc_ogive",
      "western",
      "arabic"
    );
    expect(asc?.rawSvgMarkup).toContain("<path");
    expect(asc?.rawSvgMarkup).toContain('data-given-values="0"');

    const desc = matchAndRenderStatisticsFigure(
      "[رسم إحصائي: المنحنى المتجمع الهابط؛ المجموعات: 10-, 20-, 30-؛ التكرارات: 4, 8, 8]",
      "desc_ogive",
      "western",
      "arabic"
    );
    expect(desc?.branchId).toBe("stats_ascending_descending_ogive");
    expect(desc?.rawSvgMarkup).toContain("<path");

    const dual = matchAndRenderStatisticsFigure(
      "[رسم إحصائي: المنحنيان المتجمعان الصاعد والهابط لإيجاد الوسيط؛ المجموعات: 10-, 20-, 30-؛ التكرارات: 6, 10, 4]",
      "dual_ogive",
      "western",
      "arabic"
    );
    expect(dual?.rawSvgMarkup).toContain("الوسيط");

    const qs = parseNotebookLMExamQuestionsToIR({
      rawText: [
        "=== [سؤال: 1] ===",
        "النوع: مقالي",
        "النص: مثل البيانات الآتية بالمنحنى المتجمع الصاعد: المجموعات: 10-, 20-, 30-؛ التكرارات: 4, 6, 10.",
        "خطوات_الحل: المجموع الكلي = 20.",
      ].join("\n"),
      branchId: "statistics_probability",
      unitId: "u4",
      lessonId: "ogive-prep2",
      lessonTitleArabic: "المنحنى المتجمع الصاعد",
      gradeId: "prep2",
      stage: "preparatory",
    });
    expect(qs[0].attachedGeometryFigure).toBeUndefined();
    expect(qs[0].blankStudentAxisSvgMarkup).toContain('data-blank-student-axis="true"');
    expect(qs[0].solutionRawSvgMarkup).toContain("<svg");

    const graphSvg = projectCartesianGraphToSVGMarkup({
      xMin: -5,
      xMax: 5,
      yMin: -5,
      yMax: 5,
      functions: [{ kind: "linear", a: 1, b: 1, c: 0 }],
      points: [{ x: 0, y: 1, label: "A" }, { x: -2, y: -1, label: "B" }],
    });
    expect(graphSvg).not.toContain('paint-order="stroke"');
    expect(graphSvg).toContain("<rect");
  });
});
