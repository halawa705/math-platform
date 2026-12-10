/**
 * @file printable-sheet-topic-coverage-analyzer.ts
 * @description محلل توزيع وتغطية الدروس قبل الطباعة: يصنف أسئلة الورقة أو المراجعة حسب موضوعات المنهج
 * ويحسب عدد الأسئلة وعدد الأشكال المرفقة لكل درس للتأكد من عدم تجاهل أي درس.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";

export const MODULE_ID_PRINTABLE_SHEET_TOPIC_COVERAGE_ANALYZER =
  "printable_sheet_topic_coverage_analyzer" as const;

export interface TopicCoverageBucket {
  readonly topicAr: string;
  readonly count: number;
  readonly withFigureCount: number;
}

const TOPIC_RULES: ReadonlyArray<{
  readonly topicAr: string;
  readonly pattern: RegExp;
}> = [
  {
    topicAr: "المستوى الإحداثي",
    pattern: /محور\s*(?:x|y|السينات|الصادات)|الربع\s*(?:الأول|الثاني|الثالث|الرابع)|نقطة\s*الأصل|إحداثي(?:ي|ا)?|منتصف\s*قطعة|قانون\s*البعد|ميل\s*المستقيم|انعكاس|انتقال|دوران/i,
  },
  {
    topicAr: "الدائرة",
    pattern: /الدائرة|دائرة|وتر|مماس|نصف\s*قطر|زاوية\s*(?:مركزية|محيطية)|رباعي\s*دائري/i,
  },
  {
    topicAr: "الأشكال الرباعية",
    pattern: /شكل\s*رباعي|متوازي\s*(?:ال)?أضلاع|مستطيل|مربع|معين|شبه\s*(?:ال)?منحرف|قطر(?:ا|اه|ي)/i,
  },
  {
    topicAr: "المضلعات",
    pattern: /مضلع|خماسي|سداسي|سباعي|ثماني|تساعي|عشاري|اثنا\s*عشري|مقعر|محدب|محاور\s*تماثل|تبليط/i,
  },
  {
    topicAr: "التوازي والقاطع",
    pattern: /توازي|متوازي(?:ان|ين|ة)|قاطع|تبادل|تناظر|داخلتان|∥|\\parallel|\/\//i,
  },
  {
    topicAr: "المثلث",
    pattern: /مثلث|Δ|△|خارجة\s*عن|متساوي\s*(?:الساقين|الأضلاع)|فيثاغورس|متوسط|إقليدس|طاليس|تطابق/i,
  },
  {
    topicAr: "الزوايا والعلاقات",
    pattern: /زاوية|زاويتان|زوايا|متتام|متكامل|متقابلت|متجاورت|منعكسة|مستقيمة|قائمة|حادة|منفرجة|متجمعة\s*حول\s*نقطة|منصف/i,
  },
  {
    topicAr: "المجسمات",
    pattern: /مكعب|متوازي\s*مستطيلات|أسطوانة|مخروط|هرم|كرة|منشور|حجم|مساحة\s*جانبية|كلية/i,
  },
  {
    topicAr: "الإحصاء والرسوم",
    pattern: /الوسط\s*الحسابي|الوسيط|المنوال|المدى|الربيع|الساق\s*والأوراق|مدرج\s*تكراري|أعمدة|قطاعات\s*دائرية|مخطط\s*(?:ال)?صندوق|مخطط\s*(?:ال)?نقاط|انحراف\s*معياري/i,
  },
  {
    topicAr: "الاحتمال",
    pattern: /احتمال|تجربة\s*عشوائية|فضاء\s*العينة|حدث\s*(?:مؤكد|مستحيل|متنافي)/i,
  },
  {
    topicAr: "الفترات والأعداد",
    pattern: /فترة|الفترات|الأعداد\s*(?:الحقيقية|النسبية|الصحيحة|الطبيعية)|مقارنة|ترتيب|جذر|قيمة\s*مطلقة|ع\.م\.أ|م\.م\.أ/i,
  },
  {
    topicAr: "المقادير والحدود",
    pattern: /حد(?:ود)?\s*جبري|مقدار\s*جبري|معامل|الدرجة|تحليل|الفرق\s*بين\s*مربعين|مقدار\s*ثلاثي/i,
  },
  {
    topicAr: "المعادلات والمتباينات",
    pattern: /معادلة|متباينة|مجموعة\s*الحل|المتغير/i,
  },
  {
    topicAr: "الدوال والتمثيل",
    pattern: /دالة|منحنى|دالة\s*خطية|تربيعية|نسبة|تناسب|معدل\s*الوحدة|مقياس\s*الرسم/i,
  },
  {
    topicAr: "حساب المثلثات",
    pattern: /(?<![أ-ي])(?:جا|جتا|ظا)(?![أ-ي])|\\sin|\\cos|\\tan|زوايا\s*خاصة/i,
  },
];

function classifyQuestionTopic(q: PrintableMathQuestionItem): string {
  const fig = q.geometryFigure;
  if (fig?.coordinateGrid?.enabled) return "المستوى الإحداثي";
  if (fig?.familyId === "circle_family") return "الدائرة";
  if (fig?.familyId === "solid3d_mechanics_family") return "المجسمات";
  if (fig?.familyId === "statistics_family") return "الإحصاء والرسوم";

  const text = `${q.promptAr || ""} ${q.branchBadgeAr || ""}`;
  for (const rule of TOPIC_RULES) {
    if (rule.pattern.test(text)) return rule.topicAr;
  }
  return "مهارات عامة";
}

export function analyzePrintableSheetTopicCoverage(
  questions: readonly PrintableMathQuestionItem[]
): readonly TopicCoverageBucket[] {
  const counts = new Map<string, { count: number; withFigureCount: number }>();
  for (const q of questions) {
    const topicAr = classifyQuestionTopic(q);
    const cur = counts.get(topicAr) ?? { count: 0, withFigureCount: 0 };
    const hasFig = Boolean(q.geometryFigure || q.graphSpec || q.rawSvgMarkup);
    counts.set(topicAr, {
      count: cur.count + 1,
      withFigureCount: cur.withFigureCount + (hasFig ? 1 : 0),
    });
  }
  return Array.from(counts.entries())
    .map(([topicAr, stat]) => ({ topicAr, count: stat.count, withFigureCount: stat.withFigureCount }))
    .sort((a, b) => b.count - a.count);
}
