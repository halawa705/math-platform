import { describe, expect, it } from "vitest";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";
import { matchGeometryWithDiagnostics } from "../geometry-engine/natural-arabic-geometry-matcher";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { computeGeometryFigureAspect } from "../pdf-layout-engine/question-figure-box-size";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { resolvePrintThemePalette } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";
import { buildHourglassIntersectionFigure } from "../geometry-engine/similarity-family/hourglass-intersection-parametric-builder";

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
#5 [رسم هندسي: المستطيل \\(ABCD \\sim\\) المستطيل \\(EFGH\\) ; \\(AB = 27\\) سم ; \\(BC = 36\\) سم ; \\(FG = 24\\) سم ; \\(EF = x\\) سم ; المطلوب: قيمة \\(x\\)]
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
الإجابة الصحيحة: (د) متشابهين

#9 [رسم هندسي: مثلث \\(ABC\\) قائم في \\(A\\) ; \\(AD \\perp BC\\) ; \\(D \\in BC\\) ; \\(BD = 4\\) سم ; \\(CD = 9\\) سم ; المطلوب: طول \\(AD\\)]
(أ) \\(13\\) سم
(ب) \\(36\\) سم
(جـ) \\(6\\) سم
(د) \\(5\\) سم
الإجابة الصحيحة: (جـ) \\(6\\) سم

#15 [رسم هندسي: المثلث \\(A'B'C'\\) صورة المثلث \\(ABC\\) بتمدد مركزه \\(B\\) ; \\(B, A', A\\) على استقامة واحدة ; \\(BA' = 15\\) سم ; \\(BA = 6\\) سم ; المطلوب: معامل التمدد \\(k\\)]
(أ) \\(\\frac{5}{2}\\)
(ب) \\(\\frac{2}{5}\\)
(جـ) \\(\\frac{3}{5}\\)
(د) \\(\\frac{5}{3}\\)
الإجابة الصحيحة: (أ) \\(\\frac{5}{2}\\)

#16 لأي زاوية حادة قياسها \\(\\theta\\) في المثلث القائم الزاوية، أي العلاقات الآتية صحيحة دائماً؟
(أ) \\(\\tan \\theta = \\sin \\theta \\times \\cos \\theta\\)
(ب) \\(\\tan \\theta = \\frac{\\sin \\theta}{\\cos \\theta}\\)
(جـ) \\(\\sin \\theta = \\frac{\\cos \\theta}{\\tan \\theta}\\)
(د) \\(\\cos \\theta = \\frac{\\sin \\theta}{\\tan \\theta}\\)
الإجابة الصحيحة: (ب) \\(\\tan \\theta = \\frac{\\sin \\theta}{\\cos \\theta}\\)

#31 إذا كان \\(ABC\\) مثلثاً متساوي الساقين وقائم الزاوية في \\(C\\)، فما قيمة \\(\\tan B\\)؟
(أ) \\(\\frac{1}{2}\\)
(ب) \\(2\\)
(جـ) \\(\\frac{1}{\\sqrt{3}}\\)
(د) \\(1\\)
الإجابة الصحيحة: (د) \\(1\\)
`;

    const stage2 =
      TRIG_PREAMBLE +
      `
#1 [رسم هندسي: المضلع \\(ABCD \\sim\\) المضلع \\(EFGH\\) ; \\(AB = 32\\) سم ; \\(BC = 40\\) سم ; \\(CD = 16\\) سم ; \\(DA = x\\) سم ; \\(EF = 24\\) سم ; \\(FG = y\\) سم ; \\(GH = 12\\) سم ; \\(HE = 18\\) سم ; المطلوب: إيجاد معامل تشابه \\(ABCD\\) إلى \\(EFGH\\)، وحساب قيمتي \\(x\\) و \\(y\\)، وإيجاد النسبة بين محيطيهما]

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

    expect(items).toHaveLength(8);
    expect(items[0].id).toBe("rev-mcq-1");
    expect(items[0].geometryFigure).toBeDefined();
    expect(items[1].geometryFigure).toBeUndefined(); // MCQ #6 verbal theorem
    expect(items[2].geometryFigure?.angles.filter((a) => a.isRightAngle)).toHaveLength(2); // MCQ #9 Euclid
    expect(items[3].geometryFigure?.titleArabic).toContain("التمدد"); // MCQ #15 Dilation
    expect(items[4].geometryFigure).toBeUndefined(); // MCQ #16 general trig identity
    expect(items[5].geometryFigure?.segments.filter((s) => s.tickMarks === 1)).toHaveLength(2); // MCQ #31 isosceles right

    expect(items[6].id).toBe("rev-essay-1");
    expect(items[6].promptAr).toContain("المضلع");
    expect(items[6].promptAr).not.toContain("جدول النسب المثلثية");
    expect(items[6].geometryFigure).toBeDefined();
    expect(items[6].solutionStepsAr?.[0]).toContain("\\frac{16}{12}");
    expect(items[7].solutionStepsAr?.[0]).toContain("36");
  });

  it("renders accurate Prep-3 figures cleanly without missing diagrams or proof spoilers", () => {
    const cases: readonly { name: string; prompt: string; check: (res: ReturnType<typeof matchGeometryWithDiagnostics>) => void }[] = [
      {
        name: "Essay #3 Thales DE // BC",
        prompt: "[رسم هندسي: مثلث $ABC$ ; $D \\in AB$ ; $E \\in AC$ ; $DE // BC$ ; $AD = 4$ سم ; $DB = 6$ سم ; $AE = 3$ سم ; $BC = 15$ سم ; المطلوب: إثبات أن $\\Delta ADE \\sim \\Delta ABC$، ثم إيجاد طولي $EC$ و $DE$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.segments.filter((s) => s.parallelArrows)).toHaveLength(2);
        },
      },
      {
        name: "Essay #4 Antiparallel AED = B",
        prompt: "[رسم هندسي: مثلث $ABC$ ; $D \\in AB$ ; $E \\in AC$ ; $m(\\angle AED) = m(\\angle B)$ ; $AD = 3$ سم ; $BD = 5$ سم ; $AE = 4$ سم ; المطلوب: أثبت أن $\\Delta ADE \\sim \\Delta ACB$، ثم احسب طول القطعة المستقيمة $EC$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.angles.filter((a) => a.markSymbol === "arc")).toHaveLength(2);
          expect(res.figure?.segments.filter((s) => s.parallelArrows)).toHaveLength(0);
        },
      },
      {
        name: "Essay #7 Hourglass prove AC // BD (no parallel spoiler)",
        prompt: "[رسم هندسي: $AB \\cap CD = \\{E\\}$ ; $EA = 4$ سم ; $EB = 6$ سم ; $EC = 3$ سم ; $ED = 8$ سم ; المطلوب: أثبت أن $\\Delta EAC \\sim \\Delta EDB$، ثم أثبت أن $AC // BD$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.segments.filter((s) => s.parallelArrows)).toHaveLength(0);
        },
      },
      {
        name: "Essay #8 BDE ~ BCA side ratio proof (no angle spoiler)",
        prompt: "[رسم هندسي: مثلث $ABC$ ; $D \\in AB$ ; $E \\in BC$ ; $BD = 2$ سم ; $DA = 4$ سم ; $BE = 3$ سم ; $EC = 1$ سم ; المطلوب: أثبت أن $\\Delta BDE \\sim \\Delta BCA$، واستنتج أن الشكل $ADEC$ رباعي دائري]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.angles.filter((a) => a.markSymbol === "arc")).toHaveLength(0);
        },
      },
      {
        name: "Essay #9 Circle external secants (no leak of 9)",
        prompt: "[رسم هندسي: دائرة مركزها $M$ ; $AB$ و $CD$ وتران متقاطعان خارج الدائرة في النقطة $E$ ; $A, B, E$ على استقامة واحدة ; $C, D, E$ على استقامة واحدة ; $EB = 4$ سم ; $AB = 5$ سم ; $ED = 3$ سم ; المطلوب: أثبت أن $\\Delta EAD \\sim \\Delta ECB$، ثم أوجد طول الوتر $CD$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.circles).toHaveLength(1);
        },
      },
      {
        name: "Essay #12 Triangle Dilation from A",
        prompt: "[رسم هندسي: المثلث $A'B'C'$ صورة المثلث $ABC$ بتمدد مركزه النقطة $A$ ; $A, B, B'$ على استقامة واحدة ; $A, C, C'$ على استقامة واحدة ; $B'C' // BC$ ; $AB = 5$ سم ; $BB' = 10$ سم ; $BC = 4$ سم ; المطلوب: حدد معامل التمدد، ثم أوجد طول الضلع $B'C'$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          const svg = projectGeometryFigureToSVGMarkup(res.figure!, { numeralMode: "western", notationLanguage: "english" });
          expect(svg.includes("B&#39;") || svg.includes("B'")).toBe(true);
        },
      },
      {
        name: "Essay #14 AD:DB = 3:2 & Area ADE = 18 (no fake 3 cm on DB)",
        prompt: "[رسم هندسي: مثلث $ABC$ ; رسم $DE // BC$ يقطع $AB$ في $D$ ويقطع $AC$ في $E$ ; فإذا كانت مساحة $\\Delta ADE = 18$ سم² وكان $AD : DB = 3 : 2$ ; المطلوب: احسب مساحة شبه المنحرف $DBCE$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.interiorBadges?.some((b) => b.text.includes("18"))).toBe(true);
          expect(res.figure?.segments.every((s) => s.lengthLabel === undefined)).toBe(true);
        },
      },
      {
        name: "Essay #15 Two-object shadow similarity",
        prompt: "برج اتصالات رأسي يلقي ظلاً على أرض أفقية طوله $24$ متراً، وفي نفس اللحظة كان طول ظل عمود إنارة رأسي مجاور ارتفاعه $3$ أمتار يساوي $4$ أمتار. احسب ارتفاع برج الاتصالات مستخدماً تشابه المثلثات.",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.polygons).toHaveLength(2);
        },
      },
      {
        name: "Essay #27 Rectangle ABCD (no area badge leak)",
        prompt: "[رسم هندسي: مستطيل $ABCD$ فيه $AB = 15$ سم ; $AC = 25$ سم ; المطلوب: أوجد طول $BC$، ثم احسب قياس $\\angle BAC$ بالدرجات والدقائق، ومساحة المستطيل $ABCD$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.interiorBadges ?? []).toHaveLength(0);
        },
      },
      {
        name: "Essay #37 Equilateral triangle with altitude AD perp BC",
        prompt: "[رسم هندسي: مثلث $ABC$ متساوي الأضلاع طول ضلعه $12$ سم ; $AD \\perp BC$ ; $D \\in BC$ ; المطلوب: أوجد أطوال أضلاع المثلث $ABD$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.segments.filter((s) => s.tickMarks === 1)).toHaveLength(3);
        },
      },
      {
        name: "Essay #43 Coordinate triangle Quadrant I wide aspect",
        prompt: "[رسم هندسي: النقط $A(1, 2)$، $B(5, 4)$، $C(3, 8)$ هي رؤوس مثلث $ABC$ ; المطلوب: أثبت باستخدام الميل أن المثلث $ABC$ قائم الزاوية في $B$]",
        check: (res) => {
          expect(res.decision).toBe("green");
          expect(res.figure?.coordinateGrid?.quadrantMode).toBe("first_quadrant");
          expect(computeGeometryFigureAspect(res.figure!)).toBeGreaterThanOrEqual(1.15);
        },
      },
    ];

    for (const c of cases) {
      const res = matchGeometryWithDiagnostics(c.prompt, "u3_case", "english");
      expect(res.figure, c.name).toBeDefined();
      c.check(res);
    }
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

  it("scales T1 smaller than T2 for AB = 1/4 DE (Q11) and opens hourglass angle (Essay Q30)", () => {
    const q11 = matchGeometryWithDiagnostics(
      "[رسم هندسي: \\Delta ABC \\sim \\Delta DEF ; AB = \\frac{1}{4} DE ; المطلوب: محيط المثلث]",
      "q11_scale",
      "english"
    );
    expect(q11.figure).toBeDefined();
    const xs1 = q11.figure!.vertices.slice(0, 3).map((v) => v.position.x);
    const xs2 = q11.figure!.vertices.slice(3, 6).map((v) => v.position.x);
    expect(Math.max(...xs1) - Math.min(...xs1)).toBeLessThan(Math.max(...xs2) - Math.min(...xs2));

    const q30 = buildHourglassIntersectionFigure({
      figureId: "q30_hg",
      notationLanguage: "english",
      intersectionVertex: "E",
      tri1Endpoints: ["A", "C"],
      tri2Endpoints: ["B", "D"],
      hasParallel: false,
      givenLengths: new Map([
        ["AE", { text: "4", numeric: 4 }],
        ["BE", { text: "6", numeric: 6 }],
        ["CE", { text: "3", numeric: 3 }],
        ["DE", { text: "8", numeric: 8 }],
      ]),
    });
    const vE = q30.vertices.find((v) => v.label === "E")!.position;
    const vA = q30.vertices.find((v) => v.label === "A")!.position;
    const vC = q30.vertices.find((v) => v.label === "C")!.position;
    const angDeg =
      (Math.acos(
        ((vA.x - vE.x) * (vC.x - vE.x) + (vA.y - vE.y) * (vC.y - vE.y)) /
          (Math.hypot(vA.x - vE.x, vA.y - vE.y) * Math.hypot(vC.x - vE.x, vC.y - vE.y))
      ) *
        180) /
      Math.PI;
    expect(angDeg).toBeGreaterThanOrEqual(70);
    expect(angDeg).toBeLessThanOrEqual(100);
  });
});
