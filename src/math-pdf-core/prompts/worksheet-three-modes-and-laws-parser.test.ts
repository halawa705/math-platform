import { describe, expect, it } from "vitest";
import { buildWorksheetDrillNotebookLMPrompt } from "./worksheet-drill-prompt-builder";
import { buildWorksheetLawsEncyclopediaPrompt } from "./worksheet-laws-reference-prompt-builder";
import { buildRemedialWorksheetNotebookLMPrompt } from "./remedial-worksheet-prompt-builder";
import { parseNotebookLMWorksheetResponse } from "../ingestion/notebooklm-worksheet-parser";
import { buildModernEditorialFlowItems } from "../pdf-layout-engine/modern-editorial-flow-builder";
import { buildFlowItems } from "../pdf-layout-engine/flow-items-builder";
import { expandCapsuleIntoFlowReadyAnchors } from "../pdf-layout-engine/worksheet-laws-table-flow-slicer";
import { resolveLiveQuestionById } from "../pdf-layout-engine/preview-figure-live-mutation-helpers";
import { auditPrintableSheetQualityGate } from "../validation/printable-sheet-quality-gate-auditor";

describe("worksheet three modes, compact laws prompt & zero duplication", () => {
  it("enforces one law per row and parenthetical usage in Mode 1 (concept_and_drills)", () => {
    const prompt = buildWorksheetDrillNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      branchId: "analytic_geometry",
      lessonTitleArabic: "معادلة الخط المستقيم",
      workedExamplesCount: 2,
      quickMcqCount: 8,
      quickEssayCount: 4,
      durationMinutes: 25,
    });

    expect(prompt).toContain("كل قانون في صف مستقل");
    expect(prompt).toContain("(يُستخدم في:");
    expect(prompt).toContain("<br>مثال:");
  });

  it("keeps Mode 2 pure Laws-Only prompt compact (< 1650 chars) with primary anti-university-symbol guard", () => {
    const prompt = buildWorksheetLawsEncyclopediaPrompt({
      gradeId: "prim-6",
      gradeNameArabic: "الصف السادس الابتدائي",
      branchId: "numbers",
      lessonTitleArabic: "ع.م.أ و م.م.أ",
      targetPagesCount: 4,
    });

    expect(prompt.length).toBeLessThan(1650);
    expect(prompt).toContain("قوانين فقط");
    expect(prompt).toContain("مستوى ابتدائي");
    expect(prompt).toContain("يُمنع تماماً الرموز الجامعية");
    expect(prompt).toContain("(يُستخدم في:");
    expect(prompt).toContain("<br>مثال:");
    expect(prompt).toContain("ممنوع ترك أي قانون بلا مثال");
    expect(prompt).toContain("=== [LAWS_TABLE: 1]");
    expect(prompt).toContain("=== [LAWS_TABLE: 2]");
    expect(prompt).not.toContain("=== [EXAMPLE: 1]");
    expect(prompt).not.toContain("=== [QUESTION: 1]");
  });

  it("emits optional quick practice markers ONLY when includeQuickPractice is true", () => {
    const prompt = buildWorksheetLawsEncyclopediaPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      branchId: "analytic_geometry",
      lessonTitleArabic: "معادلة الخط المستقيم",
      includeQuickPractice: true,
      workedExamplesCount: 1,
      quickMcqCount: 4,
      quickEssayCount: 2,
    });

    expect(prompt).toContain("تطبيق سريع");
    expect(prompt).toContain("=== [EXAMPLE: 1]");
    expect(prompt).toContain("=== [QUESTION: 1]");
  });

  it("prevents prose/table ID collision so tables NEVER duplicate inside PDF flows", () => {
    const raw5Tables = [
      "=== [WORKSHEET_CORE] ===",
      "اسم_الدرس: موسوعة القوانين — ورقة العمل ل ع.م.أ و م.م.أ تشرح من البداية وصولا الي منهج الصف السادس الابتدائي مستخدما الانترنت في الحصول علي المعلومات غير الموجودة في المصادر للتأسيس",
      "الفكرة_العامة: مرجع مبسط للعوامل والمضاعفات.",
      "حصر_الأفكار:",
      "- الفكرة 1: العوامل والمضاعفات | عدد_الأسئلة: 0",
      "- الفكرة 2: التحليل الأولي | عدد_الأسئلة: 0",
      "- الفكرة 3: مخطط فن | عدد_الأسئلة: 0",
      "- الفكرة 4: خاصية التوزيع | عدد_الأسئلة: 0",
      "- الفكرة 5: توحيد المقامات | عدد_الأسئلة: 0",
      "=== [LAWS_TABLE: 1] | العنوان: الدرس 1: العوامل والمضاعفات | الأبعاد: 2 × 2 ===",
      "| اسم القانون | القاعدة (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — عامل العدد | $6 \\div 2 = 3$ (يُستخدم في: معرفة عوامل العدد) |",
      "| فرعي — العامل المشترك لكل الأعداد | $1$ (يُستخدم في: أول عامل لأي عدد) |",
      "=== [LAWS_TABLE: 2] | العنوان: الدرس 2: التحليل الأولي | الأبعاد: 1 × 2 ===",
      "| اسم القانون | القاعدة (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — شجرة العوامل | $12 = 2 \\times 2 \\times 3$ (يُستخدم في: تفكيك العدد) |",
      "=== [LAWS_TABLE: 3] | العنوان: الدرس 3: مخطط فن | الأبعاد: 1 × 2 ===",
      "| اسم القانون | القاعدة (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — ع.م.أ من فن | ضرب منطقة التقاطع (يُستخدم في: إيجاد ع.م.أ) |",
      "=== [LAWS_TABLE: 4] | العنوان: الدرس 4: خاصية التوزيع | الأبعاد: 1 × 2 ===",
      "| اسم القانون | القاعدة (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — التوزيع | $k(x+y)=kx+ky$ (يُستخدم في: فك الأقواس) |",
      "=== [LAWS_TABLE: 5] | العنوان: الدرس 5: توحيد المقامات | الأبعاد: 1 × 2 ===",
      "| اسم القانون | القاعدة (في ماذا يُستخدم) |",
      "| --- | --- |",
      "| أساسي — أصغر مقام مشترك | م.م.أ للمقامين (يُستخدم في: جمع الكسور) |",
    ].join("\n");

    const parsed = parseNotebookLMWorksheetResponse({
      rawText: raw5Tables,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات الحسابية",
      lessonTitleArabic: "ع.م.أ و م.م.أ",
      gradeId: "prim-6",
    });

    expect(parsed).toHaveLength(5);
    expect(parsed.every((p) => p.isLawsOnlyAnchor)).toBe(true);

    // Ensure prose anchor has a DISTINCT id and never resolves back to the full anchor table
    const expanded = expandCapsuleIntoFlowReadyAnchors(parsed[0], false, {
      separateProseFromTables: true,
    });
    expect(expanded).toHaveLength(2);
    expect(expanded[0].id).not.toBe(parsed[0].id);
    expect(resolveLiveQuestionById(expanded[0], parsed).worksheetLawsTables).toBeUndefined();

    // Ensure across all 5 lessons, exactly 5 laws tables are emitted in modern editorial flow (NOT 10!)
    const editorialFlow = buildModernEditorialFlowItems({
      questions: parsed,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    const tableCapsules = editorialFlow.items.filter(
      (i) => i.kind === "idea_capsule" && (i.anchorQuestion.worksheetLawsTables?.length ?? 0) > 0
    );
    expect(tableCapsules).toHaveLength(5);

    const classicFlow = buildFlowItems({
      questions: parsed,
      columnsCount: 2,
      includeAnswerKey: false,
      answerVisibilityMode: "questions_only",
    });
    expect(classicFlow.items.filter((i) => i.kind === "idea_capsule")).toHaveLength(5);
    expect(classicFlow.items.filter((i) => i.kind === "question")).toHaveLength(0);
  });

  it("builds Mode 3 Hybrid Remedial prompt with condensed laws, parenthetical usage, worked examples, and drills", () => {
    const prompt = buildRemedialWorksheetNotebookLMPrompt({
      gradeId: "prep-3",
      gradeNameArabic: "الصف الثالث الإعدادي",
      lessons: [
        {
          lessonTitleAr: "الميل والتوازي",
          branchId: "analytic_geometry",
          examineeErrorPct: 68,
          topCommonMistakeAr: "نسيان إشارة السالب عند حساب الميل",
        },
      ],
      workedExamplesCount: 2,
      mcqCount: 12,
      essayCount: 6,
      targetPagesCount: 6,
    });

    expect(prompt).toContain("كل قانون في صف/سطر مستقل لوحده");
    expect(prompt).toContain("(يُستخدم في:");
    expect(prompt).toContain("<br>مثال:");
    expect(prompt).toContain("الفخ الشائع");
    expect(prompt).toContain("(2) أمثلة محلولة");
    expect(prompt).toContain("=== [EXAMPLE: 1]");
    expect(prompt).toContain("<br>مثال:");
    expect(prompt).toContain("(12) اختيار من متعدد [MCQ] + (6) مقالي [ESSAY]");
  });

  it("fixes single-line MCQ leakage, final answer step, laws badge, and auto-draws Factor Tree SVG inside solutions only", () => {
    const userRealReply = String.raw`=== [WORKSHEET_CORE] ===
اسم_الدرس: موسوعة القوانين — العوامل والمضاعفات والكسور
الفكرة_العامة: تحليل الأعداد بشجرة العوامل لإيجاد (ع.م.أ) و(م.م.أ) واستخدامهما في التعبيرات العددية وتوحيد مقامات الكسور.
حصر_الأفكار:
- الفكرة 1: تحليل العدد إلى عوامله الأولية | عدد_الأسئلة: 2
- الفكرة 2: كتابة تعبيرات عددية باستخدام (ع.م.أ) | عدد_الأسئلة: 2
- الفكرة 3: تحليل المضاعف المشترك الأصغر | عدد_الأسئلة: 2

=== [LAWS_TABLE: 1] | العنوان: الدرس 1: تحليل العدد إلى عوامله الأولية | الأبعاد: 2 × 2 ===
| اسم القانون | القاعدة (في ماذا يُستخدم) |
| --- | --- |
| أساسي — تحليل العدد بشجرة العوامل | مثال: \\(12 = 2 \times 6 = 2 \times 2 \times 3\\) (يُستخدم في: كتابة أي عدد في صورة حاصل ضرب أعداد أولية) |
| فرعي — العدد الأولي | عدد أكبر من \\(1\\) وله عاملان مختلفان فقط (يُستخدم في: معرفة متى نتوقف في شجرة العوامل) |

=== [EXAMPLE: 1] | الفكرة: 1 ===
النص: أوجد (ع.م.أ) و(م.م.أ) للعددين \\(18\\) و \\(24\\) باستخدام شجرة العوامل. | خطوات_الحل: نحلل \\(18\\) بشجرة العوامل: \\(18 = 2 \times 9 = 2 \times 3 \times 3\\) | نحلل \\(24\\) بشجرة العوامل: \\(24 = 2 \times 12 = 2 \times 2 \times 6 = 2 \times 2 \times 2 \times 3\\) | نضرب المشترك لإيجاد (ع.م.أ) \\(= 2 \times 3 = 6\\) | الناتج_النهائي: (ع.م.أ) \\(= 6\\)، و(م.م.أ) \\(= 72\\)

=== [EXAMPLE: 2] | الفكرة: 2 ===
النص: اكتب تعبيراً عددياً يكافئ \\(16 + 24\\) باستخدام (ع.م.أ) وخاصية التوزيع. | خطوات_الحل: نحلل \\(16\\) بشجرة العوامل: \\(16 = 2 \times 2 \times 2 \times 2\\) | نحلل \\(24\\) بشجرة العوامل: \\(24 = 2 \times 2 \times 2 \times 3\\) | نأخذ العوامل المشتركة: (ع.م.أ) \\(= 2 \times 2 \times 2 = 8\\) | الناتج_النهائي: \\(8(2 + 3)\\)

=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===
النص: ما هو المضاعف المشترك الأصغر (م.م.أ) للعددين \\(4\\) و \\(9\\)؟ | البدائل: (أ) \\(1\\) | (ب) \\(13\\) | (جـ) \\(36\\) | (د) \\(18\\) | الإجابة_الصحيحة: (جـ) \\(36\\) | البرهان_والخطوات: نحلل بشجرة العوامل: \\(4 = 2 \times 2\\) و \\(9 = 3 \times 3\\) | إذن (م.م.أ) \\(= 36\\)

=== [QUESTION: 2] | الفكرة: 3 | النوع: MCQ | الدرجة: 1 ===
النص: عند جمع الكسرين \\(\frac{1}{6} + \frac{3}{4}\\)، ما أصغر مقام مشترك (م.م.أ) للمقامين \\(6\\) و \\(4\\)؟ | البدائل: (أ) \\(2\\) | (ب) \\(10\\) | (جـ) \\(12\\) | (د) \\(24\\) | الإجابة_الصحيحة: (جـ) \\(12\\) | البرهان_والخطوات: نحلل \\(6\\) بشجرة العوامل | نحلل \\(4\\) بشجرة العوامل | إذن \\(12\\)

=== [QUESTION: 3] | الفكرة: 1 | النوع: مقالي | الدرجة: 2 ===
النص: حلل العددين \\(12\\) و \\(18\\) إلى عواملهما الأولية باستخدام شجرة العوامل، ثم أوجد (ع.م.أ) و(م.م.أ) لهما. | الإجابة_الصحيحة: (ع.م.أ) \\(= 6\\)، و(م.م.أ) \\(= 36\\) | البرهان_والخطوات: نحلل العددين بشجرة العوامل | إذن (ع.م.أ) \\(= 6\\) و(م.م.أ) \\(= 36\\)`;

    const parsed = parseNotebookLMWorksheetResponse({
      rawText: userRealReply,
      branchId: "numbers",
      branchNameAr: "الأعداد والعمليات الحسابية",
      lessonTitleArabic: "العوامل والمضاعفات والكسور",
      gradeId: "prim-6",
    });

    const ex1 = parsed.find((q) => q.id === "ws-ex-1")!;
    const ex2 = parsed.find((q) => q.id === "ws-ex-2")!;
    const q1 = parsed.find((q) => q.id === "ws-q-1")!;
    const q2 = parsed.find((q) => q.id === "ws-q-2")!;
    const q3 = parsed.find((q) => q.id === "ws-q-3")!;

    expect(ex1.isLawsReferenceDocument).toBe(true);
    expect(ex1.capsuleBranchBadgeAr).toBe("الأعداد والعمليات الحسابية");
    expect(ex1.solutionStepsAr?.[ex1.solutionStepsAr.length - 1]).toContain("72");
    expect(ex1.solutionRawSvgMarkup).toContain('data-factor-tree-svg="true"');
    expect(ex1.solutionRawSvgMarkup).toContain("18");
    expect(ex1.solutionRawSvgMarkup).toContain("24");
    expect(ex1.rawSvgMarkup).toBeUndefined();

    expect(ex2.solutionRawSvgMarkup).toContain('data-factor-tree-svg="true"');
    expect(ex2.solutionRawSvgMarkup).toContain("16");
    expect(ex2.solutionRawSvgMarkup).toContain("24");

    // Zero leakage inside MCQ choice (د)!
    expect(q1.mcqChoicesAr).toBeDefined();
    expect(q1.mcqChoicesAr?.[3]).not.toContain("الإجابة");
    expect(q1.mcqChoicesAr?.[3]).not.toContain("البرهان");
    expect(q1.mcqChoicesAr?.[3]).toContain("18");
    expect(q1.correctMcqIndex).toBe(2);

    expect(q2.mcqChoicesAr?.[3]).not.toContain("الإجابة");
    expect(q2.mcqChoicesAr?.[3]).not.toContain("البرهان");
    expect(q2.mcqChoicesAr?.[3]).toContain("24");
    expect(q2.correctMcqIndex).toBe(2);

    // Practice drill stays clean on student sheet, Factor Tree ONLY inside solution SVG!
    expect(q3.rawSvgMarkup).toBeUndefined();
    expect(q3.solutionRawSvgMarkup).toContain('data-factor-tree-svg="true"');
    expect(q3.solutionRawSvgMarkup).toContain("12");
    expect(q3.solutionRawSvgMarkup).toContain("18");
  });

  it("preserves |k| and math pipes inside laws tables and excludes laws-only anchors from quality gate errors", () => {
    const rawPrep3WithPipes = String.raw`=== [WORKSHEET_CORE] ===
اسم_الدرس: موسوعة القوانين — رياضيات ثالث إعدادي
الفكرة_العامة: مرجع شامل للقوانين الأساسية والفرعية.
حصر_الأفكار:
- الفكرة 1: التمدد الهندسي والإحداثي | عدد_الأسئلة: 0
- الفكرة 2: القيمة المطلقة والفترات | عدد_الأسئلة: 0

=== [LAWS_TABLE: 1] | العنوان: الدرس 10: التمدد الهندسي والإحداثي | الأبعاد: 3 × 2 ===
| اسم القانون | القاعدة (في ماذا يُستخدم) |
| --- | --- |
| فرعي — خواص التمدد | التمدد يحافظ على قياسات الزوايا، وكل ضلع في الصورة يوازي نظيره في الأصل، ونسبة المحيطين \\(= |k|\\) (يُستخدم في: إثبات توازي الأضلاع وحساب نسبة المحيطات) |
| أساسي — متباينة القيمة المطلقة | $|x - 3| \ge 0$ (يُستخدم في: التحقق من عدم سلبية القيمة المطلقة) |
| فرعي — الصفة المميزة | $\{x | x > 0\}$ (يُستخدم في: وصف مجموعة الأعداد الموجبة) |`;

    const parsed = parseNotebookLMWorksheetResponse({
      rawText: rawPrep3WithPipes,
      branchId: "plane_geometry",
      branchNameAr: "الهندسة",
      lessonTitleArabic: "التمدد الهندسي",
      gradeId: "prep-3",
    });

    expect(parsed).toHaveLength(1);
    expect(parsed[0].isLawsOnlyAnchor).toBe(true);
    const rows = parsed[0].worksheetLawsTables?.[0].rows ?? [];
    expect(rows).toHaveLength(3);

    expect(rows[0].valueCells[0]).toContain("|k|");
    expect(rows[0].valueCells[0]).toContain("(يُستخدم في: إثبات توازي الأضلاع وحساب نسبة المحيطات)");
    expect(rows[1].valueCells[0]).toContain("|x - 3|");
    expect(rows[1].valueCells[0]).toContain("(يُستخدم في: التحقق من عدم سلبية القيمة المطلقة)");
    expect(rows[2].valueCells[0]).toContain("x | x > 0");
    expect(rows[2].valueCells[0]).toContain("(يُستخدم في: وصف مجموعة الأعداد الموجبة)");

    const gateReport = auditPrintableSheetQualityGate({ questions: parsed });
    expect(gateReport.totalQuestions).toBe(0);
    expect(gateReport.redCount).toBe(0);
    expect(gateReport.flaggedItems).toHaveLength(0);
  });

  it("keeps <br>مثال: intact as a dedicated second line inside laws table rows", () => {
    const rawWithExampleLine = String.raw`=== [WORKSHEET_CORE] ===
اسم_الدرس: موسوعة القوانين — قوانين الأسس
الفكرة_العامة: ملخص عملي مع مثال واحد تحت كل قانون.
حصر_الأفكار:
- الفكرة 1: قوانين الأسس | عدد_الأسئلة: 0

=== [LAWS_TABLE: 1] | العنوان: الدرس 1: قوانين الأسس | الأبعاد: 2 × 2 ===
| اسم القانون | القاعدة (في ماذا يُستخدم) + مثال تحتها |
| --- | --- |
| أساسي — ضرب القوى | $a^m \times a^n = a^{m+n}$ (يُستخدم في: جمع الأسس عند الضرب)<br>مثال: $2^3 \times 2^2 = 2^5 = 32$ |
| فرعي — الأس الصفري | $a^0 = 1$ (يُستخدم في: اختصار أي عدد غير صفري أس صفر)<br>مثال: $7^0 = 1$ |`;

    const parsed = parseNotebookLMWorksheetResponse({
      rawText: rawWithExampleLine,
      branchId: "algebra",
      branchNameAr: "الجبر",
      lessonTitleArabic: "قوانين الأسس",
      gradeId: "prep-3",
    });

    const rows = parsed[0].worksheetLawsTables?.[0].rows ?? [];
    expect(rows).toHaveLength(2);
    expect(rows[0].valueCells[0]).toContain("\nمثال: $2^3 \\times 2^2 = 2^5 = 32$");
    expect(rows[1].valueCells[0]).toContain("\nمثال: $7^0 = 1$");
  });

  it("keeps <br>مثال: intact inside 3-column Mode 1 & Mode 3 laws tables", () => {
    const raw3Col = String.raw`=== [WORKSHEET_CORE] ===
اسم_الدرس: ورقة عمل علاجية — الميل والتوازي
الفكرة_العامة: مراجعة أخطاء الميل.
حصر_الأفكار:
- الفكرة 1: الميل | عدد_الأسئلة: 1

=== [LAWS_TABLE: 1] | العنوان: ملخص القوانين وتنبيهات تجنب الخطأ | الأبعاد: 1 × 3 ===
| الدرس / اسم القانون | القانون (وفي ماذا يُستخدم) + مثال | الفخ الشائع وكيف تتجنبه |
| --- | --- | --- |
| الميل — من المعادلة العامة | $m = \frac{-A}{B}$ (يُستخدم في: استخراج الميل من $Ax+By+C=0$)<br>مثال: لـ $2x+y=5$ يكون $m = -2$ | لا تنسَ إشارة السالب أمام $A$ |`;

    const parsed = parseNotebookLMWorksheetResponse({
      rawText: raw3Col,
      branchId: "analytic_geometry",
      branchNameAr: "الهندسة التحليلية",
      lessonTitleArabic: "الميل والتوازي",
      gradeId: "prep-3",
    });

    const rows = parsed[0].worksheetLawsTables?.[0].rows ?? [];
    expect(rows).toHaveLength(1);
    expect(rows[0].valueCells[0]).toContain("\nمثال: لـ $2x+y=5$ يكون $m = -2$");
    expect(rows[0].valueCells[1]).toContain("لا تنسَ إشارة السالب");
  });
});
