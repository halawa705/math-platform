import { describe, expect, it } from "vitest";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";

const TRIG_PREAMBLE = `### جدول النسب المثلثية للزوايا الخاصة (\\(30^\\circ, 60^\\circ, 45^\\circ\\))

| قياس الزاوية | \\(\\sin\\) (الجيب) | \\(\\cos\\) (جيب التمام) | \\(\\tan\\) (الظل) |
| :---: | :---: | :---: | :---: |
| \\(30^\\circ\\) | \\(\\frac{1}{2}\\) | \\(\\frac{\\sqrt{3}}{2}\\) | \\(\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}\\) |
| \\(45^\\circ\\) | \\(\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}\\) | \\(\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}\\) | \\(1\\) |

---
`;

describe("Prep-3 Unit-3 Geometry & Trigonometry Real Output Regression", () => {
  it("drops leading reference tables across Stage 1/2/3 without shifting essay numbers or solutions", () => {
    const stage1 =
      TRIG_PREAMBLE +
      `
#5 [شكل: {"template":"quadrilateral","subtype":"rectangle","vertices":["A","B","C","D"],"sides":{"AB":"27","BC":"36"}}] المستطيل ABCD يشابه المستطيل EFGH، أوجد قيمة x:
(أ) \\(27\\)
(ب) \\(12\\)
(جـ) \\(18\\)
(د) \\(32\\)
الإجابة الصحيحة: (جـ) \\(18\\)

#6 العمود المرسوم من رأس القائمة لمثلث قائم الزاوية على الوتر يقسمه إلى مثلثين:
(أ) متطابقين
(ب) منفرجي الزاوية
(جـ) حادي الزوايا
(د) متشابهين
الإجابة الصحيحة: (د) \\(متشابهين\\)

#9 [شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"A","altitudeFrom":"A","asked":"AD"}] مثلث ABC قائم في A و AD عمودي على BC:
(أ) \\(13\\) سم
(ب) \\(36\\) سم
(جـ) \\(6\\) سم
(د) \\(5\\) سم
الإجابة الصحيحة: (جـ) \\(6\\) سم

#16 لأي زاوية حادة قياسها \\(\\theta\\) في المثلث القائم الزاوية، أي العلاقات الآتية صحيحة دائماً؟
(أ) \\(\\tan \\theta = \\sin \\theta \\times \\cos \\theta\\)
(ب) \\(\\tan \\theta = \\frac{\\sin \\theta}{\\cos \\theta}\\)
(جـ) \\(\\sin \\theta = \\frac{\\cos \\theta}{\\tan \\theta}\\)
(د) \\(\\cos \\theta = \\frac{\\sin \\theta}{\\tan \\theta}\\)
الإجابة الصحيحة: (ب) \\(\\tan \\theta = \\frac{\\sin \\theta}{\\cos \\theta}\\)

#31 [شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"C","sides":{"AC":"5","BC":"5"},"equalSides":["AC","BC"]}] مثلث ABC متساوي الساقين وقائم الزاوية في C:
(أ) \\(\\frac{1}{2}\\)
(ب) \\(2\\)
(جـ) \\(\\frac{1}{\\sqrt{3}}\\)
(د) \\(1\\)
الإجابة الصحيحة: (د) \\(1\\)
`;

    const stage2 =
      TRIG_PREAMBLE +
      `
#1 [شكل: {"template":"quadrilateral","subtype":"general","vertices":["A","B","C","D"],"sides":{"AB":"32","BC":"40","CD":"16"}}] المضلع ABCD يشابه EFGH.

#2 مضلعان متشابهان النسبة بين محيطيهما \\(3 : 5\\)، فإذا كان مجموع مساحتيهما \\(136\\) سم\\(^2\\)، فأوجد مساحة كل منهما.
`;

    const stage3 =
      TRIG_PREAMBLE +
      `
حل السؤال #1:
خطوات الحل: - حساب معامل التشابه: $k = \\frac{CD}{GH} = \\frac{16}{12} = \\frac{4}{3}$
الناتج النهائي: $\\text{معامل التشابه: } \\frac{4}{3}$

حل السؤال #2:
خطوات الحل: - مساحة الأول $36$ سم$^2$ ومساحة الثاني $100$ سم$^2$
الناتج النهائي: $36\\text{ سم}^2، 100\\text{ سم}^2$
`;

    const items = mergeFinalReviewThreeStagesToPrintableItems({
      stage1Raw: stage1,
      stage2Raw: stage2,
      stage3Raw: stage3,
      branchId: "plane_geometry",
      branchNameAr: "الهندسة",
      titleArabic: "الوحدة 3",
      gradeId: "prep_3",
    });

    expect(items).toHaveLength(7);
    expect(items[0].geometryFigure).toBeDefined();
    expect(items[1].geometryFigure).toBeUndefined();
    expect(items[2].geometryFigure?.angles.filter((a) => a.isRightAngle)).toHaveLength(2);
    expect(items[3].geometryFigure).toBeUndefined();
    expect(items[4].geometryFigure?.segments.filter((s) => s.tickMarks === 1)).toHaveLength(2);
    expect(items[5].promptAr).not.toContain("جدول النسب المثلثية");
    expect(items[5].solutionStepsAr?.[0]).toContain("\\frac{16}{12}");
    expect(items[6].solutionStepsAr?.[0]).toContain("36");
  });

  it("renders Thales, circle secants, and coordinate triangles cleanly via structured [شكل: {...}]", () => {
    const thales = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[3,6],"B":[0,0],"C":[6,0]},"constructions":[{"op":"point_on_segment","id":"D","from":"A","to":"B","ratio":0.5},{"op":"parallel_point","id":"E","origin":"D","vecFrom":"B","vecTo":"C","scale":0.5}],"segments":[{"from":"A","to":"B"},{"from":"B","to":"C","parallel":1},{"from":"A","to":"C"},{"from":"D","to":"E","parallel":1}],"polygons":[["A","B","C"]]}]`,
      figureId: "u3_thales",
    });
    expect(thales.figure?.segments.filter((s) => s.parallelArrows)).toHaveLength(2);

    const gridTri = resolveStructuredFigureFromInput({
      rawText: `[شكل: {"template":"geometry_scene","points":{"A":[1,2],"B":[5,4],"C":[3,8]},"grid":true,"polygons":[["A","B","C"]]}]`,
      figureId: "u3_grid",
    });
    expect(gridTri.figure?.coordinateGrid?.enabled).toBe(true);
    expect(projectGeometryFigureToSVGMarkup(gridTri.figure!)).toContain("<svg");
  });

  it("heals nested \\text{ (أو } ... \\text{)} equations cleanly and wraps both sides in $...$", () => {
    const out = canonicalizeMathText("\\(y = -\\frac{2}{3}x - 3 \\text{ (أو } 2x + 3y + 9 = 0\\text{)}\\)");
    expect(out).not.toContain("{ ");
    expect(out).toContain("(أو");
    expect(out).toContain("$y = -\\frac{2}{3}x - 3$");
    expect(out).toContain("$2x + 3y + 9 = 0$");
  });

  it("provides vibrant harmonized solutionStrip tokens across all 7 color themes", () => {
    const themes: readonly PrintColorThemeId[] = [
      "sky_editorial",
      "royal_indigo",
      "emerald_moasser",
      "math_teal",
      "amber_gold",
      "navy_gold",
      "photocopy_black",
    ];
    for (const tid of themes) {
      const p = resolvePrintThemePalette(tid);
      expect(p.solutionStripBgHex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(p.solutionStripBorderHex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(p.solutionStripTextHex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(p.solutionStripGradientCss).toContain("linear-gradient(");
    }
  });
});
