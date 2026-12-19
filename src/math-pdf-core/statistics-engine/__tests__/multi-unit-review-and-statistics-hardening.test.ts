import { describe, it, expect, beforeEach } from "vitest";
import {
  buildStandardDocumentTitleSSOT,
  saveImportedCurriculumUnitsSSOT,
  deleteAllCurriculumUnitsSSOT,
  type CurriculumUnitNode,
} from "../../ssot/curriculum-hierarchy-ssot";
import { buildFinalReviewNotebookLMPrompt } from "../../prompts/final-review-prompt-builder";
import { buildOfficialExamNotebookLMPrompt } from "../../prompts/official-exam-prompt-builder";
import { buildOnlineExamNotebookLMPrompt } from "../../prompts/online-exam-prompt-builder";
import { buildExamFormsNotebookLMPrompt } from "../../prompts/exam-forms-notebooklm-prompt-builder";
import { buildWorksheetDrillNotebookLMPrompt } from "../../prompts/worksheet-drill-prompt-builder";
import { buildStructuredStatisticsFigure } from "../../structured-figures/structured-statistics-figure-builder";
import { normalizeRawStructuredStatsSpec } from "../../structured-figures/structured-stats-spec-normalizer";
import { computeCleanStatAxisBoundsAndStep } from "../clean-stat-axis-step-solver";
import { classifyEditorialSlotTier } from "../../pdf-layout-engine/modern-editorial-adaptive-columns-solver";
import type { PrintableMathQuestionItem } from "../../pdf-layout-engine/a4-vector-html-sheet-renderer";

const PREP3_FOUR_UNITS: readonly CurriculumUnitNode[] = [
  {
    id: "prep-3-t1-u1",
    gradeId: "prep-3",
    termNumber: 1,
    branchId: "numbers",
    orderIndex: 1,
    titleArabic: "الأعداد والعمليات عليها",
    lessons: [
      { id: "prep-3-t1-u1-l1", unitId: "prep-3-t1-u1", orderIndex: 1, titleArabic: "الجذور التربيعية والتكعيبية", coreConcepts: [] },
      { id: "prep-3-t1-u1-l2", unitId: "prep-3-t1-u1", orderIndex: 2, titleArabic: "الفترات والعمليات عليها", coreConcepts: [] },
    ],
  },
  {
    id: "prep-3-t1-u2",
    gradeId: "prep-3",
    termNumber: 1,
    branchId: "algebra",
    orderIndex: 2,
    titleArabic: "الجبر",
    lessons: [1, 2, 3, 4, 5, 6].map((n) => ({
      id: `prep-3-t1-u2-l${n}`,
      unitId: "prep-3-t1-u2",
      orderIndex: n,
      titleArabic: `درس جبر ${n}`,
      coreConcepts: [],
    })),
  },
  {
    id: "prep-3-t1-u3",
    gradeId: "prep-3",
    termNumber: 1,
    branchId: "plane_geometry",
    orderIndex: 3,
    titleArabic: "الهندسة",
    lessons: [1, 2, 3, 4, 5, 6, 7].map((n) => ({
      id: `prep-3-t1-u3-l${n}`,
      unitId: "prep-3-t1-u3",
      orderIndex: n,
      titleArabic: `درس هندسة ${n}`,
      coreConcepts: [],
    })),
  },
  {
    id: "prep-3-t1-u4",
    gradeId: "prep-3",
    termNumber: 1,
    branchId: "statistics_probability",
    orderIndex: 4,
    titleArabic: "الإحصاء",
    lessons: [
      { id: "prep-3-t1-u4-l1", unitId: "prep-3-t1-u4", orderIndex: 1, titleArabic: "التشتت والانحراف المعياري", coreConcepts: [] },
    ],
  },
];

describe("Multi-unit titles, prompts, statistics hardening, and essay layout", () => {
  beforeEach(() => {
    deleteAllCurriculumUnitsSSOT();
    saveImportedCurriculumUnitsSSOT(PREP3_FOUR_UNITS);
  });

  describe("1. Multi-unit & full-curriculum document title SSOT", () => {
    it("never injects the first unit name when full curriculum is selected in Prep-3", () => {
      const title = buildStandardDocumentTitleSSOT({
        gradeId: "prep-3",
        unitTitleInput: "",
        lessonTitleInput: "كامل وحدات ودروس المنهج المقرر",
        omitLessonOrder: true,
      });
      expect(title).toBe("3ع - كامل وحدات ودروس المنهج المقرر");
      expect(title).not.toContain("الأعداد والعمليات عليها");
    });

    it("handles full-curriculum and multi-unit scopes across other grades", () => {
      for (const [gradeId, code] of [
        ["prim-6", "6ب"],
        ["prep-1", "1ع"],
        ["prep-2", "2ع"],
        ["sec-1", "1ث"],
      ] as const) {
        const title = buildStandardDocumentTitleSSOT({
          gradeId,
          unitTitleInput: "",
          lessonTitleInput: "كامل وحدات ودروس المنهج المقرر",
          omitLessonOrder: true,
        });
        expect(title).toBe(`${code} - كامل وحدات ودروس المنهج المقرر`);
      }
    });
  });

  describe("2. Multi-unit NotebookLM prompts prevent single-branch collapse", () => {
    const allUnitIds = PREP3_FOUR_UNITS.map((u) => u.id);
    const allLessonIds = PREP3_FOUR_UNITS.flatMap((u) => u.lessons.map((l) => l.id));

    it("Stage 1 & Stage 2 Final Review prompts list all 4 units with exact proportional quotas even if last-clicked branch is statistics", () => {
      const s1 = buildFinalReviewNotebookLMPrompt({
        reviewScope: "final_exam_night_capsule",
        stageNumber: 1,
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "statistics_probability",
        units: PREP3_FOUR_UNITS,
        selectedUnitIds: allUnitIds,
        selectedLessonIds: allLessonIds,
        coveredUnitsTitlesArabic: ["الأعداد والعمليات عليها"],
        targetedScopeArabic: "كامل وحدات ودروس المنهج المقرر",
        totalReviewQuestionsCount: 90,
        mcqCount: 40,
        essayCount: 50,
      });

      expect(s1).toContain("الرياضيات الشاملة");
      expect(s1).toContain("الوحدة 1 (الأعداد والعمليات عليها)");
      expect(s1).toContain("الوحدة 2 (الجبر)");
      expect(s1).toContain("الوحدة 3 (الهندسة)");
      expect(s1).toContain("الوحدة 4 (الإحصاء)");
      expect(s1).toContain("توزيع الأسئلة الإلزامي على الوحدات");
      // 40 questions weighted by 2:6:7:1 -> exact 5, 15, 17.5, 2.5 -> Hamilton tie-break: 5, 15, 18, 2 (sum = 40)
      expect(s1).toContain("5 أسئلة");
      expect(s1).toContain("15 سؤالاً");
      expect(s1).toContain("18 سؤالاً");
      expect(s1).toContain("سؤالان");
      // Must include geometry + stats guidance, NOT stats-only
      expect(s1).toContain("triangle");
      expect(s1).toContain("box_plot");
      expect(s1).toContain("frequency_table");

      const s2 = buildFinalReviewNotebookLMPrompt({
        reviewScope: "final_exam_night_capsule",
        stageNumber: 2,
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "statistics_probability",
        units: PREP3_FOUR_UNITS,
        selectedUnitIds: allUnitIds,
        selectedLessonIds: allLessonIds,
        coveredUnitsTitlesArabic: [],
        targetedScopeArabic: "كامل وحدات ودروس المنهج المقرر",
        totalReviewQuestionsCount: 90,
        mcqCount: 40,
        essayCount: 50,
      });
      expect(s2).toContain("الرياضيات الشاملة");
      expect(s2).toContain("الوحدة 2 (الجبر)");
      expect(s2).toContain("الوحدة 3 (الهندسة)");
      expect(s2).toContain("توزيع الأسئلة الإلزامي على الوحدات");
    });

    it("official exam, online exam, exam forms, and worksheet prompts use comprehensive header across multiple branches", () => {
      const official = buildOfficialExamNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "statistics_probability",
        units: PREP3_FOUR_UNITS,
        selectedUnitIds: allUnitIds,
        selectedLessonIds: allLessonIds,
        targetedLessonTitlesArabic: [],
        targetedScopeArabic: "كامل وحدات ودروس المنهج المقرر",
        mcqQuestionsCount: 10,
        essayAndProofQuestionsCount: 6,
        totalMarks: 28,
        durationTextArabic: "ساعتان",
        difficultyProfile: "standard_balanced",
      });
      expect(official).toContain("الرياضيات الشاملة");
      expect(official).toContain("الوحدة 3 (الهندسة)");

      const online = buildOnlineExamNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "numbers",
        units: PREP3_FOUR_UNITS,
        selectedUnitIds: allUnitIds,
        selectedLessonIds: allLessonIds,
        targetedLessonTitlesArabic: [],
        targetedScopeArabic: "كامل وحدات ودروس المنهج المقرر",
        mcqQuestionsCount: 12,
        shortAnswerQuestionsCount: 4,
        totalMarks: 16,
        durationTextArabic: "45 دقيقة",
        difficultyProfile: "standard_balanced",
      });
      expect(online).toContain("الرياضيات الشاملة");

      const forms = buildExamFormsNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        termNumber: 1,
        branchId: "statistics_probability",
        scopeKind: "end_of_term",
        scopeDescriptionArabic: "كامل وحدات ودروس المنهج المقرر",
        units: PREP3_FOUR_UNITS,
        selectedUnitIds: allUnitIds,
        selectedLessonIds: allLessonIds,
        formsCount: 2,
        mcqQuestionsCount: 10,
        essayAndProofQuestionsCount: 6,
        totalMarksPerForm: 28,
        durationTextArabic: "ساعتان",
        difficultyProfile: "standard_balanced",
      });
      expect(forms).toContain("الرياضيات الشاملة");
      expect(forms).toContain("الوحدة 2 (الجبر)");

      const worksheet = buildWorksheetDrillNotebookLMPrompt({
        gradeId: "prep-3",
        gradeNameArabic: "الصف الثالث الإعدادي",
        branchId: "statistics_probability",
        units: PREP3_FOUR_UNITS,
        selectedUnitIds: allUnitIds,
        selectedLessonIds: allLessonIds,
        lessonTitleArabic: "مراجعة عامة",
        targetedScopeArabic: "كامل وحدات ودروس المنهج المقرر",
        quickMcqCount: 8,
        quickEssayCount: 4,
        durationMinutes: 30,
      });
      expect(worksheet).toContain("الرياضيات الشاملة");
      expect(worksheet).toContain("الوحدة 3 (الهندسة)");
    });
  });

  describe("3. Frequency & completion tables hardening", () => {
    it("preserves all 3 columns on Essay #29 blank completion table with NO bogus total column or 0", () => {
      const fig = buildStructuredStatisticsFigure(
        {
          template: "frequency_table",
          headers: ["x", "x - x̄", "(x - x̄)²"],
          rows: [
            ["12", "", ""],
            ["14", "", ""],
            ["15", "", ""],
            ["19", "", ""],
          ],
        },
        "fig-essay-29",
        "english"
      );
      expect(fig?.rawSvgMarkup).toBeTruthy();
      const svg = fig!.rawSvgMarkup!;
      expect(svg).toContain("(x - x̄)²");
      expect(svg).not.toContain("المجموع");
      expect(svg).not.toContain("جدول التوزيع التكراري");
      expect(svg).toContain("جدول البيانات");
    });

    it("preserves all 5 columns on an unseen Standard Deviation completion table", () => {
      const fig = buildStructuredStatisticsFigure(
        {
          template: "frequency_table",
          headers: ["x", "f", "x·f", "x - x̄", "(x - x̄)²·f"],
          rows: [
            ["2", 1, "", "", ""],
            ["4", 3, "", "", ""],
            ["6", 4, "", "", ""],
          ],
        },
        "fig-5col",
        "english"
      );
      const svg = fig!.rawSvgMarkup!;
      expect(svg).toContain("x·f");
      expect(svg).toContain("x - x̄");
      expect(svg).toContain("(x - x̄)²·f");
      expect(svg).not.toContain("المجموع");
    });

    it("isolates RTL class intervals like 35-, 0-, 60- with LTR bidi-override directly on <text>", () => {
      const fig = buildStructuredStatisticsFigure(
        {
          template: "frequency_table",
          headers: ["المجموعات", "التكرار"],
          rows: [
            ["0-", 3],
            ["35-", 10],
            ["60-", 5],
          ],
        },
        "fig-intervals",
        "english"
      );
      const svg = fig!.rawSvgMarkup!;
      expect(svg).toMatch(/<text[^>]*direction="ltr"[^>]*unicode-bidi="bidi-override"[^>]*>35-<\/text>/);
      expect(svg).toMatch(/<text[^>]*direction="ltr"[^>]*unicode-bidi="bidi-override"[^>]*>0-<\/text>/);
      expect(svg).toMatch(/<text[^>]*direction="ltr"[^>]*unicode-bidi="bidi-override"[^>]*>60-<\/text>/);
    });

    it("renders explicit total column when frequencies contain unknown k / a, b and total is provided", () => {
      const fig = buildStructuredStatisticsFigure(
        {
          template: "frequency_table",
          headers: ["المجموعات", "التكرار"],
          rows: [
            ["0-", 3],
            ["4-", "a"],
            ["8-", 7],
            ["12-", "b"],
            ["16-", 9],
          ],
          total: 25,
        },
        "fig-total-25",
        "english"
      );
      const svg = fig!.rawSvgMarkup!;
      expect(svg).toContain("المجموع");
      expect(svg).toContain(">25<");
    });
  });

  describe("4. Clean dot plot & box plot axis solver and enhancements", () => {
    it("produces exact clean ticks 10,20,...,80 for Essay #13 dot plot (never 17,24,31)", () => {
      const fig = buildStructuredStatisticsFigure(
        {
          template: "dot_plot",
          counts: { "10": 1, "20": 2, "30": 1, "40": 3, "50": 1, "60": 1, "70": 2, "80": 1 },
        },
        "fig-dot-13",
        "english"
      );
      const svg = fig!.rawSvgMarkup!;
      for (const expectedTick of ["10", "20", "30", "40", "50", "60", "70", "80"]) {
        expect(svg).toContain(`>${expectedTick}</text>`);
      }
      expect(svg).not.toContain(">17</text>");
      expect(svg).not.toContain(">24</text>");
      expect(svg).not.toContain(">31</text>");
    });

    it("handles unseen decimal and 5-step scales cleanly", () => {
      expect(computeCleanStatAxisBoundsAndStep([1.5, 2.0, 2.5, 3.0]).step).toBe(0.5);
      expect(computeCleanStatAxisBoundsAndStep([5, 10, 15, 20, 25, 30, 50]).step).toBe(5);
    });

    it("renders unknown symbolic label k on box_plot in red (#C81E1E)", () => {
      const fig = buildStructuredStatisticsFigure(
        {
          template: "box_plot",
          min: 10,
          q1: 18,
          median: 24,
          q3: 40,
          max: 55,
          q3Label: "k",
        },
        "fig-box-k",
        "english"
      );
      const svg = fig!.rawSvgMarkup!;
      expect(svg).toMatch(/fill="#C81E1E"[^>]*>k<\/text>/);
    });

    it("renders dual comparison box plot with both series labels on a shared clean axis", () => {
      const normalized = normalizeRawStructuredStatsSpec({
        template: "box_plot",
        label: "العلوم",
        min: 10,
        q1: 18,
        median: 24,
        q3: 40,
        max: 55,
        series2: { label: "الرياضيات", min: 4, q1: 8, median: 14, q3: 22, max: 28 },
      });
      const fig = buildStructuredStatisticsFigure(
        normalized as unknown as Parameters<typeof buildStructuredStatisticsFigure>[0],
        "fig-box-dual",
        "english"
      );
      const svg = fig!.rawSvgMarkup!;
      expect(svg).toContain("العلوم");
      expect(svg).toContain("الرياضيات");
    });
  });

  describe("5. Editorial essay layout tiering", () => {
    it("gives full width (tier 1) to statistics figure essays and multi-part essays while keeping short drills paired", () => {
      const stemEssay: PrintableMathQuestionItem = {
        id: "q-11",
        questionNumber: 11,
        kind: "essay_algebra",
        branchBadgeAr: "الإحصاء",
        marks: 2,
        modelAnswerAr: "",
        promptAr: "من مخطط الساق والأوراق المقابل، إذا كان المدى يساوي 3.2، فأوجد قيمة الرقم a، ثم احسب المدى الربيعي للبيانات.",
        geometryFigure: {
          figureId: "f-11",
          familyId: "statistics_family",
          branchId: "stats_frequency_distribution_table",
          titleArabic: "الساق والأوراق",
          notationLanguage: "english",
          vertices: [],
          segments: [],
          angles: [],
          rawSvgMarkup: "<svg></svg>",
        },
      };
      expect(classifyEditorialSlotTier(stemEssay, false, "ed-alg")).toBe(1);

      const multiPartEssay: PrintableMathQuestionItem = {
        id: "q-14",
        questionNumber: 14,
        kind: "essay_algebra",
        branchBadgeAr: "الإحصاء",
        marks: 2,
        modelAnswerAr: "",
        promptAr: "إذا كان مدى مجموعة القيم يساوي 18 ثم طُرح من كل مفردة العدد 4 ثم قُسمت كل مفردة على 3، فأوجد المدى الجديد موضحاً القاعدة العامة للتحويل الخطي.",
      };
      expect(classifyEditorialSlotTier(multiPartEssay, false, "ed-alg")).toBe(1);

      const shortDrill: PrintableMathQuestionItem = {
        id: "q-short",
        questionNumber: 1,
        kind: "essay_algebra",
        branchBadgeAr: "الإحصاء",
        marks: 1,
        modelAnswerAr: "",
        promptAr: "أوجد مدى القيم {2, 5, 9, 14}.",
      };
      expect(classifyEditorialSlotTier(shortDrill, false, "ed-alg")).toBeGreaterThanOrEqual(2);
    });
  });
});
