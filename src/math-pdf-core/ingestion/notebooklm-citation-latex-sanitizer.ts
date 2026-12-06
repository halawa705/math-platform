/**
 * @file notebooklm-citation-latex-sanitizer.ts
 * @description مطهر ردود NotebookLM من أرقام الهوامش والاقتباس مثل `【1:2†source】` أو `[1]`،
 * وعبارات المحادثة الذكية الختامية (`💡 خطوة تالية اقتراحية...`) وفواصل `---`،
 * وفك هروب `\$` وتطبيع الرياضيات المصرية عبر `normalizeToEgyptianSchoolMath` وضبط الوحدات العربية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 180 سطراً).
 */

import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import {
  findStructuredFigureTagSpan,
  stripStructuredFigureTagsFromText,
} from "../structured-figures/structured-figure-json-extractor";
import {
  stripNotebookLMStageEnvelope,
  stripNotebookLMSelfTalkMonologue,
} from "./notebooklm-stage-envelope-cleaner";

export const MODULE_ID_NOTEBOOKLM_CITATION_LATEX_SANITIZER =
  "notebooklm_citation_latex_sanitizer" as const;

export interface SanitizedNotebookLMResponseResult {
  readonly cleanedText: string;
  readonly removedCitationsCount: number;
  readonly normalizedLatexDelimitersCount: number;
}

/**
 * يطهر النص الخام القادم من NotebookLM مع حماية أوسمة الهيكلة القياسية والفترات الرياضية `[أ، ب]`.
 */
export function sanitizeNotebookLMCitationsAndLatex(
  rawResponse: string
): SanitizedNotebookLMResponseResult {
  if (!rawResponse) {
    return {
      cleanedText: "",
      removedCitationsCount: 0,
      normalizedLatexDelimitersCount: 0,
    };
  }

  let removedCitationsCount = 0;
  let normalizedLatexDelimitersCount = 0;

  // 1. فك هروب علامات الدولار \$ الناتجة عن نسخ ردود NotebookLM وإزالة أسوار Markdown وعلامات الاقتباس
  let text = rawResponse
    .replace(/\\+\$/g, () => {
      normalizedLatexDelimitersCount += 1;
      return "$";
    })
    .replace(/^```(?:markdown|latex|text|plain)?\s*$/gim, "")
    .replace(/【[^】]*】/g, () => {
      removedCitationsCount += 1;
      return "";
    })
    .replace(/\[\s*\d+\s*:\s*\d+[^\]]*\]/g, () => {
      removedCitationsCount += 1;
      return "";
    })
    .replace(/\[(?:source|citation|مرجع|المصدر)\s*\d*\]/gi, () => {
      removedCitationsCount += 1;
      return "";
    });

  // 2. إزالة أرقام الهوامش المفردة [1] في نهاية الجمل دون المساس بأرقام الأسئلة في أول السطر أو الفترات [2, 5]
  text = text.replace(
    /(?<![=∈\n\r$])(?<!الفترة\s)(?<!فترة\s)\s*\[(\d{1,2})\](?=\s*(?:[.,،؛؟!\n\r]|$))/g,
    () => {
      removedCitationsCount += 1;
      return "";
    }
  );

  // 3. إزالة فواصل --- خارج الجداول فقط وعبارات المحادثة الاقتراحية في نهاية رد NotebookLM
  text = text
    .replace(/(?:^|\n)\s*💡\s*هل\s+(?:ترغب|تود)[^\n]*/gi, "")
    .replace(/(?:^|\n|\s+)(?:💡\s*)?(?:خطوة\s+تالية\s+اقتراحية|اقتراح\s+الخطوة\s+التالية|خطوة\s+اقتراحية|يمكننا\s+الآن\s+(?:الانتقال|تجميع|تجهيز|البدء)|هل\s+تود\s+الانتقال|هل\s+ترغب\s+في\s+الانتقال|بانتظار\s+تعليماتك|إذا\s+كنت\s+مستعداً)[\s\S]*$/gi, "")
    .replace(/💡\s*[\u0600-\u06FF\s:]*$/gi, "")
    .split("\n")
    .map((ln) =>
      ln.includes("|")
        ? ln
        : ln.replace(/^\s*[-*_]{3,}\s*$/, "").replace(/\s+---+\s+/g, "\n\n")
    )
    .join("\n")
    .replace(/^\s*معرف_الفكرة\s*:\s*idea-\d+\s*$/gim, "")
    .replace(
      /(?:`[ \t]*)?\[\s*((?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]*)\](?:[ \t]*`)?/gi,
      (_m, inner: string) => `[${inner.trim()}]`
    )
    .replace(
      /(?:^|(?<![\[أ-ي]))((?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:\s*[^\]\n]+)\]/gi,
      "[$1]"
    );

  text = stripNotebookLMStageEnvelope(text);

  // 3.5 تطبيع أوسمة هيكلة الأسئلة الإنجليزية والمختلطة إلى الأوسمة العربية القياسية قبل معالجة الرياضيات
  text = text
    .replace(/(?:^|\n)\s*\[?\s*نموذج\s+الإجابة\s+الرسمي[\s\S]*$/i, "")
    .replace(
      /===\s*\[\s*(?:QUESTION|سؤال|Q)\s*:\s*(\d+)\s*\]([^\n=]*?)===/gi,
      (_m, qNum: string, tail: string) => {
        const kindMatch = tail.match(/النوع\s*:\s*\[?\s*([^\]|\n]+?)\s*\]?(?=\s*\||$)/i);
        const lessonMatch = tail.match(/الدرس\s*:\s*\[?\s*([^\]|\n]+?)\s*\]?(?=\s*\||$)/i);
        const marksMatch = tail.match(/الدرجة\s*:\s*\[?\s*(\d+(?:\.\d+)?)\s*\]?/i);
        const extraLines: string[] = [];
        if (kindMatch?.[1]) extraLines.push(`النوع: ${kindMatch[1].trim()}`);
        if (lessonMatch?.[1]) extraLines.push(`الدرس: ${lessonMatch[1].trim()}`);
        if (marksMatch?.[1]) extraLines.push(`الدرجة: ${marksMatch[1].trim()}`);
        return `=== [سؤال: ${qNum}] ===${extraLines.length ? `\n${extraLines.join("\n")}` : ""}`;
      }
    )
    .replace(/^\s*(?:#{1,4}\s*)?\[\s*(?:QUESTION|سؤال|Q)\s*:\s*(\d+)\s*\][^\n]*/gim, "=== [سؤال: $1] ===")
    .replace(/^\s*(?:\[\s*TYPE\s*\]|TYPE|النوع|النمط)\s*:\s*(?:multiple_choice|mcq|اختر[^\n]*)\s*$/gim, "النوع: اختر")
    .replace(/^\s*(?:\[\s*TYPE\s*\]|TYPE|النوع|النمط)\s*:\s*(?:short_answer|short|إجابة\s*قصيرة)\s*$/gim, "النوع: إجابة قصيرة")
    .replace(/^\s*(?:\[\s*TYPE\s*\]|TYPE|النوع|النمط)\s*:\s*(?:completion|complete|أكمل)\s*$/gim, "النوع: أكمل")
    .replace(/^\s*(?:\[\s*TYPE\s*\]|TYPE|النوع|النمط)\s*:\s*(?:proof|essay|مقالي|برهان)\s*$/gim, "النوع: مقالي")
    .replace(/^\s*\[\s*TYPE\s*\]\s*:\s*([^\n]+)$/gim, "النوع: $1")
    .replace(/^\s*\[\s*MARKS\s*\]\s*:\s*([^\n]+)$/gim, "الدرجة: $1")
    .replace(/^\s*\[\s*(?:TEXT|PROMPT)\s*\]\s*:\s*/gim, "النص: ")
    .replace(/^\s*\[\s*(?:OPTIONS|CHOICES)\s*\]\s*:\s*/gim, "البدائل: ")
    .replace(/^\s*\[\s*(?:ANSWER|CORRECT_ANSWER)\s*\]\s*:\s*/gim, "الإجابة_الصحيحة: ")
    .replace(/^\s*\[\s*ACCEPTED_ANSWERS\s*\]\s*:\s*/gim, "الإجابات_المقبولة: ")
    .replace(/^\s*\[\s*(?:SOLUTION|STEPS)\s*\]\s*:\s*/gim, "خطوات_الحل: ");

  // 4. تطبيع هلوسة تسميات الأشعة في الزوايا المتجمعة (4 أشعة مع تعامد وهمي بحرف E)
  text = healFourRaysHallucination(text);

  // 5. حماية بطاقات [شكل: {...}] من أي تعديل صيغي ثم توحيد النصوص الرياضية (رفع السقف إلى 500 لدعم المراجعات الكبرى)
  const preservedTags: string[] = [];
  let guard = 0;
  while (guard < 500) {
    const span = findStructuredFigureTagSpan(text);
    if (!span) break;
    const token = `__STRUCTURED_FIG_TAG_${preservedTags.length}__`;
    preservedTags.push(span.rawTag);
    text = `${text.slice(0, span.start)}${token}${text.slice(span.end)}`;
    guard += 1;
  }

  text = canonicalizeMathText(text);

  preservedTags.forEach((tag, idx) => {
    text = text.replace(`__STRUCTURED_FIG_TAG_${idx}__`, tag);
  });

  return {
    cleanedText: text.trim(),
    removedCitationsCount,
    normalizedLatexDelimitersCount,
  };
}

export function healFourRaysHallucination(text: string): string {
  if (!text) return "";
  // لا نستبدل ME بـ MD إلا إذا كانت المسألة تذكر الرأس C أو جـ كزاوية (مثل BMC أو المطلوب CMD)
  // لتفادي تعديل مسائل المنهج المشروعة التي تعتمد بالفعل على 4 أشعة A, E, B, D بلا وجود للنقطة C
  const hasRayC = /(?:CMD|BMC|C\s*M\s*D|B\s*M\s*C|جـ\s*م\s*د|ب\s*م\s*جـ)/i.test(text);
  if (!hasRayC) return text;

  return text
    .replace(
      /(?:\\+vec\{([A-Za-z])\s*E\}|([A-Za-z])\s*E)\s*(?:⊥|\\+perp|عمودي\s*على)\s*(?:\\+vec\{([A-Za-z])\s*A\}|([A-Za-z])\s*A)/gi,
      (m, r1a, r1b, r2a, r2b) => {
        const u = r1a || r1b;
        const w = r2a || r2b;
        const left = r1a ? `\\vec{${u}D}` : `${u}D`;
        const right = r2a ? `\\vec{${w}A}` : `${w}A`;
        return `${left} ⊥ ${right}`;
      }
    )
    .replace(
      /(?:\\+vec\{([A-Za-z])\s*A\}|([A-Za-z])\s*A)\s*(?:⊥|\\+perp|عمودي\s*على)\s*(?:\\+vec\{([A-Za-z])\s*E\}|([A-Za-z])\s*E)/gi,
      (m, r1a, r1b, r2a, r2b) => {
        const u = r1a || r1b;
        const w = r2a || r2b;
        const left = r1a ? `\\vec{${u}A}` : `${u}A`;
        const right = r2a ? `\\vec{${w}D}` : `${w}D`;
        return `${left} ⊥ ${right}`;
      }
    )
    .replace(
      /(?:الشعاع\s+)?([أ-ي]ـ?)\s*هـ\s*(?:⊥|متعامد\s+على|عمودي\s+على)\s*(?:الشعاع\s+)?([أ-ي]ـ?)\s*أ/gi,
      "الشعاع $1 د ⊥ الشعاع $2 أ"
    )
    .replace(
      /(?:الشعاع\s+)?([أ-ي]ـ?)\s*أ\s*(?:⊥|متعامد\s+على|عمودي\s+على)\s*(?:الشعاع\s+)?([أ-ي]ـ?)\s*هـ/gi,
      "الشعاع $1 أ ⊥ الشعاع $2 د"
    );
}

/**
 * تطهير نصوص المسائل والتدريبات والأمثلة والواجبات الموجهة للطالب في المطبوعات الرسمية:
 * يحذف وسوم الرسوم الهندسية [رسم هندسي: ...] والبيانية بجميع أنواعها حتى لو امتدت لعدة أسطر،
 * ويزيل وسوم التصنيف [أكمل]، [اختر]، ومعرفات الفكرة والمسألة، وعبارات الخطوات الاقتراحية.
 */
export function cleanStudentFacingMathPromptSSOT(rawText: string): string {
  if (!rawText) return "";
  const healed = stripStructuredFigureTagsFromText(healFourRaysHallucination(rawText));
  const rawWithoutDiagram = healed
    .replace(/`?\s*\[\s*(?:رسم\s*(?:هندسي|بياني|إحصائي|احصائي|توضيحي|تخطيطي)|نموذج\s*بصري)[\s\S]*?\]\.?\s*`?/gi, "")
    .replace(/(?:^|\n)\s*`+\s*$/gm, "")
    .replace(/(?:^|\n)\s*(?:الرسم|رسم|الشكل)(?:\s*(?:المقابل|الهندسي|البياني|الإحصائي|الاحصائي|التوضيحي|التخطيطي))?\s*:[^\n]*/gi, "")
    .replace(/(?:^|\n)\s*(?:الرسم|رسم|الشكل|الدرس|الفكرة)\s*:[^\n]*/gim, "")
    .replace(/(?:^|\n)\s*(?:الرسم|رسم|الشكل)\s*$/gim, "")
    .replace(/(?:^|\n)\s*(?:لا يوجد رسم|بدون رسم|لا رسم)[^\n]*/gi, "")
    .replace(/(?:^|\n)\s*(?:الإجابة_الصحيحة|الإجابة الصحيحة|إجابة_الصحيحة|إجابة الصحيحة|الإجابة|الحل|خطوات الحل|خطوات_الحل)\s*:[^\n]*/gi, "")
    .replace(/(?:💡\s*)?(?:خطوة\s+تالية\s+اقتراحية|اقتراح\s+الخطوة\s+التالية|خطوة\s+اقتراحية)[\s\S]*$/gi, "")
    .replace(/^\s*#{1,4}\s*\[\s*(?:QUESTION|سؤال|Q)\s*:\s*\d+\s*\]\s*$/gim, "")
    .replace(/^\s*\[\s*(?:TYPE|MARKS|OPTIONS|CHOICES)\s*\]\s*:\s*[^\n]*$/gim, "")
    .replace(/^\s*\[\s*(?:TEXT|PROMPT|ANSWER|SOLUTION)\s*\]\s*:\s*/gim, "")
    .replace(/\{\s*محافظة\s+[^}\n]+\s*\}/g, "")
    .replace(/\|\s*نوع\s*المسألة\s*:\s*\[?[^|\n\]]+\]?/gi, "")
    .replace(/\|\s*معرف\s*(?:السؤال|المثال|الفكرة)\s*:\s*[^\n|]+/gi, "")
    .replace(/^(?:معرف\s*(?:السؤال|المثال|الفكرة))\s*:\s*[^\n]+/gim, "")
    .replace(/\[\s*(?:أكمل|اختر|مقالي|مسألة|تطبيق|متقدم)\s*\]/gi, "")
    .replace(/\bidea[-_]\d+\b/i, "")
    .replace(/^[*\s\-•—]+/gm, "")
    .replace(/[*\s\-•—]+$/gm, "")
    .replace(/(?:اكتب|أعد\s*كتابة)\s+التوجيه\s+البرمجي\s+للرسم\s+الإحصائي(?:\s+المعتمد)?/gi, "ارسم المخطط الإحصائي")
    .replace(/بصيغة\s+الرسم\s+الإحصائي\s+المعتمدة/gi, "بصورة منظمة")
    .replace(/التوجيه\s+البرمجي\s+للرسم(?:\s+الإحصائي)?/gi, "الرسم الإحصائي");

  const withoutDiagram = stripNotebookLMSelfTalkMonologue(rawWithoutDiagram)
    .replace(/([\u0600-\u06FF]):([\u0600-\u06FF])/g, "$1: $2")
    .replace(/(?<=[^\n#])\s*(?=(?:أولاً|ثانياً|ثالثاً|رابعاً)\s*:(?!\s*الدرس))/g, "\n\n• ")
    .trim();

  const meaningfulChars = withoutDiagram.replace(/[-*#_\s:.\(\)\/\\|]+/g, "");

  // إذا كان نص المسألة كاملاً موضوعاً داخل وسم [رسم هندسي: ...] أو [نموذج بصري: ...] ولم يتبق نص خارجي
  if (!meaningfulChars || meaningfulChars.length < 4) {
    const geoMatch = healed.match(/\[\s*(?:رسم\s*(?:هندسي|بياني|إحصائي|احصائي|توضيحي|تخطيطي)|نموذج\s*بصري)\s*:\s*([^\]]+)\]/i);
    if (geoMatch?.[1]) {
      const isVisualModel = /نموذج\s*بصري|مستطيل\s*مساحة|نموذج\s*مساحة/i.test(geoMatch[0]);
      if (isVisualModel) {
        const asked = geoMatch[1].match(/(?:^|[.;؛،\s])المطلوب\s*[:=]?\s*([^\]]+)/i)?.[1]?.trim();
        if (asked) return `من النموذج المقابل، المطلوب: ${asked.replace(/\.+$/, "").trim()}`;
      }
      const desc = geoMatch[1]
        .replace(/;\s*/g, "، ")
        .replace(/\bالمطلوب\s*:\s*/i, "والمطلوب: ")
        .trim();
      return desc ? `${isVisualModel ? "من النموذج المقابل" : "في الشكل المقابل"}: ${desc}` : "";
    }
  }

  return withoutDiagram;
}
