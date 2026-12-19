/**
 * @file booklet-three-stages-prompt-builder.ts
 * @description مولد برومبتات المذكرة الدراسية الشاملة بالمراحل الثلاث المترابطة (حصر ذكي شامل لأفكار الدرس أولاً ثم توليد الأمثلة والتدريبات والواجب لكل فكرة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 175 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildSharedMathInvariantsPromptBlock } from "./shared-math-prompt-invariants";

export const MODULE_ID_BOOKLET_THREE_STAGES_PROMPT_BUILDER =
  "booklet_three_stages_prompt_builder" as const;

export type BookletPromptStageNumber = 1 | 2 | 3;

export interface BookletStagePromptConfig {
  readonly stageNumber: BookletPromptStageNumber;
  readonly gradeId?: string;
  readonly gradeNameArabic: string;
  readonly termNumber: 1 | 2;
  readonly branchId: MathBranchId;
  readonly unitTitleArabic: string;
  readonly lessonTitleArabic: string;
  readonly targetedScopeArabic?: string;
  readonly solvedExamplesPerIdea?: number;
  readonly drillsPerIdea?: number;
  readonly homeworkMcqCount?: number;
  readonly homeworkEssayCount?: number;
  readonly notationLanguage?: MathNotationLanguage;
  readonly includeMcqExplanations?: boolean;
  readonly extractedStage1Ideas?: readonly string[];
  readonly extractedStage2Questions?: readonly string[];
  readonly customDirectivesArabic?: string;
}

export function extractIdeasFromBookletStage1Reply(stage1Raw: string): readonly string[] {
  if (!stage1Raw || !stage1Raw.trim()) return [];
  const byId = new Map<string, string>();
  const unnumbered: string[] = [];

  for (const line of stage1Raw.split(/\r?\n/)) {
    const clean = line.replace(/\*\*/g, "").trim();
    const indexMatch = clean.match(/^[-•*]?\s*idea-(\d+)\s*:\s*(.+)$/i);
    if (indexMatch?.[1] && indexMatch[2]) {
      const key = `idea-${indexMatch[1].padStart(2, "0")}`;
      const title = indexMatch[2].replace(/\[[^\]]*\]\s*-?\s*/g, "").replace(/^\[|\]$/g, "").trim().slice(0, 48);
      if (title && !byId.has(key)) byId.set(key, title);
      continue;
    }
    const headerMatch = clean.match(/^(?:###?\s*)?(?:الفكرة\s+[^:|]+|عنوان_الفكرة)\s*[:|]\s*(.+)$/i);
    if (headerMatch?.[1]) {
      const idInLine = clean.match(/idea-(\d+)/i)?.[1];
      const title = headerMatch[1].split("|")[0].replace(/^\[|\]$/g, "").trim().slice(0, 48);
      if (!title) continue;
      if (idInLine) {
        const key = `idea-${idInLine.padStart(2, "0")}`;
        if (!byId.has(key)) byId.set(key, title);
      } else if (!unnumbered.includes(title)) {
        unnumbered.push(title);
      }
    }
  }
  const combined = [...byId.values(), ...unnumbered];
  return combined.slice(0, 24);
}

export function extractQuestionsSummaryFromBookletStage2Reply(
  stage2Raw: string
): readonly string[] {
  if (!stage2Raw || !stage2Raw.trim()) return [];
  const results: string[] = [];
  for (const line of stage2Raw.split(/\r?\n/)) {
    const clean = line.replace(/\*\*/g, "").trim();
    const idMatch = clean.match(/معرف\s*السؤال\s*:\s*((?:practice|homework)-\d+-\d+)/i);
    if (idMatch?.[1]) {
      results.push(idMatch[1]);
      continue;
    }
    const bracketMatch = clean.match(/^(\[\d+\]|#\d+)\s*(.+)?$/i);
    if (bracketMatch?.[1]) {
      results.push(`${bracketMatch[1]} ${(bracketMatch[2] || "").slice(0, 20).trim()}`);
    }
  }
  return results.slice(0, 40);
}

export function buildBookletStageNotebookLMPrompt(
  config: BookletStagePromptConfig
): string {
  const branchSpec = MATH_BRANCHES_SSOT[config.branchId];
  const examplesCount = config.solvedExamplesPerIdea ?? 2;
  const drillsCount = config.drillsPerIdea ?? 2;
  const hwMcq = config.homeworkMcqCount ?? 4;
  const hwEssay = config.homeworkEssayCount ?? 2;
  const totalHw = hwMcq + hwEssay;

  const sharedRules = buildSharedMathInvariantsPromptBlock({
    branchId: config.branchId,
    notationLanguage: config.notationLanguage,
    lessonTitleArabic: config.lessonTitleArabic,
    unitTitleArabic: config.unitTitleArabic,
    gradeId: config.gradeId,
  });

  const customRule = config.customDirectivesArabic?.trim()
    ? `💡 توجيهات المعلم الخاصة: ${config.customDirectivesArabic.trim()}`
    : undefined;

  const scopeText =
    config.targetedScopeArabic?.trim() ||
    `${config.unitTitleArabic} — (${config.lessonTitleArabic})`;

  if (config.stageNumber === 1) {
    return [
      `مذكرة الشرح والأمثلة (المرحلة ١): ${branchSpec.nameArabic} | ${config.gradeNameArabic} | [${scopeText}].`,
      `🎯 الخطة الشاملة (حصر كافة أنماط التمارين): (١) ابدأ بـ «فهرس أفكار الدرس:» لحصر جميع أفكار الدرس وكل نمط تمرين مختلف وارد في الشرح والتدريبات والتقييمات بالمصادر كفكرة مستقلة لا تترك شاردة ولا واردة في التمارين. (٢) اشرح كل فكرة وقاعدتها/طريقتها وأورد (${examplesCount}) أمثلة محلولة عليها (بلا حاول بنفسك أو واجب هنا):`,
      ...(customRule ? [customRule] : []),
      sharedRules,
      "📐 قالب الإخراج الإلزامي للمرحلة ١:",
      "فهرس أفكار الدرس:",
      "- idea-01: [نوع المسألة] - [العنوان - المستوى: تأسيسي/متوسط/متقدم/للمتفوقين]",
      "---",
      "الفكرة الأولى: [العنوان] | المستوى: [المستوى] | نوع المسألة: [النوع] | معرف الفكرة: idea-01",
      "مفهوم الفكرة: [شرح موجز]",
      "القاعدة الرياضية: [القانون داخل $...$]",
      "المثال 1 | معرف المثال: example-01-01",
      "نص المسألة: [النص، ومعه بطاقة هوية الشكل [شكل: {...}] إن لزم (ممنوع «في الشكل المقابل» بدونها)]",
      "خطوات الحل:",
      "1. [خطوة ١]",
      "2. [خطوة ٢]",
      "الناتج النهائي: [الناتج بـ $...$ بالوحدة]",
      "نهاية الفكرة الأولى",
    ].join("\n");
  }

  const ideasLine =
    config.extractedStage1Ideas && config.extractedStage1Ideas.length > 0
      ? `📌 الأفكار المحصورة المطلوب توليد تدريباتها بالترتيب دون إسقاط: ${config.extractedStage1Ideas
          .map((t, i) => `idea-${String(i + 1).padStart(2, "0")}(${t})`)
          .join(" ، ")}.`
      : "📌 التزم بجميع أفكار الفهرس التي حصرتها في المرحلة ١ بالترتيب (idea-01, idea-02, ...) دون إسقاط أي فكرة.";

  if (config.stageNumber === 2) {
    const drillTemplateLines =
      drillsCount >= 2
        ? "#1 [نص التمرين الأول] | معرف السؤال: practice-01-01\n#2 [نص التمرين الثاني] | معرف السؤال: practice-01-02"
        : "#1 [نص التمرين] | معرف السؤال: practice-01-01";

    return [
      `مذكرة التدريبات والواجب (المرحلة ٢): ${branchSpec.nameArabic} | ${config.gradeNameArabic} | [${scopeText}].`,
      ideasLine,
      `📊 المطلوب من المصادر (بلا حلول): لكل فكرة أنشئ (${drillsCount}) تمارين «حاول بنفسك» مستقلة بلا دمج + واجب (${totalHw}) أسئلة = (${hwMcq}) [اختر] + (${hwEssay}) [مقالي].`,
      ...(customRule ? [customRule] : []),
      sharedRules,
      "📐 قالب الإخراج الإلزامي للمرحلة ٢ (كرره لكل فكرة):",
      "الفكرة الأولى: [العنوان] | معرف الفكرة: idea-01",
      "حاول بنفسك:",
      drillTemplateLines,
      "تمارين الواجب المنزلي:",
      "#1 [اختر] [النص] (أ) ... (ب) ... (جـ) ... (د) ... | معرف السؤال: homework-01-01",
      "#2 [مقالي] [النص، ومعه بطاقة هوية الشكل [شكل: {...}] إن لزم (ممنوع «في الشكل المقابل» بدونها)] | معرف السؤال: homework-01-02",
      "نهاية الفكرة الأولى",
    ].join("\n");
  }

  const qListLine =
    config.extractedStage2Questions && config.extractedStage2Questions.length > 0
      ? `📌 الأسئلة المطلوب حلها بالترتيب: ${config.extractedStage2Questions.join(" ، ")}.`
      : "📌 اكتب الحل النموذجي لجميع أسئلة المرحلة ٢ (حاول بنفسك والواجب لجميع الأفكار) بالترتيب.";

  return [
    `مذكرة نموذج الإجابة (المرحلة ٣): ${branchSpec.nameArabic} | ${config.gradeNameArabic} | [${scopeText}].`,
    ideasLine,
    qListLine,
    ...(config.includeMcqExplanations
      ? ["📝 شرح الاختياري: اكتب خطوات الحل التفصيلية لأسئلة الواجب [اختر] أيضاً وليس المقالي فقط."]
      : []),
    sharedRules,
    "📐 قالب الإخراج الإلزامي للمرحلة ٣ (بدون إعادة نص السؤال):",
    "نموذج إجابة | معرف الفكرة: idea-01",
    "معرف السؤال: practice-01-01",
    "خطوات الحل: [الخطوة ١ | الخطوة ٢]",
    "الناتج النهائي المعتمد: $...$",
  ].join("\n");
}
