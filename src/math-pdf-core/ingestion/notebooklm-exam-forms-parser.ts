/**
 * @file notebooklm-exam-forms-parser.ts
 * @description محلل ردود النماذج الامتحانية المتعددة من NotebookLM واستخراجها في كتل مستقلة لكل نموذج مع أسئلته
 * وتمرير سياق الصف والمرحلة ولغة الرموز ونظام الأرقام بدقة لمحرك الأشكال الهندسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 185 سطراً).
 */

import type { QuestionAssessmentIR } from "../ir/question-assessment-ir";
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";
import { parseNotebookLMExamQuestionsToIR } from "./notebooklm-exam-questions-parser";
import { getArabicFormLetter } from "../pdf-layout-engine/printable-exam-forms-model";

export const MODULE_ID_NOTEBOOKLM_EXAM_FORMS_PARSER =
  "notebooklm_exam_forms_parser" as const;

export interface ParsedExamFormBlock {
  readonly formId: string;
  readonly formIndex: number;
  readonly formLetterAr: string;
  readonly formTitleAr: string;
  readonly questions: readonly QuestionAssessmentIR[];
}

const FORM_SPLIT_REGEX =
  /(?:^|\n)\s*(?:#{1,4}\s*)?(?:\*{1,2})?(?:===\s*\[(?:FORM|نموذج|MODEL)\s*:\s*(?:\d+|[^\n\]]+)\][^\n]*===|(?:ال)?نموذج\s*(?:(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي\s*عشر|الثاني\s*عشر)|\([^)\n]{1,12}\)|\[\s*[^\]\n]{1,12}\s*\]|\d+|(?:[أابجدوهزحطيA-Z]|جـ|هـ))(?=[ \t]*(?:\*{1,2}[ \t]*)?(?:\r?\n|$|[:：.\-–—])))[^\n]*/gi;

const ARABIC_ORDINAL_TO_INDEX: Readonly<Record<string, number>> = {
  الأول: 0, الثاني: 1, الثالث: 2, الرابع: 3, الخامس: 4,
  السادس: 5, السابع: 6, الثامن: 7, التاسع: 8, العاشر: 9,
  "الحادي عشر": 10, "الثاني عشر": 11,
};

function extractFormLetterFromHeader(headerText: string, fallbackIndex: number): string {
  const mapFormToken = (rawInput: string): string => {
    const cleaned = rawInput.replace(/[\[\]()=*#|]+/g, "").replace(/\s+/g, " ").trim();
    if (!cleaned) return "";
    if (cleaned in ARABIC_ORDINAL_TO_INDEX) {
      return getArabicFormLetter(ARABIC_ORDINAL_TO_INDEX[cleaned]);
    }
    if (/^\d+$/.test(cleaned)) {
      const n = Number(cleaned);
      if (n >= 1) return getArabicFormLetter(n - 1);
    }
    if (/^[A-Za-z]$/.test(cleaned)) {
      return getArabicFormLetter(cleaned.toUpperCase().charCodeAt(0) - 65);
    }
    if (cleaned === "ا" || cleaned === "أ") return "أ";
    if (cleaned === "ج" || cleaned === "جـ") return "جـ";
    if (cleaned === "ه" || cleaned === "هـ") return "هـ";
    return cleaned;
  };

  // الأولوية القصوى لحقل «النموذج: أ» حتى لو سبقه «[FORM: 1] |»
  const arabicTagMatch = headerText.match(/النموذج\s*:\s*\[?\(?([^\]\)\n|=.-]+)\)?\]?/i);
  if (arabicTagMatch?.[1]) {
    const mapped = mapFormToken(arabicTagMatch[1]);
    if (mapped) return mapped;
  }

  const parenMatch = headerText.match(/\(([^)\n]+)\)/);
  if (parenMatch?.[1]) {
    const mapped = mapFormToken(parenMatch[1]);
    if (mapped) return mapped;
  }

  const match = headerText.match(/(?:ال?نموذج|MODEL|FORM)\s*[:\s]*([^\n:\].|=-]+)/i);
  if (match?.[1]) {
    const mapped = mapFormToken(match[1]);
    if (mapped) return mapped;
  }
  return getArabicFormLetter(fallbackIndex);
}

export function parseNotebookLMExamForms(params: {
  readonly rawText: string;
  readonly branchId: MathBranchId;
  readonly unitId: string;
  readonly lessonId: string;
  readonly lessonTitleArabic: string;
  readonly expectedFormsCount?: number;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
}): readonly ParsedExamFormBlock[] {
  const raw = params.rawText.trim();
  if (!raw) return [];

  const expectedCount = Math.max(1, params.expectedFormsCount ?? 3);

  // 1. محاولة تقسيم النص عبر علامات بداية النماذج الصريحة (يدعم نموذجاً واحداً أو أكثر)
  const matches = Array.from(raw.matchAll(FORM_SPLIT_REGEX));
  if (matches.length >= 1) {
    const forms: ParsedExamFormBlock[] = [];
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      const startIdx = match.index! + match[0].length;
      const endIdx = i + 1 < matches.length ? matches[i + 1].index! : raw.length;
      const blockText = raw.slice(startIdx, endIdx).trim();
      const formLetter = extractFormLetterFromHeader(match[0], i);
      const questions = parseNotebookLMExamQuestionsToIR({
        rawText: blockText,
        branchId: params.branchId,
        unitId: `${params.unitId}-form-${i + 1}`,
        lessonId: `${params.lessonId}-form-${i + 1}`,
        lessonTitleArabic: params.lessonTitleArabic,
        gradeId: params.gradeId,
        stage: params.stage,
        notationLanguage: params.notationLanguage,
        numeralMode: params.numeralMode,
      });

      forms.push({
        formId: `form-${i + 1}`,
        formIndex: i,
        formLetterAr: formLetter,
        formTitleAr: `النموذج (${formLetter})`,
        questions: questions.map((q, qIdx) => ({
          ...q,
          displayOrderNumber: qIdx + 1,
          questionId: `q-form-${i + 1}-${qIdx + 1}`,
        })),
      });
    }

    const nonEmptyForms = forms.filter((f) => f.questions.length > 0);
    if (nonEmptyForms.length > 0) {
      return nonEmptyForms.map((f, idx) => ({
        ...f,
        formId: `form-${idx + 1}`,
        formIndex: idx,
        questions: f.questions.map((q, qIdx) => ({
          ...q,
          displayOrderNumber: qIdx + 1,
          questionId: `q-form-${idx + 1}-${qIdx + 1}`,
        })),
      }));
    }
  }

  // 2. محاولة استخراج كافة الأسئلة والتحقق من وجود وسم النموذج داخل كل سؤال
  const allQuestions = parseNotebookLMExamQuestionsToIR({
    rawText: raw,
    branchId: params.branchId,
    unitId: params.unitId,
    lessonId: params.lessonId,
    lessonTitleArabic: params.lessonTitleArabic,
    gradeId: params.gradeId,
    stage: params.stage,
    notationLanguage: params.notationLanguage,
    numeralMode: params.numeralMode,
  });

  if (allQuestions.length === 0) return [];

  const taggedFormsMap = new Map<string, QuestionAssessmentIR[]>();
  const formQuestionRegex = /النموذج\s*:\s*\[?([^\n|\]]+)\]?/i;

  const rawBlocks = raw.split(/===\s*\[(?:QUESTION|سؤال|Q)\s*:\s*\d+\]/i);
  if (rawBlocks.length > 1 && rawBlocks.length - 1 === allQuestions.length) {
    allQuestions.forEach((q, idx) => {
      const block = rawBlocks[idx + 1] || "";
      const match = block.match(formQuestionRegex);
      const letter = match ? extractFormLetterFromHeader(match[0], 0) : "";
      if (letter) {
        if (!taggedFormsMap.has(letter)) taggedFormsMap.set(letter, []);
        taggedFormsMap.get(letter)!.push(q);
      }
    });
  }

  if (taggedFormsMap.size >= 2) {
    const sortedKeys = Array.from(taggedFormsMap.keys());
    return sortedKeys.map((letter, idx) => ({
      formId: `form-${idx + 1}`,
      formIndex: idx,
      formLetterAr: letter,
      formTitleAr: `النموذج (${letter})`,
      questions: taggedFormsMap.get(letter)!.map((q, qIdx) => ({
        ...q,
        displayOrderNumber: qIdx + 1,
        questionId: `q-form-${idx + 1}-${qIdx + 1}`,
      })),
    }));
  }

  // 3. التوزيع التناسبي التلقائي للأسئلة على عدد النماذج المتوقع في حال وردت الأسئلة مجمعة
  const questionsPerForm = Math.max(1, Math.floor(allQuestions.length / expectedCount));
  const fallbackForms: ParsedExamFormBlock[] = [];

  for (let i = 0; i < expectedCount; i++) {
    const start = i * questionsPerForm;
    const end = i === expectedCount - 1 ? allQuestions.length : (i + 1) * questionsPerForm;
    const slice = allQuestions.slice(start, end);
    const formLetter = getArabicFormLetter(i);
    fallbackForms.push({
      formId: `form-${i + 1}`,
      formIndex: i,
      formLetterAr: formLetter,
      formTitleAr: `النموذج (${formLetter})`,
      questions: slice.map((q, qIdx) => ({
        ...q,
        displayOrderNumber: qIdx + 1,
        questionId: `q-form-${i + 1}-${qIdx + 1}`,
      })),
    });
  }

  return fallbackForms;
}
