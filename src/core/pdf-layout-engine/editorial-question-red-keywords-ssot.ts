/**
 * @file editorial-question-red-keywords-ssot.ts
 * @description قاموس وإبراز كلمات الاستفهام والأمر المحورية في القالب المدرسي الحديث (مطابق لمذكرة الدحيح):
 * يُبرز كلمات مثل: فإن، أيهما، أوجد، ما قيمة، فما، أي مما يلي، هل، اذكر، أثبت أن، برهن أن، حلل...
 * مع حدود كلمات عربية صارمة تمنع التطابق الخاطئ داخل الكلمات مثل «مما» أو «بينما».
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

export const MODULE_ID_EDITORIAL_QUESTION_RED_KEYWORDS_SSOT =
  "editorial_question_red_keywords_ssot" as const;

export interface EditorialProseKeywordSegment {
  readonly text: string;
  readonly isKeyword: boolean;
}

const ARABIC_LETTER_OR_DIGIT_RE = /[\u0621-\u064A\u0660-\u0669\u06F0-\u06F9a-zA-Z0-9_]/;

const EDITORIAL_KEYWORDS_PATTERN = [
  "(?:ثم\\s+)?(?:أوجد|اوجد|احسب|أحسب)\\s+(?:مع\\s+البرهان|بالبرهان)(?:\\s*:)?",
  "(?:ثم\\s+)?(?:أثبت|اثبت|برهن|بيّن|بين)\\s+(?:أن|ان)(?:\\s*:)?",
  "حلل\\s+كل(?:اً|ا)?\\s+مما\\s+(?:يأتي|يأتى|يلي|يلى)\\s+تحليل(?:اً|ا)?\\s+تام(?:اً|ا)?(?:\\s*:)?",
  "حلل\\s+تحليل(?:اً|ا)?\\s+تام(?:اً|ا)?(?:\\s*:)?",
  "(?:ف)?(?:أي|أى|اي|اى)\\s+مما\\s+(?:يلي|يلى|يأتي|يأتى)",
  "(?:ف)?(?:أي|أى|اي|اى)\\s+(?:الأعداد|الاعداد|المعادلات|العبارات|المقادير|الأشكال|الاشكال|الدوال|القيم|الزوايا|المثلثات)(?:\\s+(?:الآتية|الاتية|التالية))?",
  "(?:ف)?(?:أي|أى|اي|اى)\\s+من",
  "كم\\s+ينقص(?:\\s*:)?",
  "ما\\s+زيادة(?:\\s*:)?",
  "ما\\s+نقص(?:\\s*:)?",
  "اختصر\\s+(?:لأبسط|لابسط)\\s+صورة(?:\\s*:)?",
  "(?:مثل|مثّل)\\s+بياني(?:اً|ا)?(?:\\s*:)?",
  "(?:كون|كوّن)\\s+المعادلة(?:\\s*:)?",
  "(?:ف)?(?:أيهما|ايهما)(?:\\s*:)?",
  "(?:فإن|فان)(?:\\s*:)?",
  "فما(?:\\s+(?:قيمة|قياس|طول|مساحة|محيط|حجم|عدد|نوع|نسبة|معادلة|ميل|احتمال|درجة|رتبة))?(?:\\s*:)?",
  "ما\\s+(?:قيمة|قياس|طول|مساحة|محيط|حجم|عدد|نوع|اسم|الصيغة|المعادلة|مجموعة|احتمال|ميل|درجة|رتبة|النسبة|العدد|المقدار|الشكل|الزاوية|البعد|الأبعاد|السرعة|الزمن)(?:\\s*:)?",
  "(?:ثم\\s+)?(?:ف)?(?:أوجد|اوجد)(?:\\s*:)?",
  "(?:ثم\\s+)?(?:ف)?(?:احسب|أحسب)(?:\\s*:)?",
  "(?:حلل|حلّل)(?:\\s*:)?",
  "(?:اذكر|أذكر)(?:\\s*:)?",
  "(?:اجمع|أجمع)(?:\\s*:)?",
  "(?:اطرح|أطرح)(?:\\s*:)?",
  "(?:بسط|بسّط|اختصر)(?:\\s*:)?",
  "(?:قارن|رتب|رتّب|أكمل|اكمل|استنتج|حدد|حدّد|عين|عيّن|ارسم|أجب|اجب)(?:\\s*:)?",
  "(?:هل|لماذا|متى|أين|كم)(?:\\s*:)?",
].join("|");

const KEYWORDS_SCAN_RE = new RegExp(`(${EDITORIAL_KEYWORDS_PATTERN})`, "g");

function isArabicWordBoundary(
  source: string,
  matchStart: number,
  matchText: string
): boolean {
  const prevChar = matchStart > 0 ? source[matchStart - 1] : "";
  if (prevChar && ARABIC_LETTER_OR_DIGIT_RE.test(prevChar)) return false;

  const endIdx = matchStart + matchText.length;
  const trimmedEnd = matchText.trimEnd();
  if (trimmedEnd.endsWith(":")) return true;

  const nextChar = endIdx < source.length ? source[endIdx] : "";
  if (nextChar && ARABIC_LETTER_OR_DIGIT_RE.test(nextChar)) return false;
  return true;
}

/** يقسّم شريحة نص عربي (خارج `$...$`) إلى مقاطع عادية وكلمات محورية ملوّنة بحدود كلمات صارمة. */
export function splitProseByEditorialQuestionKeywords(
  proseSegment: string
): readonly EditorialProseKeywordSegment[] {
  if (!proseSegment) return [];
  const out: EditorialProseKeywordSegment[] = [];
  let cursor = 0;
  KEYWORDS_SCAN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = KEYWORDS_SCAN_RE.exec(proseSegment)) !== null) {
    const matched = match[0];
    const start = match.index;
    if (!isArabicWordBoundary(proseSegment, start, matched)) {
      continue;
    }
    if (start > cursor) {
      out.push({ text: proseSegment.slice(cursor, start), isKeyword: false });
    }
    out.push({ text: matched, isKeyword: true });
    cursor = start + matched.length;
  }

  if (cursor < proseSegment.length) {
    out.push({ text: proseSegment.slice(cursor), isKeyword: false });
  }
  return out;
}

/** يوحّد نقاط الفراغ في القالب المدرسي الحديث إلى خط نقطي منسّق (............). */
export function normalizeEditorialBlankDots(text: string): string {
  if (!text) return text;
  return text.replace(/(?:\.{3,}|…+)/g, "............");
}
