/**
 * @file quality-gate-repair-prompt-builder.ts
 * @description مولّد «برومبت إصلاح الأخطاء الموجَّه» من بوابة الجودة فقط:
 * يستخرج الأسئلة الحمراء/الصفراء بأرقامها وأسباب فشلها الدقيقة ويطلب من NotebookLM
 * إرجاع إصلاح تلك الأسئلة فقط بصيغة قابلة للمطابقة الذاتية التلقائية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";
import type {
  QualityGateFlaggedItem,
  SheetQualityGateReport,
} from "../validation/printable-sheet-quality-gate-auditor";

export const MODULE_ID_QUALITY_GATE_REPAIR_PROMPT_BUILDER =
  "quality_gate_repair_prompt_builder" as const;

export interface RepairTargetDescriptor {
  readonly token: string;
  readonly flagged: QualityGateFlaggedItem;
  readonly question: PrintableMathQuestionItem;
}

export function buildRepairTargetToken(item: QualityGateFlaggedItem): string {
  return item.formIdx !== undefined
    ? `F${item.formIdx + 1}_Q${item.questionNumber}`
    : `Q${item.questionNumber}`;
}

export function locateQuestionForFlaggedItem(
  item: QualityGateFlaggedItem,
  questions?: readonly PrintableMathQuestionItem[],
  forms?: readonly PrintableExamFormGroup[]
): PrintableMathQuestionItem | undefined {
  if (forms && forms.length > 0) {
    const form = forms[item.formIdx ?? 0];
    return form?.questions.find((q) => q.id === item.questionId) ?? form?.questions[item.questionNumber - 1];
  }
  return questions?.find((q) => q.id === item.questionId) ?? questions?.[item.questionNumber - 1];
}

function describeCategoryFixAction(
  item: QualityGateFlaggedItem,
  question: PrintableMathQuestionItem,
  notationLanguage: MathNotationLanguage
): string {
  const lettersRule =
    notationLanguage === "arabic"
      ? "استخدم الحروف العربية إلا في الدوائر فالتزم بالإنجليزية M, N, A, B, C, D, P."
      : "استخدم الحروف الإنجليزية (A, B, C, M, N, P...).";
  if (item.reasonsAr.some((r) => r.startsWith("تكرار عبر النماذج:"))) {
    return (
      `هذا السؤال مكرر من نموذج امتحاني آخر — استبدله بسؤال جديد تماماً أو أعد صياغته بأرقام ومعطيات وإجابة مختلفة كلياً بنفس المستوى ` +
      `مع الالتزام ببطاقة \`[شكل: {...}]\` إن كان هندسياً.`
    );
  }
  if (
    item.category === "duplicate_question" ||
    item.reasonsAr.some((r) => r.startsWith("تكرار سؤال:"))
  ) {
    return (
      `هذا السؤال مكرر داخل المذكرة — استبدله بسؤال جديد كلياً غير مكرر بنفس مستوى الصعوبة ومن ضمن حدود المصادر` +
      ` مع صياغة كاملة و\`الإجابة الصحيحة:\` و\`خطوات الحل:\` (وبطاقة \`[شكل: {...}]\` كاملة إن كان هندسياً).`
    );
  }
  if (item.reasonsAr.some((r) => r.startsWith("تنبيه صياغة (NotebookLM):"))) {
    return (
      `أصلح التناقض الرياضي أو الهندسي الموضح في السبب أعلاه (مثل تناقض أطوال أجزاء القطعة أو استحالة الاستقامة مع التوازي أو وضع الدائرتين أو مجموع زوايا المثلث/الرباعي الدائري) ` +
      `وأعد كتابة \`النص:\` و\`الإجابة الصحيحة:\` و\`خطوات الحل:\` وبطاقة \`[شكل: {...}]\` متطابقة ومتسقة رياضياً 100%.`
    );
  }
  if (item.category === "missing_figure" || item.category === "figure_warning") {
    return (
      `أعد كتابة هذا السؤال أو بطاقة \`[شكل: {...}]\` كاملة وصالحة باستخدام القوالب المعتمدة (` +
      `\`triangle\`, \`quadrilateral\`, \`circle\`, \`two_circles\`, \`paired_polygons\`, \`dilation_figure\`, \`parallel_transversal\`, \`parallel_zigzag\`, \`pythagoras_squares\`, \`polygon_regular\`, \`solid_3d\`, \`venn_diagram\`, \`cartesian_graph\`, \`number_line\`, أو \`geometry_scene\` مع \`base\` أو \`polygons\` و\`constructions\` بدون إحداثيات خام). ` +
      `للدوائر والإحصاء اكتب القوائم نصياً \`"labels":"أ،ب","values":"10,20"\` و\`"stems":"1|2,5"\`. ${lettersRule}`
    );
  }
  if (question.kind === "mcq" || item.category === "mcq_or_text") {
    return `أعد كتابة السؤال كاملاً مع 4 اختيارات مختلفة تماماً (أ) ... (ب) ... (ج) ... (د) ... مع تحديد \`الإجابة الصحيحة:\` و\`النص:\`.`;
  }
  return `راجع الأرقام والقيم في \`النص:\` و\`الإجابة الصحيحة:\` و\`خطوات الحل:\` لتتطابق رياضياً 100%.`;
}

export function buildQualityGateTargetedRepairPrompt(params: {
  readonly report: SheetQualityGateReport;
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly includeYellowWarnings?: boolean;
  readonly notationLanguage?: MathNotationLanguage;
}): {
  readonly promptText: string;
  readonly targetCount: number;
  readonly targets: readonly RepairTargetDescriptor[];
} {
  const {
    report,
    questions,
    forms,
    includeYellowWarnings = true,
    notationLanguage = "english",
  } = params;

  const selectedFlags = report.flaggedItems.filter((f) =>
    includeYellowWarnings ? f.status === "red" || f.status === "yellow" : f.status === "red"
  );

  const targets: RepairTargetDescriptor[] = [];
  for (const flagged of selectedFlags) {
    const q = locateQuestionForFlaggedItem(flagged, questions, forms);
    if (!q) continue;
    targets.push({
      token: buildRepairTargetToken(flagged),
      flagged,
      question: q,
    });
  }

  if (targets.length === 0) {
    return { promptText: "", targetCount: 0, targets: [] };
  }

  const header = [
    `🛠️ مهمة إصلاح ذكي موجَّه (${targets.length} سؤال فقط — ممنوع إعادة توليد المذكرة كاملة):`,
    `أصلح فقط الأسئلة المرقمة بالأسفل باستخدام نفس العنوان \`=== [REPAIR_TARGET: الرمز] ===\` لكل سؤال بالضبط، ولا تكتب أي مقدمات أو شروحات خارجها.`,
    `لكل سؤال معيب بسبب الشكل الهندسي أو الرسم البياني: التزم بمرجع صيغ الرسوم في مصادرك، واكتب بطاقة \`[شكل: {...}]\` كاملة بلا حذف أقواس، أو \`[شكل: ...]\` مباشرة.`,
    `لحماية الفترات والجذور من حذف NotebookLM: اكتب الفترات بـ \`\\lbrack ... \\rbrack\` والجذر التكعيبي بـ \`\\cbrt{x}\`.`,
    `لكل سؤال اختيار من متعدد معيب: اكتب 4 اختيارات متميزة \`(أ) ... (ب) ... (ج) ... (د) ...\` مع \`الإجابة الصحيحة:\`.`,
    "",
  ].join("\n");

  const blocks = targets.map(({ token, flagged, question }) => {
    const scopeLabel = flagged.formTitleAr
      ? `${flagged.formTitleAr} — سؤال ${flagged.questionNumber}`
      : `سؤال ${flagged.questionNumber}`;
    const choicesLine =
      question.kind === "mcq" && question.mcqChoicesAr?.length
        ? `الاختيارات الحالية: ${question.mcqChoicesAr.map((c, idx) => `(${["أ", "ب", "ج", "د"][idx]}) ${c || "فارغ"}`).join(" | ")}`
        : "";
    return [
      `=== [REPAIR_TARGET: ${token}] ===`,
      `الموقع: ${scopeLabel}`,
      `السبب الذي رصدته بوابة الجودة: ${flagged.reasonsAr.join(" • ")}`,
      `النص الحالي: ${question.promptAr}`,
      ...(choicesLine ? [choicesLine] : []),
      `المطلوب لإصلاح هذا السؤال: ${describeCategoryFixAction(flagged, question, notationLanguage)}`,
      `أخرج الإصلاح هنا بصيغة:`,
      `النص: ...`,
      ...(question.kind === "mcq" ? [`الاختيارات: (أ) ... (ب) ... (ج) ... (د) ...`, `الإجابة الصحيحة: ...`] : [`الإجابة الصحيحة: ...`, `خطوات الحل: ...`]),
      ...(flagged.category === "missing_figure" || flagged.category === "figure_warning" || question.geometryFigure || question.graphSpec
        ? [`[شكل: {...}]`]
        : []),
    ].join("\n");
  });

  return {
    promptText: `${header}\n${blocks.join("\n\n---\n\n")}`,
    targetCount: targets.length,
    targets,
  };
}
