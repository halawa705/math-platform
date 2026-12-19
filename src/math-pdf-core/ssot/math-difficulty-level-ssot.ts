/**
 * @file math-difficulty-level-ssot.ts
 * @description المصدر الوحيد لمقياس الصعوبة الخماسي الموحّد (سهل ← متوسط ← فوق المتوسط ← صعب ← فائقين)
 * وصياغاته عالية الأولوية في برومبتات NotebookLM عبر المراجعات وأوراق العمل والنماذج والاختبارات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 130 سطراً).
 */

export const MODULE_ID_MATH_DIFFICULTY_LEVEL_SSOT =
  "math_difficulty_level_ssot" as const;

export type MathDifficultyLevel =
  | "easy"
  | "medium"
  | "above_medium"
  | "hard"
  | "gifted";

export const DEFAULT_MATH_DIFFICULTY_LEVEL: MathDifficultyLevel = "medium";

export interface MathDifficultyLevelSpec {
  readonly id: MathDifficultyLevel;
  readonly labelAr: string;
  readonly shortHintAr: string;
  readonly promptDirectiveAr: string;
  readonly examFormsUniformAr: string;
  readonly examFormsProgressiveRampAr: readonly [string, string, string];
}

export const MATH_DIFFICULTY_LEVELS_LIST: readonly MathDifficultyLevelSpec[] = [
  {
    id: "easy",
    labelAr: "سهل",
    shortHintAr: "سقف صعوبة سهل فقط — مباشر ومبسط للطلبة الضعاف",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة [سهل / سقف أعلى]: جميع الأسئلة مباشرة ومبسطة بخطوة أو خطوتين فقط؛ يُمنع الصعود إلى المتوسط أو الأعلى إطلاقاً.",
    examFormsUniformAr: "سهل فقط للطلبة الضعاف (٩٠٪ مباشر مبسط بخطوة أو خطوتين، يُمنع الصعود لمتوسط أو أعلى)",
    examFormsProgressiveRampAr: [
      "سهل جداً مباشر (١٠٠٪ مباشر بخطوة واحدة)",
      "سهل تأسيسي (٨٥٪ مباشر، ١٥٪ تطبيق بسيط)",
      "سهل متدرج (٧٠٪ مباشر، ٣٠٪ تطبيق مباشر — يُمنع الصعود لمتوسط)",
    ],
  },
  {
    id: "medium",
    labelAr: "متوسط",
    shortHintAr: "سقف صعوبة متوسط (النزول لسهل فقط عند النقص)",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة [متوسط / سقف أعلى]: (٣٥٪ مباشر، ٥٠٪ تطبيقي، ١٥٪ ربط). يُمنع الصعود لفوق المتوسط أو أعلى؛ وعند النقص انزل لـ (سهل) فقط.",
    examFormsUniformAr: "متوسط سقف أعلى (يُمنع الصعود؛ عند النقص انزل لسهل)",
    examFormsProgressiveRampAr: [
      "تأسيسي مباشر (٦٥٪ مباشر)",
      "تطبيقي متوسط (٤٥٪ فهم وتطبيق)",
      "متوسط متوازن قياسي (٣٥٪ مباشر، ٥٠٪ تطبيقي، ١٥٪ ربط)",
    ],
  },
  {
    id: "above_medium",
    labelAr: "فوق المتوسط",
    shortHintAr: "سقف فوق المتوسط (النزول لمتوسط ثم سهل بحد أقصى مستويين)",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة [فوق المتوسط / سقف أعلى]: (٢٠٪ مباشر، ٥٥٪ ربط، ٢٥٪ تمييز). يُمنع الصعود لصعب؛ وعند النقص انزل لمتوسط ثم سهل فقط.",
    examFormsUniformAr: "فوق المتوسط سقف أعلى (يُمنع الصعود لصعب؛ عند النقص انزل لمتوسط أو سهل)",
    examFormsProgressiveRampAr: [
      "متوسط متوازن (٣٥٪ مباشر)",
      "تطبيقي نشط (٦٠٪ تطبيقي وربط)",
      "فوق المتوسط (٢٠٪ مباشر، ٥٥٪ ربط، ٢٥٪ تمييز)",
    ],
  },
  {
    id: "hard",
    labelAr: "صعب",
    shortHintAr: "سقف صعب فقط (بلا فائقين) مع تأليف مشابه أو نزول مستويين بحد أقصى",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة [صعب / سقف أعلى]: مسائل مركبة وبراهين متعددة الخطوات (يُمنع الصعود لمستوى الفائقين). عند النقص ألّف مشابهاً ضمن المصادر أو انزل لـ(فوق المتوسط/متوسط) فقط.",
    examFormsUniformAr: "صعب سقف أعلى (بلا فائقين؛ تأليف مشابه أو نزول لفوق المتوسط/متوسط)",
    examFormsProgressiveRampAr: [
      "متوسط متقدم (تطبيقي وربط)",
      "فوق المتوسط (مركب وتحليل)",
      "صعب دقيق (٥٥٪ مركب وبرهان — بلا فائقين)",
    ],
  },
  {
    id: "gifted",
    labelAr: "فائقين",
    shortHintAr: "يشمل الصعب والفائقين معاً + تأليف مشابه ضمن المصادر (ممنوع المتوسط والسهل)",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة [فائقين / الصعب والفائقين معاً]: تحدٍ ومهارات عليا وبراهين عميقة (بلا صعود فوق السقف). إن نقص العدد بالمصادر فألّف مسائل جديدة مشابهة ضمن المصادر، أو انزل إلى (فوق المتوسط) فقط؛ يُمنع منعاً باتاً إدراج أي سؤال متوسط أو سهل.",
    examFormsUniformAr: "فائقين + صعب معاً (عند النقص ألّف مشابهاً أو فوق المتوسط فقط — بلا متوسط/سهل)",
    examFormsProgressiveRampAr: [
      "فوق المتوسط متقدم (ربط عميق)",
      "صعب دقيق (مركب وبرهان)",
      "فائقين + صعب معاً (تحدٍ — بلا متوسط/سهل)",
    ],
  },
] as const;

export const MATH_DIFFICULTY_LEVELS_MAP: Readonly<
  Record<MathDifficultyLevel, MathDifficultyLevelSpec>
> = {
  easy: MATH_DIFFICULTY_LEVELS_LIST[0],
  medium: MATH_DIFFICULTY_LEVELS_LIST[1],
  above_medium: MATH_DIFFICULTY_LEVELS_LIST[2],
  hard: MATH_DIFFICULTY_LEVELS_LIST[3],
  gifted: MATH_DIFFICULTY_LEVELS_LIST[4],
};

export function normalizeMathDifficultyLevelSSOT(
  raw: unknown
): MathDifficultyLevel {
  switch (raw) {
    case "easy":
    case "foundational_gradual":
      return "easy";
    case "medium":
    case "standard_balanced":
      return "medium";
    case "above_medium":
      return "above_medium";
    case "hard":
    case "comprehensive_rigorous":
      return "hard";
    case "gifted":
    case "olympiad_challenge":
      return "gifted";
    default:
      return DEFAULT_MATH_DIFFICULTY_LEVEL;
  }
}

export function getMathDifficultyLabelArSSOT(raw: unknown): string {
  return MATH_DIFFICULTY_LEVELS_MAP[normalizeMathDifficultyLevelSSOT(raw)]
    .labelAr;
}

export function buildMathDifficultyPriorityPromptLineSSOT(
  raw: unknown
): string {
  return MATH_DIFFICULTY_LEVELS_MAP[normalizeMathDifficultyLevelSSOT(raw)]
    .promptDirectiveAr;
}

export function allowsControlledAnalogSynthesisSSOT(raw: unknown): boolean {
  const level = normalizeMathDifficultyLevelSSOT(raw);
  return level === "gifted" || level === "hard";
}

export function buildDifficultyAwareSourcePriorityRuleSSOT(
  raw: unknown
): string {
  if (allowsControlledAnalogSynthesisSSOT(raw)) {
    return "📚 المصادر والتأليف المنضبط: (١) التقييمات ← (٢) المدرسي ← (٣) المحافظات ← (٤) باقي المصادر. إن قلّ العدد المطلوب فـألّف مسائل مشابهة جداً ضمن حدود المصادر فقط (بلا خروج عنها).";
  }
  return "📚 المصادر (يُمنع الخروج عنها أو التأليف): (١) كتاب التقييمات ← (٢) الكتاب المدرسي ← (٣) المحافظات ← (٤) تمارين باقي المصادر الموجودة فقط.";
}
