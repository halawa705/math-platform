/**
 * @file student-smart-greeting-helper.ts
 * @description مساعد الترحيب الذكي للطالب حسب توقيت اليوم مع نصائح تحفيزية رياضية متغيرة يومياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 60 سطراً).
 */

export const MODULE_ID_STUDENT_SMART_GREETING_HELPER =
  "student_smart_greeting_helper" as const;

const MATH_STUDY_TIPS_AR: readonly string[] = [
  "تأكد دائماً من وحدة القياس (سم، سم²، درجة) قبل اختيار الإجابة النهائية.",
  "في مسائل الهندسة: ارسم المعطيات بقلمك وحدد المطلوب قبل كتابة أول سطر برهان.",
  "اقرأ شروط الفترة المفتوحة والمغلقة بدقة؛ قوس واحد يغيّر الحل بالكامل.",
  "راجع إشارة السالب عند ضرب أو قسمة المتباينات — إنها أشهر فخ في الامتحانات.",
  "حلّ مسألتين يومياً بتركيز أفضل من تأجيل المذاكرة لليلة الامتحان.",
  "بعد كل اختبار، افتح «كراسة أخطائي» وراجع سبب الخطأ لتضمن عدم تكراره.",
  "تحقق من معقولية الناتج بتعويضه سريعاً في المعادلة الأصلية.",
];

export function resolveSmartStudentGreetingAr(
  studentName: string,
  hour: number = new Date().getHours()
): string {
  const cleanName = studentName.trim();
  const suffix = cleanName ? ` يا ${cleanName}` : "";
  if (hour >= 5 && hour < 12) return `صباح النشاط${suffix}`;
  if (hour >= 12 && hour < 17) return `نهارك سعيد${suffix}`;
  return `مساء التفوق${suffix}`;
}

export function resolveDailyMathMotivationTipAr(
  date: Date = new Date()
): string {
  const daySeed = Math.floor(date.getTime() / 86_400_000);
  return MATH_STUDY_TIPS_AR[Math.abs(daySeed) % MATH_STUDY_TIPS_AR.length];
}
