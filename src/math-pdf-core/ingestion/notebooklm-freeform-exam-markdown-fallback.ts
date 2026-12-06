/**
 * @file notebooklm-freeform-exam-markdown-fallback.ts
 * @description محلل احتياطي للـ Markdown الحر للامتحانات والمذكرات عند غياب علامات القالب القياسي:
 * يستخرج أسئلة الاختيار من متعدد (`- (أ)...(د)`), الجداول المضمنة `|...|` ومفتاح الإجابات السريع
 * ويحولها إلى `QuestionAssessmentIR[]`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 145 سطراً).
 */

import type { QuestionAssessmentIR } from "../ir/question-assessment-ir";
import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";
import { cleanExamStudentPromptArabic, extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import { classifyMathQuestionDifficulty } from "./math-question-difficulty-classifier";
import { normalizeWorksheetTableCellText } from "./notebooklm-worksheet-laws-table-parser";
import { isNonQuestionMetaBlock } from "./notebooklm-stage-envelope-cleaner";

export const MODULE_ID_NOTEBOOKLM_FREEFORM_EXAM_MARKDOWN_FALLBACK =
  "notebooklm_freeform_exam_markdown_fallback" as const;

const CHOICE_LINE_RE = /^[-•*]?\s*\((أ|ا|ب|جـ|ج|د)\)\s*(.+)$/;
const ANSWER_LETTER_RE = /\((أ|ا|ب|جـ|ج|د)\)/g;

function letterToIdx(letter: string): 0 | 1 | 2 | 3 {
  if (letter === "أ" || letter === "ا") return 0;
  if (letter === "ب") return 1;
  if (letter === "جـ" || letter === "ج") return 2;
  return 3;
}

export function parseFreeformExamMarkdownToIR(params: {
  readonly rawText: string;
  readonly branchId: MathBranchId;
  readonly unitId: string;
  readonly lessonId: string;
  readonly lessonTitleArabic: string;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
}): readonly QuestionAssessmentIR[] {
  const lines = (params.rawText ?? "").split(/\r?\n/);
  let inAnswerKey = false;
  let pendingTable: string[] = [];
  const extracted: Array<{ prompt: string; choices: readonly [string, string, string, string] }> = [];
  const answerIndices: Array<0 | 1 | 2 | 3> = [];

  let i = 0;
  while (i < lines.length) {
    const t = lines[i].trim();
    const heading = t.match(/^#{2,4}\s+(.+)$/)?.[1];
    if (heading) {
      inAnswerKey = /مفتاح\s*الإجاب|نموذج\s*الإجاب|الإجابات\s*السريع/i.test(heading);
      if (inAnswerKey) pendingTable = [];
      i++;
      continue;
    }
    if (inAnswerKey) {
      for (const m of t.matchAll(ANSWER_LETTER_RE)) answerIndices.push(letterToIdx(m[1]));
      i++;
      continue;
    }
    if (t.startsWith("|") && (t.match(/\|/g)?.length ?? 0) >= 2) {
      pendingTable.push(t);
      i++;
      continue;
    }
    if (!t || /^-{3,}$/.test(t) || t.startsWith(">") || t.startsWith("#") || t.startsWith("📄") || t.includes("إذا أردت") || isNonQuestionMetaBlock(t)) {
      i++;
      continue;
    }

    const choicesFound: Array<{ idx: 0 | 1 | 2 | 3; text: string }> = [];
    let look = i + 1;
    while (look < lines.length && choicesFound.length < 4) {
      const ct = lines[look].trim();
      if (!ct) {
        look++;
        continue;
      }
      const cm = ct.match(CHOICE_LINE_RE);
      if (!cm) break;
      choicesFound.push({ idx: letterToIdx(cm[1]), text: normalizeWorksheetTableCellText(cm[2]) });
      look++;
    }

    if (choicesFound.length === 4 && new Set(choicesFound.map((c) => c.idx)).size === 4) {
      const tuple = ["", "", "", ""];
      choicesFound.forEach((c) => {
        tuple[c.idx] = c.text;
      });
      const promptBody = normalizeWorksheetTableCellText(t.replace(/^(?:\d+|[٠-٩]+)\s*[.\-)\]]\s*/, ""));
      const fullPrompt = pendingTable.length > 0 ? `${promptBody}\n\n${pendingTable.join("\n")}` : promptBody;
      pendingTable = [];
      extracted.push({ prompt: fullPrompt, choices: [tuple[0], tuple[1], tuple[2], tuple[3]] });
      i = look;
      continue;
    }
    i++;
  }

  if (extracted.length === 0) return [];

  return extracted.map((item, idx): QuestionAssessmentIR => {
    const orderNumber = idx + 1;
    const correctIdx = idx < answerIndices.length ? answerIndices[idx] : undefined;
    const diag = extractExamQuestionDiagrams({
      block: item.prompt,
      basePrompt: item.prompt,
      rawDrawing: "",
      branchId: params.branchId,
      lessonId: params.lessonId,
      lessonTitleArabic: params.lessonTitleArabic,
      orderNumber,
      gradeId: params.gradeId,
      stage: params.stage,
      notationLanguage: params.notationLanguage,
      numeralMode: params.numeralMode,
    });
    const hasSvg = Boolean(diag.attachedGeometryFigure || diag.graphSpec || diag.rawSvgMarkup);
    const cleanPrompt = cleanExamStudentPromptArabic(item.prompt, hasSvg);
    const ansText = correctIdx !== undefined ? item.choices[correctIdx] : "";
    return {
      questionId: `q_${params.lessonId}_free_${orderNumber}`,
      displayOrderNumber: orderNumber,
      branchId: params.branchId,
      unitId: params.unitId,
      lessonId: params.lessonId,
      lessonTitleArabic: params.lessonTitleArabic,
      rawDrawingTagArabic: diag.rawDrawingTagArabic,
      patternKind: "mcq",
      cognitiveDepth: classifyMathQuestionDifficulty({ rawBlock: item.prompt, promptArabic: cleanPrompt, patternKind: "mcq" }),
      allocatedMarks: 1,
      estimatedSolveMinutes: 2,
      promptArabic: cleanPrompt,
      mcqChoicesArabic: item.choices,
      correctMcqChoiceIndex: correctIdx,
      modelSolutionStepsArabic: ansText ? [ansText] : [],
      finalCanonicalAnswerArabic: ansText,
      figureDiagnosticsAr: diag.figureDiagnosticsAr,
      attachedGeometryFigure: diag.attachedGeometryFigure,
      graphSpec: diag.graphSpec,
      rawSvgMarkup: diag.rawSvgMarkup,
      notationLanguage: params.notationLanguage,
      numeralMode: params.numeralMode,
      answerLinesCount: 0,
      hasDottedDivider: true,
    };
  });
}
