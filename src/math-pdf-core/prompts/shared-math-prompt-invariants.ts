/**
 * @file shared-math-prompt-invariants.ts
 * @description القواعد الحاكمة المكثفة لجميع برومبتات الرياضيات الموجهة إلى NotebookLM شاملة التفكيك الذكي للأفكار وترتيب المصادر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 95 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { MATH_BRANCHES_SSOT } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage } from "../ssot/numeral-and-unit-ssot";
import { buildSmartGeometryPromptGuidance } from "./smart-geometry-prompt-director";

export const MODULE_ID_SHARED_MATH_PROMPT_INVARIANTS =
  "shared_math_prompt_invariants" as const;

export const SOURCE_PRIORITY_HIERARCHY_RULE_AR =
  "📚 المصادر (يُمنع الخروج عنها أو التأليف): (١) كتاب التقييمات ← (٢) الكتاب المدرسي ← (٣) الإدارات والمحافظات ← (٤) تمارين باقي المصادر الموجودة فقط.";

export const EXHAUSTIVE_IDEA_SPECTRUM_RULE_AR =
  "🔬 الحصر والترتيب المنهجي: غطِّ أفكار الشرح والتمارين وفق تسلسل الدروس وتدرج المستوى (تأسيسي ← تطبيقي ← متفوقين) بلا اختلاق.";

const COMPACT_MATH_PROMPT_INVARIANTS_EN: readonly string[] = [
  "1. منع التكرار: كل سؤال يختبر فكرة رياضية مستقلة ومختلفة.",
  "2. MCQ: 4 بدائل (أ، ب، جـ، د) بإجابة واحدة فقط صحيحة + 3 مشتتات ذكية موزعة بالتساوي.",
  "3. الصياغة: #1، `$...$`، الوحدات عربية (`$5$ سم`)، البرهان ($\\because$/$\\therefore$)، بلا `【...】`/`[1]`.",
  "4. الفترات بـ `\\lbrack`/`\\rbrack` (`$\\lbrack 1,5\\rbrack$`) لا `[..]`، والجذور `\\cbrt{x}`/`\\nroot{n}{x}`.",
  "5. الانضباط: بلا تفكير بصوت عالٍ أو بدائل أو ####.",
] as const;

const COMPACT_MATH_PROMPT_INVARIANTS_AR: readonly string[] = [
  "1. منع التكرار: كل سؤال يختبر فكرة رياضية مستقلة ومختلفة.",
  "2. MCQ: ٤ بدائل (أ، ب، جـ، د) بإجابة واحدة فقط صحيحة + ٣ مشتتات ذكية موزعة بالتساوي.",
  "3. الصياغة: #1، `$...$`، الوحدات عربية (`$5$ سم`)، البرهان ($\\because$/$\\therefore$)، بلا `【...】`/`[1]`.",
  "4. الفترات بـ `\\lbrack`/`\\rbrack` (`$\\lbrack 1,5\\rbrack$`) لا `[..]`، والجذور `\\cbrt{س}`/`\\nroot{ن}{س}`.",
  "5. الانضباط: بلا تفكير بصوت عالٍ أو بدائل أو ####.",
] as const;

export function buildSharedMathInvariantsPromptBlock(params: {
  readonly branchId: MathBranchId;
  readonly coveredBranchIds?: readonly MathBranchId[];
  readonly branchHeaderLabelAr?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly lessonTitleArabic?: string;
  readonly unitTitleArabic?: string;
  readonly gradeId?: string;
  readonly stage?: "primary" | "preparatory" | "secondary";
  readonly sourcePriorityOverrideAr?: string;
}): string {
  const branchSpec = MATH_BRANCHES_SSOT[params.branchId];
  const isMultiBranch = (params.coveredBranchIds?.length ?? 0) >= 2;
  const effectiveBranchLabel = params.branchHeaderLabelAr?.trim() || (isMultiBranch ? "الرياضيات الشاملة" : branchSpec.nameArabic);
  const effectiveNotation: MathNotationLanguage = params.notationLanguage ?? "english";
  const notationRule =
    effectiveNotation === "english"
      ? "إنجليزية مطابقة للمنهج الجديد بالمصادر (0-9، x, y, z، والرؤوس A, B, C, D, M — يُمنع تعريبها إلى أ، ب، جـ، م، س، ص)"
      : "عربية (س، ص، أ، ب، جـ، ح، جا، جتا، ظا)";

  const geometryDirective = buildSmartGeometryPromptGuidance({
    branchId: params.branchId,
    coveredBranchIds: params.coveredBranchIds,
    notationLanguage: effectiveNotation,
    lessonTitleArabic: params.lessonTitleArabic,
    unitTitleArabic: params.unitTitleArabic,
    gradeId: params.gradeId,
    stage: params.stage,
  });

  const trigDirective =
    params.branchId === "trigonometry" || params.coveredBranchIds?.includes("trigonometry")
      ? "📐 حساب المثلثات: لقوانين الزوايا الخاصة (30°، 60°، 45°)، رتّب النسب في جدول مقارنة منظم (الزاوية | جا | جتا | ظا)، واجعل كل خطوة حل واضحة ومؤطرة لتجنب تداخل الكسور."
      : undefined;

  const compactRules =
    effectiveNotation === "english"
      ? COMPACT_MATH_PROMPT_INVARIANTS_EN
      : COMPACT_MATH_PROMPT_INVARIANTS_AR;

  return [
    params.sourcePriorityOverrideAr ?? SOURCE_PRIORITY_HIERARCHY_RULE_AR,
    EXHAUSTIVE_IDEA_SPECTRUM_RULE_AR,
    `📌 الفرع (${effectiveBranchLabel}) | الرموز: ${notationRule}.`,
    ...(geometryDirective ? [geometryDirective] : []),
    ...(trigDirective ? [trigDirective] : []),
    ...compactRules,
  ].join("\n");
}
