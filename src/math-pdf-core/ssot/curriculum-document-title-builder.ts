/**
 * @file curriculum-document-title-builder.ts
 * @description مشتق الاسم القياسي الرسمي للمذكرات والاختبارات والمراجعات من بيانات الصف والوحدة والدرس.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 150 سطراً).
 */

import { loadActiveCurriculumUnitsSSOT } from "./curriculum-hierarchy-ssot";

export const MODULE_ID_CURRICULUM_DOCUMENT_TITLE_BUILDER =
  "curriculum_document_title_builder" as const;

const GRADE_SHORT_CODES_MAP: Readonly<Record<string, string>> = {
  "prim-3": "3ب",
  "prim-4": "4ب",
  "prim-5": "5ب",
  "prim-6": "6ب",
  "prep-1": "1ع",
  "prep-2": "2ع",
  "prep-3": "3ع",
  "sec-1": "1ث",
  "sec-2": "2ث",
  "sec-3": "3ث",
};

function resolveGradeShortCode(gradeIdOrName: string): string {
  if (GRADE_SHORT_CODES_MAP[gradeIdOrName]) return GRADE_SHORT_CODES_MAP[gradeIdOrName];
  if (/أول.*ثانوي|1ث|sec-1/i.test(gradeIdOrName)) return "1ث";
  if (/ثان.*ثانوي|2ث|sec-2/i.test(gradeIdOrName)) return "2ث";
  if (/ثالث.*ثانوي|3ث|sec-3/i.test(gradeIdOrName)) return "3ث";
  if (/أول.*إعدادي|1ع|prep-1/i.test(gradeIdOrName)) return "1ع";
  if (/ثان.*إعدادي|2ع|prep-2/i.test(gradeIdOrName)) return "2ع";
  if (/ثالث.*إعدادي|3ع|prep-3/i.test(gradeIdOrName)) return "3ع";
  if (/سادس.*ابتدائي|6ب|prim-6/i.test(gradeIdOrName)) return "6ب";
  if (/خامس.*ابتدائي|5ب|prim-5/i.test(gradeIdOrName)) return "5ب";
  if (/رابع.*ابتدائي|4ب|prim-4/i.test(gradeIdOrName)) return "4ب";
  if (/ثالث.*ابتدائي|3ب|prim-3/i.test(gradeIdOrName)) return "3ب";
  return "3ع";
}

/**
 * يشتق الاسم القياسي الرسمي لأي ملف أو مستند يُنتج في المنصة بالصيغة:
 * "(رقم الدرس في الوحدة) - رمز الصف - اسم الوحدة - اسم الدرس"
 */
export function buildStandardDocumentTitleSSOT(params: {
  readonly gradeId: string;
  readonly unitTitleInput?: string;
  readonly lessonTitleInput?: string;
  readonly lessonOrderIndex?: number;
  readonly promptText?: string;
  readonly rawReplyText?: string;
  readonly totalIdeasCount?: number;
  readonly omitLessonOrder?: boolean;
}): string {
  const gradeCode = resolveGradeShortCode(params.gradeId);
  const units = loadActiveCurriculumUnitsSSOT(params.gradeId);

  let resolvedLessonOrder =
    params.lessonOrderIndex && params.lessonOrderIndex > 0 ? params.lessonOrderIndex : 1;
  let resolvedUnitTitle = (params.unitTitleInput || "").trim();
  let resolvedLessonTitle = (params.lessonTitleInput || "").trim();

  const replyRaw = params.rawReplyText || "";
  const replyTitleLine = replyRaw.match(/اسم_الدرس\s*:\s*([^\n]+)/i)?.[1]?.trim() || "";
  const scopeSource = resolvedLessonTitle.includes("[دروس:")
    ? resolvedLessonTitle
    : replyTitleLine.includes("[دروس:")
      ? replyTitleLine
      : "";
  const scopeLessonMatch = scopeSource.match(/^(.*?)\[دروس:\s*([^\]]+)\]/);
  if (scopeLessonMatch) {
    const unitCandidate = scopeLessonMatch[1].trim();
    const parenUnit = unitCandidate.match(/\(([^()]*الوحدة[^()]*)\)/)?.[1]?.trim();
    if (!resolvedUnitTitle && (parenUnit || unitCandidate)) {
      resolvedUnitTitle = parenUnit || unitCandidate;
    }
    resolvedLessonTitle = scopeLessonMatch[2].trim();
  }

  const numInTitle = resolvedLessonTitle.match(/(?:الدرس\s+|درس\s+|^)(\d{1,2})\b/);
  if (numInTitle?.[1]) {
    resolvedLessonOrder = parseInt(numInTitle[1], 10);
  }

  const isMultiUnitScope =
    /الوحدات|شاملة/.test(resolvedLessonTitle) ||
    Array.from(resolvedLessonTitle.matchAll(/الوحدة\s+/g)).length >= 2;

  const explicitUnitMatch = resolvedLessonTitle.match(
    /الوحدة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|[0-9٠-٩]+)(?:\s*\([^()]+\))?/i
  )?.[0]?.trim();
  const isSelfContainedUnitScope = Boolean(
    explicitUnitMatch || /مراجعة|كاملة|شاملة/.test(resolvedLessonTitle)
  );

  if (units.length > 0 && !isMultiUnitScope && !isSelfContainedUnitScope) {
    const matchedUnit =
      units.find((u) => u.titleArabic === resolvedUnitTitle) ||
      units.find((u) => resolvedUnitTitle && (u.titleArabic.includes(resolvedUnitTitle) || resolvedUnitTitle.includes(u.titleArabic))) ||
      units.find((u) => u.lessons.some((l) => l.titleArabic === resolvedLessonTitle)) ||
      (resolvedUnitTitle ? undefined : units[0]);

    if (matchedUnit) {
      if (!resolvedUnitTitle || resolvedUnitTitle === "الوحدة" || resolvedUnitTitle === "الوحدة الأولى") {
        resolvedUnitTitle = matchedUnit.titleArabic;
      }
      const matchedLesson = matchedUnit.lessons.find(
        (l) =>
          l.titleArabic === resolvedLessonTitle ||
          resolvedLessonTitle.includes(l.titleArabic) ||
          l.titleArabic.includes(resolvedLessonTitle)
      );
      if (matchedLesson) {
        resolvedLessonOrder = matchedLesson.orderIndex;
        resolvedLessonTitle = matchedLesson.titleArabic;
      }
    }
  } else if (!isMultiUnitScope && isSelfContainedUnitScope && !resolvedUnitTitle && explicitUnitMatch) {
    resolvedUnitTitle = explicitUnitMatch;
  }

  const unitFromReply = replyRaw.match(
    /(?:الوحدة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|[0-9٠-٩]+))/i
  )?.[0];
  if (
    !isMultiUnitScope &&
    unitFromReply &&
    (!resolvedUnitTitle || resolvedUnitTitle === "الوحدة" || resolvedUnitTitle === "الوحدة الأولى")
  ) {
    resolvedUnitTitle = unitFromReply.trim();
  }

  // تنظيف الأقواس الخاصة بالاستثناءات مثل [باستثناء: ...]
  resolvedLessonTitle = resolvedLessonTitle.replace(/\[باستثناء:[^\]]*\]/g, "").trim();

  const isJunkOrGeneric =
    !resolvedLessonTitle ||
    /^الدرس\s+(?:الأول|الاول|\d+)$/i.test(resolvedLessonTitle) ||
    /^(?:idea[-_\d]*|معرف|نوع|أكمل|اختر)$/i.test(resolvedLessonTitle);

  if (isJunkOrGeneric) {
    if (/ضرب.*قسمة|قسمة.*ضرب/i.test(replyRaw)) {
      resolvedLessonTitle = "ضرب وقسمة الأعداد والكسور العشرية";
    } else if (/ضرب\s+الأعداد/i.test(replyRaw)) {
      resolvedLessonTitle = "ضرب الأعداد الصحيحة";
    } else if (/القسمة\s+على/i.test(replyRaw)) {
      resolvedLessonTitle = "القسمة على أعداد صحيحة";
    } else if (/تشابه\s+(?:مضلعين|المضلعات)/i.test(replyRaw)) {
      resolvedLessonTitle = "تشابه المضلعات";
    } else if (/تشابه\s+المثلثات/i.test(replyRaw)) {
      resolvedLessonTitle = "تشابه المثلثات";
    } else if (/نظرية\s+إقليدس/i.test(replyRaw)) {
      resolvedLessonTitle = "نظرية إقليدس";
    } else if (/نظرية\s+فيثاغورس/i.test(replyRaw)) {
      resolvedLessonTitle = "نظرية فيثاغورس";
    } else if (/النسب\s+المثلثية/i.test(replyRaw)) {
      resolvedLessonTitle = "النسب المثلثية الأساسية";
    } else if (units.length > 0 && units[0].lessons[0]) {
      resolvedLessonTitle = units[0].lessons[0].titleArabic;
    } else {
      resolvedLessonTitle = "تطبيقات وتمارين شاملة";
    }
  }

  // إذا كان العنوان طويلاً جداً نتيجة تحديد عدة وحدات بالشيك بوكس
  if (resolvedLessonTitle.length > 35 && resolvedLessonTitle.includes("الوحدة")) {
    if (/ضرب.*قسمة|قسمة.*ضرب/i.test(resolvedLessonTitle) || /ضرب.*قسمة|قسمة.*ضرب/i.test(replyRaw)) {
      resolvedLessonTitle = "ضرب وقسمة الأعداد والكسور العشرية";
    } else {
      const unitsMatches = Array.from(resolvedLessonTitle.matchAll(/الوحدة\s+([0-9٠-٩]+)/g)).map((m) => m[1]);
      if (unitsMatches.length > 1) {
        resolvedLessonTitle = `تطبيقات الوحدات (${unitsMatches.join("، ")})`;
      }
    }
  }

  let cleanLesson = resolvedLessonTitle
    .replace(/^(?:الدرس\s+\d+\s*[:\-–—]?|الدرس\s+\S+\s*[:\-–—]?|\d+\s*[.\-–]\s*)/i, "")
    .replace(/^(?:درس|الدرس)\s+/i, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/idea[-_\d]*/gi, "")
    .replace(/[-–—:]+/g, " ")
    .trim();

  if (cleanLesson.length > 52 && cleanLesson.includes("،")) {
    const lessonParts = cleanLesson.split("،").map((s) => s.trim()).filter(Boolean);
    if (lessonParts.length > 2) {
      cleanLesson = `${lessonParts.slice(0, 2).join("، ")}...`;
    }
  }

  if (!cleanLesson || cleanLesson === "الأول" || cleanLesson.length < 2) {
    cleanLesson =
      resolvedUnitTitle
        ? resolvedUnitTitle
        : units.length > 0 && units[0].lessons[0]
          ? units[0].lessons[0].titleArabic
          : "تطبيقات وتمارين شاملة";
  }

  const finalUnit = resolvedUnitTitle
    ? resolvedUnitTitle
    : isMultiUnitScope || isSelfContainedUnitScope
      ? ""
      : units.length > 0
        ? units[0].titleArabic
        : "الوحدة";

  const normTitleCmp = (s: string) => s.replace(/[:：\-–—]+/g, " ").replace(/\s+/g, " ").trim();
  const effectiveUnit = finalUnit && normTitleCmp(cleanLesson).includes(normTitleCmp(finalUnit)) ? "" : finalUnit;
  const parts = [
    params.omitLessonOrder ? "" : String(resolvedLessonOrder),
    gradeCode,
    effectiveUnit,
    cleanLesson,
  ].filter(Boolean);
  return parts.join(" - ");
}
