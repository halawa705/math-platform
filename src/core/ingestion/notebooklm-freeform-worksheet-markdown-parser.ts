/**
 * @file notebooklm-freeform-worksheet-markdown-parser.ts
 * @description محلل احتياطي ذكي لردود NotebookLM بصيغة Markdown الحر (عناوين ## وجداول |...| وأسئلة - (أ)...(د) ومفتاح إجابات)
 * عند غياب علامات `=== [...] ===` القياسية، لضمان عدم رفض الردود الغنية بالجداول والأسئلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 210 سطراً).
 */

import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import {
  normalizeWorksheetTableCellText,
  parseWorksheetLawsTableMarkdownBlock,
} from "./notebooklm-worksheet-laws-table-parser";
import { extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import {
  hasMeaningfulPromptText,
  healPrintableMathQuestionItem,
  recoverAskedPromptFromFigureTag,
} from "./printable-question-self-healer-ssot";
import type { ParseNotebookLMWorksheetParams } from "./notebooklm-worksheet-parser";

export const MODULE_ID_NOTEBOOKLM_FREEFORM_WORKSHEET_MARKDOWN_PARSER =
  "notebooklm_freeform_worksheet_markdown_parser" as const;

interface FreeformParsedQuestion {
  readonly questionNumber: number;
  readonly ideaNumber: number;
  readonly rawPromptText: string;
  readonly promptText: string;
  readonly choices: readonly [string, string, string, string];
  correctIndex?: 0 | 1 | 2 | 3;
}

const CHOICE_LINE_RE = /^[-•*]?\s*\((أ|ا|ب|جـ|ج|د)\)\s*(.+)$/;
const ANSWER_LETTER_RE = /\((أ|ا|ب|جـ|ج|د)\)/g;

function mapLetterToChoiceIndex(letter: string): 0 | 1 | 2 | 3 {
  if (letter === "أ" || letter === "ا") return 0;
  if (letter === "ب") return 1;
  if (letter === "جـ" || letter === "ج") return 2;
  return 3;
}

function cleanHeadingTitle(rawHeading: string): string {
  return normalizeWorksheetTableCellText(rawHeading)
    .replace(/^\[?\s*الصفحة\s+[^\]]+\]?\s*[:\-–]?\s*/i, "")
    .trim();
}

function isTableLine(line: string): boolean {
  const t = line.trim();
  return t.startsWith("|") && (t.match(/\|/g)?.length ?? 0) >= 2;
}

function isIgnoredLine(line: string): boolean {
  const t = line.trim();
  if (!t || /^-{3,}$/.test(t) || t.startsWith(">")) return true;
  if (t.startsWith("📄") || t.includes("إذا أردت")) return true;
  return false;
}

export function parseFreeformMarkdownWorksheet(
  params: ParseNotebookLMWorksheetParams
): readonly PrintableMathQuestionItem[] {
  const { rawText, branchId, branchNameAr, lessonTitleArabic } = params;
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.split(/\r?\n/);
  let derivedTitle = lessonTitleArabic;
  let ideaCounter = 0;
  let currentIdeaNumber = 1;
  let currentIdeaTitle = lessonTitleArabic;
  let inAnswerKeySection = false;
  const ideaTitles: Record<number, string> = {};
  const rawTables: Array<{ table: WorksheetLawsTableIR }> = [];
  const questions: FreeformParsedQuestion[] = [];
  const answerIndices: Array<0 | 1 | 2 | 3> = [];

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (trimmed.startsWith("# ") && !trimmed.startsWith("##")) {
      const h1 = cleanHeadingTitle(trimmed.slice(2)).replace(/^ورقة\s*عمل\s*(?:شاملة)?\s*[:\-–]?\s*/i, "");
      if (h1) derivedTitle = h1;
      i++;
      continue;
    }

    const subHeadingMatch = trimmed.match(/^#{2,4}\s+(.+)$/);
    if (subHeadingMatch) {
      const headingText = cleanHeadingTitle(subHeadingMatch[1]);
      if (/مفتاح\s*الإجاب|نموذج\s*الإجاب|الإجابات\s*السريع/i.test(headingText)) {
        inAnswerKeySection = true;
      } else if (/أسئلة|تمارين|تدريبات|اختيار\s*من\s*متعدد|MCQ/i.test(headingText)) {
        inAnswerKeySection = false;
        if (ideaCounter === 0) {
          ideaCounter = 1;
          currentIdeaNumber = 1;
          ideaTitles[1] = headingText;
        }
      } else if (headingText) {
        inAnswerKeySection = false;
        ideaCounter++;
        currentIdeaNumber = ideaCounter;
        currentIdeaTitle = headingText;
        ideaTitles[ideaCounter] = headingText;
      }
      i++;
      continue;
    }

    if (inAnswerKeySection) {
      for (const m of trimmed.matchAll(ANSWER_LETTER_RE)) {
        answerIndices.push(mapLetterToChoiceIndex(m[1]));
      }
      i++;
      continue;
    }

    if (isTableLine(trimmed)) {
      const tableLines: string[] = [];
      while (i < lines.length && isTableLine(lines[i])) {
        tableLines.push(lines[i]);
        i++;
      }
      const parsedTable = parseWorksheetLawsTableMarkdownBlock({
        rawTableBlock: tableLines.join("\n"),
        titleAr: currentIdeaTitle,
        ideaTitlesByNumber: ideaTitles,
        fallbackIdeaNumber: currentIdeaNumber,
      });
      if (parsedTable) {
        rawTables.push({ table: parsedTable });
      }
      continue;
    }

    if (isIgnoredLine(trimmed) || CHOICE_LINE_RE.test(trimmed)) {
      i++;
      continue;
    }

    // فحص سؤال اختيار من متعدد متبوع بـ 4 بدائل (- (أ)...(د))
    const nextChoices: Array<{ idx: 0 | 1 | 2 | 3; text: string }> = [];
    let look = i + 1;
    while (look < lines.length && nextChoices.length < 4) {
      const cTrim = lines[look].trim();
      if (!cTrim) {
        look++;
        continue;
      }
      const cm = cTrim.match(CHOICE_LINE_RE);
      if (!cm) break;
      nextChoices.push({
        idx: mapLetterToChoiceIndex(cm[1]),
        text: cleanStudentFacingMathPromptSSOT(normalizeWorksheetTableCellText(cm[2])),
      });
      look++;
    }

    if (nextChoices.length === 4) {
      const ordered = ["", "", "", ""];
      nextChoices.forEach((c) => {
        ordered[c.idx] = c.text;
      });
      const rawPrompt = trimmed.replace(/^(?:\d+|[٠-٩]+)\s*[.\-)\]]\s*/, "");
      const cleanedPrompt = cleanStudentFacingMathPromptSSOT(
        normalizeWorksheetTableCellText(rawPrompt)
      );
      const promptClean = hasMeaningfulPromptText(cleanedPrompt)
        ? cleanedPrompt
        : recoverAskedPromptFromFigureTag(rawPrompt) || cleanedPrompt;
      questions.push({
        questionNumber: questions.length + 1,
        ideaNumber: currentIdeaNumber,
        rawPromptText: rawPrompt,
        promptText: promptClean,
        choices: [ordered[0], ordered[1], ordered[2], ordered[3]],
      });
      i = look;
      continue;
    }

    i++;
  }

  if (questions.length === 0) return [];

  questions.forEach((q, idx) => {
    if (idx < answerIndices.length) {
      q.correctIndex = answerIndices[idx];
    }
  });

  const finalTables: WorksheetLawsTableIR[] = rawTables.map(({ table }) => ({
    ...table,
    ideaTitlesByNumber: { ...ideaTitles },
  }));

  return questions.map((q, idx) => {
    const diag = extractExamQuestionDiagrams({
      block: q.rawPromptText,
      basePrompt: q.rawPromptText,
      rawDrawing: "",
      branchId,
      lessonId: "ws-free",
      lessonTitleArabic,
      orderNumber: q.questionNumber,
      gradeId: params.gradeId,
      stage: params.stage,
    });
    const correctChoice =
      q.correctIndex !== undefined ? q.choices[q.correctIndex] : "";

    return healPrintableMathQuestionItem(
      {
        id: `ws-free-q-${q.questionNumber}`,
        questionNumber: q.questionNumber,
        kind: "mcq",
        branchBadgeAr: branchNameAr,
        marks: 1,
        promptAr: q.promptText,
        mcqChoicesAr: q.choices,
        correctMcqIndex: q.correctIndex,
        modelAnswerAr: correctChoice,
        citationBadgeAr: `الفكرة ${q.ideaNumber}`,
        rawSvgMarkup: diag.rawSvgMarkup,
        geometryFigure: diag.attachedGeometryFigure,
        graphSpec: diag.graphSpec,
        ideaBannerTitleAr: idx === 0 ? `ورقة عمل: ${derivedTitle}` : undefined,
        worksheetLawsTables: idx === 0 && finalTables.length > 0 ? finalTables : undefined,
      },
      q.rawPromptText
    );
  });
}
