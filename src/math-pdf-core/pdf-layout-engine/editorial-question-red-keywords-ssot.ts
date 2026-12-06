/**
 * @file editorial-question-red-keywords-ssot.ts
 * @description قاموس وإبراز كلمات الاستفهام والشرط والأمر المحورية في القالب المدرسي الحديث (مطابق لمذكرة الدحيح):
 * يغطي كافة فروع الرياضيات (ابتدائي، إعدادي، ثانوي) مع حراسة نحوية صارمة تمنع التطابق الخاطئ
 * داخل الكلمات أو التراكيب الخبرية مثل «مما»، «بينما»، «النسبة بين»، «بدوران ما»، «مجموعة حل»، «أي أن».
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 190 سطراً).
 */

export const MODULE_ID_EDITORIAL_QUESTION_RED_KEYWORDS_SSOT =
  "editorial_question_red_keywords_ssot" as const;

export interface EditorialProseKeywordSegment {
  readonly text: string;
  readonly isKeyword: boolean;
}

const ARABIC_LETTER_OR_DIGIT_RE = /[\u0621-\u064A\u0660-\u0669\u06F0-\u06F9a-zA-Z0-9_]/;
const CLAUSE_START_BEFORE_RE = /(?:^|[\n،؛:.؟!«"(\[]\s*|\d+\s*[\)\.\-–]\s*)$/;
const SOLVE_NOUN_CONTEXT_BEFORE_RE = /(?:مجموعة|عدد|يمثل|تمثل|هو|هي|عن|بدون|لإيجاد|لايجاد)\s+$/;

const MA_FOLLOWING_NOUNS = [
  "هو", "هي", "هى", "هما", "رأس", "راس", "قيمة", "قيم", "قياس", "أطوال", "اطوال", "طول",
  "عرض", "ارتفاع", "نصف\\s+قطر", "قطر", "محيط", "مساحة", "حجم", "سعة",
  "عدد", "رقم", "نوع", "اسم", "رمز", "رتبة", "درجة", "معامل", "ناتج",
  "مجموع", "حاصل", "خارج", "باقي", "باقى", "فرق", "ضعف", "نصف", "ثلث", "ربع",
  "معكوس", "مرافق", "مقلوب", "مجال", "مدى", "اطراد", "ميل", "معادلة",
  "متباينة", "صيغة", "مجموعة", "حل", "جذور", "جذرا", "جذر",
  "إحداثيات", "إحداثيا", "إحداثي", "احداثيات", "احداثيا", "احداثي",
  "صورة", "موضع", "أبعاد", "ابعاد", "بعد", "مسافة", "إزاحة", "ازاحة",
  "سرعة", "عجلة", "زمن", "قوة", "محصلة", "عزم", "ضغط", "شغل", "قدرة", "طاقة",
  "وزن", "كتلة", "احتمال", "وسط", "وسيط", "منوال", "انحراف", "تباين",
  "نهاية", "مشتقة", "تكامل", "معدل", "إشارة", "اشارة", "شرط", "علاقة",
  "نسبة", "مقياس", "تقدير",
  "أكبر", "اكبر", "أصغر", "اصغر", "أقصى", "اقصى", "أقل", "اقل",
  "أعلى", "اعلى", "أدنى", "ادنى", "أبسط", "ابسط",
].sort((a, b) => b.length - a.length).join("|");

const FAMA_FOLLOWING_NOUNS = [
  "هو", "هي", "هى", "هما", "قيمة", "قيم", "قياس", "أطوال", "اطوال", "طول",
  "مساحة", "محيط", "حجم", "عدد", "نوع", "نسبة", "معادلة", "ميل", "احتمال",
  "درجة", "رتبة", "مجال", "مدى",
  "إحداثيات", "إحداثيا", "إحداثي", "احداثيات", "احداثيا", "احداثي",
  "صورة", "ناتج", "باقي", "باقى", "خارج", "مجموع", "فرق", "سرعة", "زمن",
  "مسافة", "قوة", "محصلة", "عزم",
].sort((a, b) => b.length - a.length).join("|");

const EDITORIAL_KEYWORDS_PATTERN = [
  "(?:(?:و|ف|ثم)\\s+)?(?:أوجد|اوجد|احسب|أحسب)\\s+(?:مع\\s+البرهان|بالبرهان|جبري(?:اً|ا)|بياني(?:اً|ا))(?:\\s*:)?",
  "(?:(?:و|ف|ثم)\\s+)?(?:أثبت|اثبت|برهن)\\s+(?:على\\s+)?(?:أن|ان)(?:\\s*:)?",
  "(?:(?:ثم\\s+)?(?:و|ف)?\\s*)?(?:بيّن|بين)\\s+(?:أن|ان|ما\\s+إذا|هل|بالبرهان|بالخطوات)(?:\\s*:)?",
  "(?:(?:ثم\\s+)?(?:و|ف)?\\s*)?(?:بيّن|بين)\\s+(?:نوع|سبب|درجة|رتبة|عدد|موضع|حالة)(?:\\s*:)?",
  "حلل\\s+كل(?:اً|ا)?\\s+مما\\s+(?:يأتي|يأتى|يلي|يلى)\\s+تحليل(?:اً|ا)?\\s+تام(?:اً|ا)?(?:\\s*:)?",
  "حلل\\s+تحليل(?:اً|ا)?\\s+تام(?:اً|ا)?(?:\\s*:)?",
  "(?:حُل|حل)\\s+(?:المعادلة|المعادلتين|المعادلات|المتباينة|المتباينتين|المتباينات|النظام|المثلث)(?:\\s*:)?",
  "ضع\\s+(?:(?:الدالة|دالة|الكسر(?:\\s+الجبري)?|المقدار|الناتج|كل(?:اً|ا)?\\s+مما\\s+(?:يأتي|يأتى|يلي|يلى))(?:\\s+(?:الآتي|الآتى|التالي|التالى))?\\s+)?في\\s+(?:أبسط|ابسط)\\s+صورة(?:\\s*:)?",
  "اختصر\\s+(?:لأبسط|لابسط|إلى\\s+أبسط|الى\\s+ابسط)\\s+صورة(?:\\s*:)?",
  "(?:مثل|مثّل)\\s+بياني(?:اً|ا)?(?:\\s*:)?",
  "(?:كون|كوّن)\\s+(?:المعادلة|المعادلتين|جدول(?:اً|ا)?)(?:\\s*:)?",
  "(?:تحقق|تأكد)\\s+من(?:\\s+(?:أن|ان))?(?:\\s*:)?",
  "(?:عبر|عبّر)\\s+عن(?:\\s*:)?",
  "(?:قرب|قرّب)\\s+(?:لأقرب|لاقرب)(?:\\s*:)?",
  "(?:قدر|قدّر)\\s+ناتج(?:\\s*:)?",
  "(?:في|فى|إلى|الى|من)\\s+(?:أي|أى|اي|اى)(?!\\s+(?:أن|ان)(?=$|[\\s،؛:.؟!]))",
  "(?:ف|و|ب|ل)?(?:أي|أى|اي|اى)\\s+مما\\s+(?:يلي|يلى|يأتي|يأتى)",
  "(?:ف|و|ب|ل)?(?:أي|أى|اي|اى)\\s+من",
  "(?:ف|و|ب|ل)?(?:أي|أى|اي|اى)\\s+ال[\\u0621-\\u064A]+",
  "(?:ف|و|ب|ل)?(?:أيهما|ايهما|أيهم|ايهم|أيتهما|ايتهما)(?:\\s*:)?",
  "كم\\s+ينقص(?:\\s*:)?",
  "ما\\s+زيادة(?:\\s*:)?",
  "ما\\s+نقص(?:\\s*:)?",
  "(?:فإن|فان|فإنه|فانه|فإنها|فانها|فإنهما|فانهما)(?:\\s*:)?",
  `(?:و)?فما(?!\\s*(?:يلي|يلى|يأتي|يأتى))(?:\\s+(?:${FAMA_FOLLOWING_NOUNS}))?(?:\\s*:)?`,
  `(?:و)?ما\\s+(?:${MA_FOLLOWING_NOUNS})(?:\\s*:)?`,
  "(?:و)?ما\\s+ال[\\u0621-\\u064A]+(?:\\s*:)?",
  "(?:ف|و|ب)?(?:أي|أى)(?!\\s+(?:أن|ان)(?=$|[\\s،؛:.؟!]))(?:\\s*:)?",
  "(?:ثم\\s+)?(?:و|ف)?(?:أوجد|اوجد|احسب|أحسب|استنتج|برهن|أثبت|اثبت|رتب|رتّب)(?:\\s*:)?",
  "(?:(?:ثم\\s+)?(?:و|ف)?)?(?:حلل|حلّل|اذكر|أذكر|اجمع|أجمع|اطرح|أطرح|اضرب|اقسم|بسط|بسّط|اختصر|قارن|أكمل|اكمل|اختر|إختر|حدد|حدّد|عين|عيّن|ارسم|أرسم|أجب|اجب|اكتب|أكتب|ضع|ادرس|اشتق|فاضل|كامل|علل|علّل|فسر|فسّر|وضح|وضّح|استخدم|استعمل)(?:\\s*:)?",
  "(?:و|ف|أ)?هل(?:\\s*:)?",
  "(?:و|ف|ب)?كم(?:\\s*:)?",
  "(?:و|ف)?(?:لماذا|ماذا|كيف|متى|أين|اين)(?:\\s*:)?",
].join("|");

const KEYWORDS_SCAN_RE = new RegExp(`(${EDITORIAL_KEYWORDS_PATTERN})`, "g");

const CLAUSE_START_MA_AL_RE = /^(?:و)?ما\s+ال[\u0621-\u064A]+(?:\s*:)?$/;
const BARE_MA_NOUN_RE = new RegExp(`^ما\\s+(?:${MA_FOLLOWING_NOUNS})(?:\\s*:)?$`);
const BARE_AY_RE = /^(?:ف|و|ب)?(?:أي|أى)(?:\s*:)?$/;
const BAYYIN_NOUN_RE = /^(?:(?:و|ف|ثم)\s+)?(?:بيّن|بين)\s+(?:نوع|سبب|درجة|رتبة|عدد|موضع|حالة)(?:\s*:)?$/;
const SOLVE_CMD_RE = /^(?:حُل|حل)\s+/;
const BARE_KAM_RE = /^كم(?:\s*:)?$/;

export interface EditorialKeywordSplitOptions {
  readonly precededByMathOrNumber?: boolean;
}

function isValidKeywordMatch(
  source: string,
  matchStart: number,
  matchText: string,
  options?: EditorialKeywordSplitOptions
): boolean {
  const prevChar = matchStart > 0 ? source[matchStart - 1] : "";
  if (prevChar && ARABIC_LETTER_OR_DIGIT_RE.test(prevChar)) return false;

  const endIdx = matchStart + matchText.length;
  const trimmedEnd = matchText.trimEnd();
  if (!trimmedEnd.endsWith(":")) {
    const nextChar = endIdx < source.length ? source[endIdx] : "";
    if (nextChar && ARABIC_LETTER_OR_DIGIT_RE.test(nextChar)) return false;
  }

  const beforeSlice = source.slice(0, matchStart);
  if (BARE_KAM_RE.test(matchText.trim())) {
    if (options?.precededByMathOrNumber && /^\s*$/.test(beforeSlice)) return false;
    if (/[\d٠-٩]\s*$/.test(beforeSlice)) return false;
    const afterSlice = source.slice(endIdx);
    if (/^\s*(?:[؟؛.،,)\]/²³]|$)/.test(afterSlice)) return false;
  }
  if (CLAUSE_START_MA_AL_RE.test(matchText) || BARE_MA_NOUN_RE.test(matchText) || BARE_AY_RE.test(matchText)) {
    return CLAUSE_START_BEFORE_RE.test(beforeSlice);
  }
  if (BAYYIN_NOUN_RE.test(matchText)) {
    const startsWithConj = /^(?:و|ف|ثم)\s+/.test(matchText) || matchText.startsWith("بيّن");
    return startsWithConj || CLAUSE_START_BEFORE_RE.test(beforeSlice);
  }
  if (SOLVE_CMD_RE.test(matchText) && SOLVE_NOUN_CONTEXT_BEFORE_RE.test(beforeSlice)) {
    return false;
  }
  return true;
}

/** يقسّم شريحة نص عربي (خارج `$...$`) إلى مقاطع عادية وكلمات محورية ملوّنة بحدود كلمات صارمة. */
export function splitProseByEditorialQuestionKeywords(
  proseSegment: string,
  options?: EditorialKeywordSplitOptions
): readonly EditorialProseKeywordSegment[] {
  if (!proseSegment) return [];
  const out: EditorialProseKeywordSegment[] = [];
  let cursor = 0;
  KEYWORDS_SCAN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = KEYWORDS_SCAN_RE.exec(proseSegment)) !== null) {
    const matched = match[0];
    const start = match.index;
    if (!isValidKeywordMatch(proseSegment, start, matched, options)) {
      KEYWORDS_SCAN_RE.lastIndex = start + 1;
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
