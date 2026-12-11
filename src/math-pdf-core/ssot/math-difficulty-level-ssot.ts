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
    shortHintAr: "مباشر ومبسط للطلبة الضعاف والتأسيس",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة المطلوب [سهل / للطلبة الضعاف]: جميع الأسئلة مباشرة ومبسطة وتطبيق مباشر على القاعدة بخطوة أو خطوتين فقط؛ يُمنع التعقيد أو المسائل المركبة.",
    examFormsUniformAr: "سهل للطلبة الضعاف (٩٠٪ مباشر مبسط بخطوة أو خطوتين، بلا تعقيد)",
    examFormsProgressiveRampAr: [
      "سهل جداً مباشر (١٠٠٪ مباشر بخطوة واحدة)",
      "سهل تأسيسي (٨٥٪ مباشر، ١٥٪ تطبيق بسيط)",
      "سهل متدرج (٧٠٪ مباشر، ٣٠٪ تطبيق مباشر)",
    ],
  },
  {
    id: "medium",
    labelAr: "متوسط",
    shortHintAr: "متوازن قياسي يناسب الطالب المتوسط",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة المطلوب [متوسط / متوازن]: توازن قياسي (٣٥٪ مباشر، ٥٠٪ تطبيقي متوسط، ١٥٪ ربط خفيف) يناسب الطالب المتوسط والاختبار المدرسي القياسي.",
    examFormsUniformAr: "متوسط متوازن قياسي (٣٥٪ مباشر، ٥٠٪ تطبيقي، ١٥٪ ربط خفيف)",
    examFormsProgressiveRampAr: [
      "تأسيسي مباشر (٦٥٪ مباشر)",
      "تطبيقي متوسط (٤٥٪ فهم وتطبيق)",
      "متوسط متوازن قياسي (٣٥٪ مباشر، ٥٠٪ تطبيقي، ١٥٪ ربط)",
    ],
  },
  {
    id: "above_medium",
    labelAr: "فوق المتوسط",
    shortHintAr: "تطبيقي وربط بين فكرتين بخطوات متعددة",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة المطلوب [فوق المتوسط]: ركّز على التطبيق والربط بين فكرتين وخطوات حل متعددة (٢٠٪ مباشر، ٥٥٪ تطبيقي وربط، ٢٥٪ تمييز).",
    examFormsUniformAr: "فوق المتوسط (٢٠٪ مباشر، ٥٥٪ تطبيقي وربط، ٢٥٪ تمييز)",
    examFormsProgressiveRampAr: [
      "متوسط متوازن (٣٥٪ مباشر)",
      "تطبيقي نشط (٦٠٪ تطبيقي وربط)",
      "فوق المتوسط (٢٠٪ مباشر، ٥٥٪ ربط، ٢٥٪ تمييز)",
    ],
  },
  {
    id: "hard",
    labelAr: "صعب",
    shortHintAr: "مسائل دقيقة ومركبة وبراهين متعددة الخطوات",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة المطلوب [صعب]: أسئلة دقيقة ومركبة وبراهين متعددة الخطوات وأفكار غير مباشرة (١٥٪ تطبيقي، ٥٥٪ مركب وبرهان دقيق، ٣٠٪ مهارات عليا).",
    examFormsUniformAr: "صعب ومركب (١٥٪ تطبيقي، ٥٥٪ مركب وبرهان دقيق، ٣٠٪ عليا)",
    examFormsProgressiveRampAr: [
      "فوق المتوسط (٤٥٪ تطبيقي وربط)",
      "صعب دقيق (٥٠٪ مركب وبرهان)",
      "صعب جداً وشامل (٥٥٪ برهان دقيق، ٣٥٪ مهارات عليا)",
    ],
  },
  {
    id: "gifted",
    labelAr: "فائقين",
    shortHintAr: "صعب للغاية وحصراً للمتفوقين وتفكير ابتكاري",
    promptDirectiveAr:
      "🔥 أولوية قصوى — مستوى الصعوبة المطلوب [فائقين / صعب للغاية]: حصراً للطلبة المتفوقين — مسائل تحدٍ ومستويات عليا وربط عميق وبراهين مبتكرة؛ يُمنع الأسئلة المباشرة السهلة.",
    examFormsUniformAr: "فائقين / صعب للغاية (٣٠٪ مركب عميق، ٧٠٪ تحدٍ وابتكار بلا أسئلة سهلة)",
    examFormsProgressiveRampAr: [
      "صعب دقيق (٤٥٪ برهان، ٣٥٪ عليا)",
      "متقدم جداً (٥٥٪ عليا وربط عميق)",
      "فائقين / صعب للغاية (٣٠٪ مركب، ٧٠٪ تحدٍ وابتكار)",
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
