import { describe, it, expect } from "vitest";
import {
  buildBookletStageNotebookLMPrompt,
  extractIdeasFromBookletStage1Reply,
} from "@math-pdf-core/prompts/booklet-three-stages-prompt-builder";
import { buildOfficialExamNotebookLMPrompt } from "@math-pdf-core/prompts/official-exam-prompt-builder";
import { buildOnlineExamNotebookLMPrompt } from "@math-pdf-core/prompts/online-exam-prompt-builder";
import { buildExamFormsNotebookLMPrompt } from "@math-pdf-core/prompts/exam-forms-notebooklm-prompt-builder";
import { buildFinalReviewNotebookLMPrompt } from "@math-pdf-core/prompts/final-review-prompt-builder";
import { buildWorksheetDrillNotebookLMPrompt } from "@math-pdf-core/prompts/worksheet-drill-prompt-builder";
import { buildCurriculumSplitterPrompt } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";

const NOTEBOOKLM_MAX_CHARS_BUDGET = 2700;

describe("NotebookLM Prompts — Compact Size Budget & Strict Pedagogical Rules", () => {
  const promptsMap: Record<string, string> = {
    curriculum: buildCurriculumSplitterPrompt({
      gradeName: "الصف الثالث الإعدادي",
      termNumber: 1,
    }),
    bookletStage1: buildBookletStageNotebookLMPrompt({
      stageNumber: 1,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      unitTitleArabic: "الوحدة الثالثة: الهندسة",
      lessonTitleArabic: "تشابه المضلعات",
      solvedExamplesPerIdea: 2,
    }),
    bookletStage2: buildBookletStageNotebookLMPrompt({
      stageNumber: 2,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      unitTitleArabic: "الوحدة الثالثة: الهندسة",
      lessonTitleArabic: "تشابه المضلعات",
      drillsPerIdea: 2,
      homeworkMcqCount: 4,
      homeworkEssayCount: 2,
      extractedStage1Ideas: ["مفهوم التشابه", "معامل التشابه", "تشابه المضلعات المنتظمة"],
    }),
    bookletStage3: buildBookletStageNotebookLMPrompt({
      stageNumber: 3,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      unitTitleArabic: "الوحدة الثالثة: الهندسة",
      lessonTitleArabic: "تشابه المضلعات",
      extractedStage1Ideas: ["مفهوم التشابه", "معامل التشابه"],
      extractedStage2Questions: ["practice-01-01", "practice-01-02", "homework-01-01", "homework-01-02"],
    }),
    officialExam: buildOfficialExamNotebookLMPrompt({
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      targetedLessonTitlesArabic: ["تشابه المضلعات", "تشابه المثلثات"],
      mcqQuestionsCount: 6,
      essayAndProofQuestionsCount: 3,
      totalMarks: 15,
      durationTextArabic: "ساعة ونصف",
      difficultyProfile: "standard_balanced",
    }),
    onlineExam: buildOnlineExamNotebookLMPrompt({
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      targetedLessonTitlesArabic: ["تشابه المضلعات"],
      mcqQuestionsCount: 6,
      shortAnswerQuestionsCount: 3,
      totalMarks: 15,
      durationTextArabic: "ساعة",
      difficultyProfile: "standard_balanced",
    }),
    examFormsMonthly: buildExamFormsNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      scopeKind: "monthly_exam",
      scopeDescriptionArabic: "الوحدة الأولى (الدائرة وتعاريفها) كاملة",
      formsCount: 3,
      mcqQuestionsCount: 9,
      essayAndProofQuestionsCount: 8,
      totalMarksPerForm: 33,
      durationTextArabic: "ساعة ونصف",
      difficultyProfile: "standard_balanced",
      progressionMode: "progressive_escalating",
    }),
    examFormsEndOfTerm: buildExamFormsNotebookLMPrompt({
      gradeId: "prep-2",
      gradeNameArabic: "الصف الثاني الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      scopeKind: "end_of_term",
      scopeDescriptionArabic: "كامل وحدات ودروس المنهج المقرر",
      formsCount: 4,
      mcqQuestionsCount: 9,
      essayAndProofQuestionsCount: 8,
      totalMarksPerForm: 33,
      durationTextArabic: "ساعتان",
      difficultyProfile: "comprehensive_rigorous",
      progressionMode: "uniform_equivalent",
    }),
    reviewStage1: buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 1,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      coveredUnitsTitlesArabic: ["الوحدة الثالثة: التشابه", "الوحدة الرابعة: الدائرة"],
      totalReviewQuestionsCount: 23,
      mcqCount: 15,
      essayCount: 8,
    }),
    reviewStage2: buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 2,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      coveredUnitsTitlesArabic: ["الوحدة الثالثة: التشابه"],
      totalReviewQuestionsCount: 23,
      mcqCount: 15,
      essayCount: 8,
    }),
    reviewStage3: buildFinalReviewNotebookLMPrompt({
      reviewScope: "final_exam_night_capsule",
      stageNumber: 3,
      gradeNameArabic: "الصف الثالث الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      coveredUnitsTitlesArabic: ["الوحدة الثالثة: التشابه"],
      totalReviewQuestionsCount: 23,
      mcqCount: 15,
      essayCount: 8,
      extractedStage2EssayQuestions: ["[1] أثبت تشابه المثلثين", "[2] أوجد طول القطعة"],
    }),
    worksheet: buildWorksheetDrillNotebookLMPrompt({
      gradeNameArabic: "الصف الثالث الإعدادي",
      branchId: "plane_geometry",
      lessonTitleArabic: "تشابه المضلعات",
      quickMcqCount: 5,
      quickEssayCount: 2,
      durationMinutes: 25,
    }),
  };

  it("keeps every single prompt strictly within NotebookLM's character budget (<= 2,700 chars)", () => {
    for (const [name, text] of Object.entries(promptsMap)) {
      expect(text.length, `${name} length (${text.length}) exceeded budget`).toBeLessThanOrEqual(
        NOTEBOOKLM_MAX_CHARS_BUDGET
      );
    }
  });

  it("enforces the 4-tier source priority hierarchy across all content generation prompts and strict zero-fabrication rules", () => {
    for (const [name, text] of Object.entries(promptsMap)) {
      if (name === "curriculum") {
        expect(text).toContain("كتاب التقييمات");
        expect(text).toContain("كتاب المدرسة");
        expect(text).toContain("الكتب الخارجية");
        continue;
      }
      if (name.startsWith("reviewStage")) {
        expect(text, `${name} missing كتاب التقييمات`).toContain("كتاب التقييمات");
        expect(text, `${name} missing الكتاب المدرسي`).toContain("الكتاب المدرسي");
        expect(text, `${name} missing امتحانات الإدارات والمحافظات`).toContain("امتحانات الإدارات والمحافظات");
        expect(text, `${name} missing strict zero-fabrication rule`).toContain("يُمنع الخروج عنها أو التأليف");
        expect(text, `${name} must forbid الكتب الخارجية`).not.toContain("الكتب الخارجية");
        continue;
      }
      if (name === "officialExam" || name === "onlineExam" || name.startsWith("examForms")) {
        expect(text, `${name} missing التقييمات`).toContain("التقييمات");
        expect(text, `${name} missing المدرسي`).toContain("المدرسي");
        expect(text, `${name} missing المحافظات`).toContain("المحافظات");
        expect(text, `${name} missing strict source limit`).toMatch(/يُمنع الخروج عنها أو التأليف|بلا خروج عنها/);
        continue;
      }
      expect(text, `${name} missing كتاب التقييمات`).toContain("كتاب التقييمات");
      expect(text, `${name} missing الكتاب المدرسي`).toContain("الكتاب المدرسي");
      expect(text, `${name} missing الإدارات والمحافظات`).toContain("الإدارات والمحافظات");
      expect(text, `${name} missing strict zero-fabrication rule`).toContain("يُمنع الخروج عنها أو التأليف");
    }
  });

  it("enforces intelligent exhaustive idea mapping without artificial min/max caps and without padding or omission", () => {
    for (const [name, text] of Object.entries(promptsMap)) {
      if (name === "curriculum") continue;
      if (name === "officialExam" || name === "onlineExam" || name.startsWith("examForms")) {
        expect(text, `${name} missing lesson distribution rule`).toMatch(/توزيع الدروس ومنع التكرار|توزيع متوازن|تنوع|منع التكرار/);
        continue;
      }
      expect(text, `${name} missing exhaustive spectrum rule`).toContain("تسلسل الدروس");
      expect(text, `${name} missing progression from basic to gifted`).toContain(
        "تأسيسي ← تطبيقي ← متفوقين"
      );
      expect(text, `${name} missing no-omission/no-padding rule`).toContain("بلا اختلاق");
    }
    expect(promptsMap.bookletStage1).toContain("فهرس أفكار الدرس:");
  });

  it("deduplicates ideas by ID when Stage 1 contains both فهرس أفكار الدرس and الفكرة الأولى headers", () => {
    const sampleStage1 = [
      "فهرس أفكار الدرس:",
      "- idea-01: [اختر] - [مفهوم التشابه ومعامل التشابه - مستوى تأسيسي]",
      "- idea-02: [مقالي] - [إيجاد أطوال الأضلاع المجهولة - مستوى متوسط]",
      "---",
      "الفكرة الأولى: مفهوم التشابه ومعامل التشابه | المستوى: تأسيسي | نوع المسألة: اختر | معرف الفكرة: idea-01",
      "الفكرة الثانية: إيجاد أطوال الأضلاع المجهولة | المستوى: متوسط | نوع المسألة: مقالي | معرف الفكرة: idea-02",
    ].join("\n");
    const ideas = extractIdeasFromBookletStage1Reply(sampleStage1);
    expect(ideas).toHaveLength(2);
  });

  it("enforces anti-repetition of ideas and mathematically unique MCQ answers with reasonable distractors", () => {
    for (const [name, text] of Object.entries(promptsMap)) {
      if (name === "curriculum") continue;
      expect(text, `${name} missing anti-repetition rule`).toMatch(/فكرة رياضية مستقلة ومختلفة|بلا تكرار|فكرة مستقلة/);
      expect(text, `${name} missing MCQ mathematical accuracy rule`).toContain(
        "إجابة واحدة فقط صحيحة"
      );
      expect(text, `${name} missing reasonable distractors rule`).toContain(
        "مشتتات ذكية موزعة بالتساوي"
      );
    }
  });

  it("injects teacher custom directives into prompts when provided", () => {
    const directive = "اشرح كل شكل هندسي بالتفصيل وبشكل دقيق جدا";
    const promptWithDirective = buildBookletStageNotebookLMPrompt({
      stageNumber: 1,
      gradeNameArabic: "الصف الأول الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      unitTitleArabic: "الهندسة والقياس",
      lessonTitleArabic: "أنواع الزوايا",
      solvedExamplesPerIdea: 2,
      customDirectivesArabic: directive,
    });
    expect(promptWithDirective).toContain("💡 توجيهات المعلم الخاصة:");
    expect(promptWithDirective).toContain(directive);

    const examWithDirective = buildOfficialExamNotebookLMPrompt({
      gradeNameArabic: "الصف الأول الإعدادي",
      termNumber: 1,
      branchId: "plane_geometry",
      targetedLessonTitlesArabic: ["أنواع الزوايا"],
      mcqQuestionsCount: 4,
      essayAndProofQuestionsCount: 2,
      totalMarks: 10,
      durationTextArabic: "ساعة",
      difficultyProfile: "standard_balanced",
      customDirectivesArabic: directive,
    });
    expect(examWithDirective).toContain("💡 توجيهات المعلم الخاصة:");
    expect(examWithDirective).toContain(directive);
  });

  it("defaults all prompts to new curriculum English notation (0-9, x, y, z, A, B, C, D, M) and forbids Arabic translation", () => {
    for (const [name, text] of Object.entries(promptsMap)) {
      if (name === "curriculum") continue;
      expect(text, `${name} should enforce English symbols by default`).toContain(
        "إنجليزية مطابقة للمنهج الجديد بالمصادر"
      );
      expect(text, `${name} should forbid translating vertices to Arabic`).toContain(
        "يُمنع تعريبها إلى أ، ب، جـ، م، س، ص"
      );
      expect(text, `${name} should use English geometry examples`).toContain('"A","B","C"');
    }
  });
});
