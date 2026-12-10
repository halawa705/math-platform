/**
 * @file notebooklm-stage-envelope-cleaner.ts
 * @description منظف غلاف ردود NotebookLM: يزيل ترويسات المراحل والبيانات الوصفية في أعلى الرد
 * وعبارات الانتقال الحوارية (جاهزون للانتقال إلى المرحلة...) وإحصاءات توزيع البدائل والخواتيم الختامية
 * لمنع تسربها كسؤال وهمي في المراجعة والاختبار والمذكرة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 130 سطراً).
 */

export const MODULE_ID_NOTEBOOKLM_STAGE_ENVELOPE_CLEANER =
  "notebooklm_stage_envelope_cleaner" as const;

const HEADER_TITLE_LINE_RE =
  /^\s*#{1,6}\s*(?:مراجعة|اختبار|امتحان|نموذج|مذكرة|ورقة\s*عمل|المرحلة|بنك\s*أسئلة|أسئلة\s+(?:الاختيار|مقالية)|جدول\s+|ملخص\s+|قوانين\s+|تذكير\s+)[^\n]*$/i;

const METADATA_LINE_RE =
  /^\s*(?:[-•*]\s*)?(?:\*{0,2})(?:الفرع|الصف|المادة|النطاق(?:\s*الحصري)?|العدد(?:\s*الإلزامي)?|الزمن|الدرجة(?:\s*الكلية)?|الفصل\s*الدراسي)(?:\*{0,2})\s*:[^\n]*$/i;

const HORIZONTAL_RULE_LINE_RE = /^\s*[-*_]{3,}\s*$/;

const STAGE_TRANSITION_CHATTER_CORE =
  "(?:(?:🎯|📋|💡|✨|📝|🚀|✅|📄)\\s*)*\\*{0,2}(?:جاهز(?:ون|ين|ة)?\\s+(?:الآن\\s+)?(?:للانتقال|لنقلك|للبدء|للمرحلة|للمتابعة)|مستعد(?:ون|ين|ة)?\\s+(?:الآن\\s+)?(?:للانتقال|لنقلك|للبدء|للمرحلة|للمتابعة)|(?:ننتقل\\s+الآن|للانتقال)\\s+إلى\\s+المرحلة\\s*(?:[١٢٣123]|التالية)|هل\\s+ننتقل\\s+(?:الآن\\s+)?إلى\\s+\\*{0,2}المرحلة|الخطوة\\s+التالية(?:\\s+المتاحة)?|خطوة\\s+تالية\\s+اقتراحية|اقتراح\\s+الخطوة\\s+التالية|خطوة\\s+اقتراحية|يمكنني\\s+(?:تنظيم|تجميع|إعداد|تجهيز|كتابة|تصدير|تنسيق)|يمكننا\\s+الآن\\s+(?:تجميع|الانتقال|البدء|إعداد|تجهيز|استكمال)|هل\\s+(?:ترغب|تود)\\s+(?:في\\s+)?(?:البدء|الانتقال|تحويل|تصدير|إعداد|تجهيز)|(?:تحب|تريد|عايز|حابب)\\s+(?:نبدأ|نجمع|ننتقل|نعمل|نجهز|نكمل|أبدأ|أجمع|أجهز)|بانتظار\\s+تعليماتك|إذا\\s+كنت\\s+مستعداً|إذا\\s+(?:أردت|رغبت|شئت|أحببت)\\s+(?:الانتقال|في\\s+الانتقال|تعديل|البدء|الاستكمال))";

const TRANSITION_CHATTER_LINE_RE = new RegExp(
  `^\\s*["“«'\\*\\d.)\\s-]*${STAGE_TRANSITION_CHATTER_CORE}[^\\n]*$`,
  "i"
);

const TRAILING_STATS_AND_CHAT_PATTERNS: readonly RegExp[] = [
  /(?:^|\n)\s*(?:[-*_]{3,}\s*\n+\s*)?\*{0,2}إحصاء\s+توزيع\s+مفاتيح\s+الإجابة[\s\S]*$/i,
  /(?:^|\n)\s*(?:[-•*]\s*)?\*{0,2}التكرار\s+المتتالي\*{0,2}\s*:[\s\S]*$/i,
  new RegExp(
    `(?:^|\\n)\\s*(?:[-*_]{3,}\\s*\\n+\\s*)?["“«'\\s]*${STAGE_TRANSITION_CHATTER_CORE}[\\s\\S]*$`,
    "i"
  ),
];

const NON_QUESTION_BLOCK_START_RE = new RegExp(
  `^(?:\\*{0,2}إحصاء\\s+توزيع|[-•*]?\\s*الحرف\\s*\\([أابجد]\\)\\s*:\\s*\\d+|[-•*]?\\s*التكرار\\s+المتتالي\\s*:|${STAGE_TRANSITION_CHATTER_CORE}|مراجعة\\s+مقرر|المرحلة\\s+[١٢٣123])`,
  "i"
);

function stripLeadingNoiseForMetaCheck(raw: string): string {
  return raw
    .replace(/^[\s"“«'#*•\-🎯📋💡✨📝🚀✅📄]+/, "")
    .replace(/[\s"”»'*]+$/, "")
    .trim();
}

function isEnvelopeHeaderOrMetaLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (HEADER_TITLE_LINE_RE.test(trimmed)) return true;
  if (METADATA_LINE_RE.test(trimmed)) return true;
  if (HORIZONTAL_RULE_LINE_RE.test(trimmed)) return true;
  if (TRANSITION_CHATTER_LINE_RE.test(trimmed)) return true;
  if (/^\*{1,2}(?:الفرع|الصف|النطاق|العدد)/i.test(trimmed)) return true;
  return false;
}

const SECTION_HEADING_LINE_RE =
  /^\s*#{1,6}\s+(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً|ثامناً|تاسعاً|عاشراً|الدرس\s+(?:الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر)|الوحدة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة)|القسم|الجزء)(?=\s|:|$)[^\n]*$/gim;

const BARE_LESSON_HEADER_LINE_RE =
  /^\s*(?:[•\-*–—]\s*)?(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً|ثامناً|تاسعاً|عاشراً)\s*:\s*الدرس(?=\s|$)[^\n]*$/gim;

const BARE_LESSON_HEADER_SINGLE_TEST_RE =
  /^\s*(?:[•\-*–—]\s*)?(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً|ثامناً|تاسعاً|عاشراً)\s*:\s*الدرس(?=\s|$)/i;

const ORPHAN_HASH_LINE_RE = /^\s*#{2,6}\s*$/gim;

const SELF_TALK_RESET_PIVOT_GLOBAL_RE =
  /(?:^|\s|\)|\.|؟)(?:لنستخدم|لنكتب|لنلتزم|دعنا\s+نستخدم|الأدق\s+أن\s+نكتب)[^\n:!.؟]{3,90}?(?:الدقيقة|الدقيق|الصحيح|الصحيحة|المضبوط|المعتمد|المعتمدة|التقييمات)[^\n:!.؟]*?[:!]\s*/gi;

export function isBareLessonHeaderLine(line: string): boolean {
  return BARE_LESSON_HEADER_SINGLE_TEST_RE.test((line || "").trim());
}

/** يزيل استطرادات التفكير الذاتي ومراجعة المصادر من داخل نص السؤال مع الإبقاء على الصيغة النهائية الدقيقة. */
export function stripNotebookLMSelfTalkMonologue(promptText: string): string {
  if (!promptText) return "";
  let cleaned = promptText
    .replace(SECTION_HEADING_LINE_RE, "")
    .replace(BARE_LESSON_HEADER_LINE_RE, "")
    .replace(ORPHAN_HASH_LINE_RE, "")
    .trim();

  const matches = Array.from(cleaned.matchAll(SELF_TALK_RESET_PIVOT_GLOBAL_RE));
  for (let i = matches.length - 1; i >= 0; i--) {
    const pivotMatch = matches[i];
    if (pivotMatch.index === undefined) continue;
    const afterPivot = cleaned.slice(pivotMatch.index + pivotMatch[0].length).trim();
    const meaningfulAfter = afterPivot.replace(/[\s.,،؛:!؟?\-*•#$()[\]{}]+/g, "");
    if (meaningfulAfter.length >= 16) {
      const hadFigPrefix = /^\s*في\s+الشكل\s+المقابل\s*[:،]?/.test(cleaned);
      const afterHasFigPrefix = /^\s*في\s+الشكل\s+المقابل\b/.test(afterPivot);
      cleaned = hadFigPrefix && !afterHasFigPrefix ? `في الشكل المقابل: ${afterPivot}` : afterPivot;
      break;
    }
  }

  return cleaned
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripOuterEnvelopeQuotes(raw: string): string {
  let t = raw.replace(/^[\s"“]+|[\s"”]+$/g, "").trim();
  while (t.startsWith("«") && t.endsWith("»")) {
    const inner = t.slice(1, -1);
    if (inner.includes("»") && !inner.includes("«")) break;
    t = inner.trim();
  }
  return t;
}

/** يطهر أعلى وأسفل وداخل رد NotebookLM من عناوين المراحل وإحصاءات البدائل وعبارات الانتقال الحوارية. */
export function stripNotebookLMStageEnvelope(raw: string): string {
  if (!raw) return "";
  let text = raw
    .replace(/\r\n?/g, "\n")
    .replace(SECTION_HEADING_LINE_RE, "")
    .replace(BARE_LESSON_HEADER_LINE_RE, "")
    .replace(ORPHAN_HASH_LINE_RE, "")
    .trim();
  text = stripOuterEnvelopeQuotes(text);

  // إزالة ترويسة المرحلة والبيانات الوصفية وعبارات الانتقال والجداول المرجعية التمهيدية من بداية الرد
  const lines = text.split("\n");
  let startIdx = 0;
  let sawEnvelopeHeader = false;
  let inLeadingRefTableSection = false;
  while (startIdx < lines.length) {
    const trimmed = lines[startIdx].trim();
    if (!trimmed) {
      startIdx++;
      continue;
    }
    if (/^\s*#{1,6}\s*(?:جدول|ملخص|قوانين|تذكير)\s+/i.test(trimmed)) {
      sawEnvelopeHeader = true;
      inLeadingRefTableSection = true;
      startIdx++;
      continue;
    }
    if (inLeadingRefTableSection && /^\|.*\|$/.test(trimmed)) {
      startIdx++;
      continue;
    }
    if (inLeadingRefTableSection && HORIZONTAL_RULE_LINE_RE.test(trimmed)) {
      inLeadingRefTableSection = false;
      startIdx++;
      continue;
    }
    inLeadingRefTableSection = false;
    if (
      HEADER_TITLE_LINE_RE.test(trimmed) ||
      METADATA_LINE_RE.test(trimmed) ||
      TRANSITION_CHATTER_LINE_RE.test(trimmed) ||
      isBareLessonHeaderLine(trimmed)
    ) {
      sawEnvelopeHeader = true;
      startIdx++;
      continue;
    }
    if (HORIZONTAL_RULE_LINE_RE.test(trimmed) && (sawEnvelopeHeader || startIdx <= 8)) {
      startIdx++;
      continue;
    }
    break;
  }

  // حذف أي سطر انتقال حواري منفرد قد يتسرب بين الأسئلة أو عند لصق مرحلتين معاً
  const filteredLines = lines.slice(startIdx).filter((ln) => {
    const t = ln.trim();
    if (!t) return true;
    if (TRANSITION_CHATTER_LINE_RE.test(t)) return false;
    if (isBareLessonHeaderLine(t)) return false;
    if (/^\s*#{2,6}\s*$/.test(t)) return false;
    if (/^\s*#{1,6}\s+(?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً|سادساً|سابعاً|ثامناً|تاسعاً|عاشراً|الدرس|الوحدة|القسم|الجزء)(?=\s|:|$)/i.test(t)) return false;
    if (/^["“”«»]+$/.test(t)) return false;
    return true;
  });

  text = filteredLines.join("\n").trim();

  // إزالة إحصاء توزيع البدائل وخاتمة التوجيه الحوارية من نهاية الرد
  for (const pat of TRAILING_STATS_AND_CHAT_PATTERNS) {
    text = text.replace(pat, "").trim();
  }
  text = text.replace(/(?:\n\s*[-*_]{3,}\s*)+$/g, "").trim();
  text = stripOuterEnvelopeQuotes(text);
  return text;
}

/** يتحقق من أن الكتلة مجرد بيانات وصفية أو عبارة انتقال حوارية وليس سؤالاً حقيقياً. */
export function isNonQuestionMetaBlock(block: string): boolean {
  const trimmed = (block || "").trim();
  if (!trimmed || trimmed.length < 4) return true;
  const normalizedStart = stripLeadingNoiseForMetaCheck(trimmed);
  if (!normalizedStart || normalizedStart.length < 4) return true;
  if (NON_QUESTION_BLOCK_START_RE.test(trimmed) || NON_QUESTION_BLOCK_START_RE.test(normalizedStart)) {
    return true;
  }
  if (
    /(?:جاهزون|مستعدون)\s+للانتقال\s+إلى\s+المرحلة/i.test(normalizedStart) ||
    /(?:حينما\s+تطلب\s+ذلك|متى\s+شئت)\s*[!！.]*$/i.test(normalizedStart)
  ) {
    return true;
  }
  const nonEmptyLines = trimmed
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (nonEmptyLines.length === 0) return true;
  return nonEmptyLines.every((l) => isEnvelopeHeaderOrMetaLine(l));
}
