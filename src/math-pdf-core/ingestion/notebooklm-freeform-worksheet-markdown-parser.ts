/**
 * @file notebooklm-freeform-worksheet-markdown-parser.ts
 * @description محلل احتياطي شامل لردود NotebookLM الحرة لأوراق العمل (Markdown بعلامات `##` و`|...|`
 * أو نص غني منسوخ مباشرة بجداول TSV وأسئلة اختر على سطر واحد وأسئلة مقالية/أكمل/كلامية ونموذج إجابة متدرج)
 * عند غياب علامات `=== [...] ===` القياسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 290 سطراً).
 */

import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { detectAndBuildMathElementaryVisualFigure } from "../geometry-engine/elementary-visuals/math-elementary-visuals-dispatcher";
import { parseWorksheetLawsTableMarkdownBlock } from "./notebooklm-worksheet-laws-table-parser";
import { extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import {
  hasMeaningfulPromptText,
  healPrintableMathQuestionItem,
  recoverAskedPromptFromFigureTag,
} from "./printable-question-self-healer-ssot";
import {
  cleanFreeformHeadingTitle,
  cleanFreeformMathCell,
  extractCompactWorksheetProseSummary,
  FREEFORM_ANSWER_KEY_HEADING_RE,
  FREEFORM_LEVEL_HEADING_RE,
  FREEFORM_LEVEL_ORDINAL_MAP,
  FREEFORM_QUESTIONS_BANK_HEADING_RE,
  isIgnoredFreeformLine,
  isNumberedQuestionCandidateLine,
  isPipeTableLine,
  isPlainSectionHeadingLine,
  isTsvTableLine,
  parseInlineMcqChoicesFromLine,
  parseTsvTableBlockToLawsTable,
  stripQuestionTypeTagAndNumber,
} from "./notebooklm-freeform-worksheet-tsv-and-prose-helper";
import {
  mapArabicLetterToChoiceIndex,
  parseFreeformAnswerKeySection,
} from "./notebooklm-freeform-worksheet-answer-key-matcher";
import type { ParseNotebookLMWorksheetParams } from "./notebooklm-worksheet-parser";

export const MODULE_ID_NOTEBOOKLM_FREEFORM_WORKSHEET_MARKDOWN_PARSER =
  "notebooklm_freeform_worksheet_markdown_parser" as const;

interface FreeformParsedQuestion {
  readonly questionNumber: number;
  readonly ideaNumber: number;
  readonly kind: "mcq" | "essay";
  readonly rawPromptText: string;
  readonly promptText: string;
  readonly choices?: readonly [string, string, string, string];
  correctIndex?: 0 | 1 | 2 | 3;
  modelAnswerAr?: string;
  solutionStepsAr?: readonly string[];
}

const CHOICE_LINE_RE = /^[-•*]?\s*\((أ|ا|ب|جـ|ج|د)\)\s*(.+)$/;

function finalizePrompt(rawPrompt: string): string {
  const cleaned = cleanFreeformMathCell(rawPrompt);
  return hasMeaningfulPromptText(cleaned)
    ? cleaned
    : recoverAskedPromptFromFigureTag(rawPrompt) || cleaned;
}

export function parseFreeformMarkdownWorksheet(
  params: ParseNotebookLMWorksheetParams
): readonly PrintableMathQuestionItem[] {
  const { rawText, branchId, branchNameAr, lessonTitleArabic, includeAnswerLines } = params;
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.split(/\r?\n/);
  let derivedTitle = lessonTitleArabic;
  let hasTitle = false;
  let ideaCounter = 0;
  let currentIdeaNumber = 1;
  let currentIdeaTitle = lessonTitleArabic;
  let inQuestionsBank = false;
  let inAnswerKeySection = false;
  let usedLevelHeadings = false;
  const ideaTitles: Record<number, string> = {};
  const rawTables: Array<{ readonly table: WorksheetLawsTableIR }> = [];
  const proseLines: string[] = [];
  const answerKeyLines: string[] = [];
  const questions: FreeformParsedQuestion[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (inAnswerKeySection) {
      answerKeyLines.push(rawLine);
      i++;
      continue;
    }

    if (trimmed.startsWith("# ") && !trimmed.startsWith("##")) {
      const h1 = cleanFreeformHeadingTitle(trimmed.slice(2)).replace(
        /^ورقة\s*عمل\s*(?:شاملة)?\s*[:\-–]?\s*/i,
        ""
      );
      if (h1) { derivedTitle = h1; hasTitle = true; }
      i++;
      continue;
    }

    if (!hasTitle && i <= 2 && /^ورقة\s*عمل\s*(?:شاملة)?\s*[:\-–]/.test(trimmed)) {
      const t = cleanFreeformHeadingTitle(trimmed).replace(/^ورقة\s*عمل\s*(?:شاملة)?\s*[:\-–]?\s*/i, "");
      if (t) { derivedTitle = t; hasTitle = true; }
      i++;
      continue;
    }

    const mdHeadingMatch = trimmed.match(/^#{2,4}\s+(.+)$/);
    const plainHeading = !mdHeadingMatch && isPlainSectionHeadingLine(trimmed, inQuestionsBank, inAnswerKeySection);

    if (mdHeadingMatch || plainHeading) {
      const headingText = cleanFreeformHeadingTitle(mdHeadingMatch ? mdHeadingMatch[1] : trimmed);
      const levelMatch = headingText.match(FREEFORM_LEVEL_HEADING_RE);

      if (FREEFORM_ANSWER_KEY_HEADING_RE.test(headingText)) {
        inAnswerKeySection = true;
        inQuestionsBank = false;
      } else if (levelMatch) {
        inQuestionsBank = true;
        usedLevelHeadings = true;
        const lv = FREEFORM_LEVEL_ORDINAL_MAP[levelMatch[1]] ?? (ideaCounter + 1);
        currentIdeaNumber = lv;
        currentIdeaTitle = headingText;
        ideaTitles[lv] = headingText;
      } else if (FREEFORM_QUESTIONS_BANK_HEADING_RE.test(headingText)) {
        inQuestionsBank = true;
        if (ideaCounter === 0 && !usedLevelHeadings) {
          ideaCounter = 1;
          currentIdeaNumber = 1;
          ideaTitles[1] = headingText;
        }
      } else if (headingText && (mdHeadingMatch || !inQuestionsBank)) {
        ideaCounter++;
        currentIdeaNumber = ideaCounter;
        currentIdeaTitle = headingText;
        ideaTitles[ideaCounter] = headingText;
      }
      i++;
      continue;
    }

    if (isPipeTableLine(trimmed)) {
      const tableLines: string[] = [];
      while (i < lines.length && isPipeTableLine(lines[i])) {
        tableLines.push(lines[i]);
        i++;
      }
      const parsedTable = parseWorksheetLawsTableMarkdownBlock({
        rawTableBlock: tableLines.join("\n"),
        titleAr: currentIdeaTitle,
        ideaTitlesByNumber: ideaTitles,
        fallbackIdeaNumber: currentIdeaNumber,
      });
      if (parsedTable) rawTables.push({ table: parsedTable });
      continue;
    }

    if (isTsvTableLine(rawLine)) {
      const tsvLines: string[] = [];
      while (i < lines.length && isTsvTableLine(lines[i])) {
        tsvLines.push(lines[i]);
        i++;
      }
      const parsedTsv = parseTsvTableBlockToLawsTable({
        lines: tsvLines,
        titleAr: currentIdeaTitle,
        ideaTitlesByNumber: ideaTitles,
        fallbackIdeaNumber: currentIdeaNumber,
      });
      if (parsedTsv) rawTables.push({ table: parsedTsv });
      continue;
    }

    if (isIgnoredFreeformLine(trimmed) || CHOICE_LINE_RE.test(trimmed)) {
      i++;
      continue;
    }

    const inlineMcq = parseInlineMcqChoicesFromLine(trimmed);
    if (inlineMcq) {
      inQuestionsBank = true;
      const meta = stripQuestionTypeTagAndNumber(inlineMcq.promptPart);
      questions.push({
        questionNumber: questions.length + 1,
        ideaNumber: currentIdeaNumber,
        kind: "mcq",
        rawPromptText: meta.body,
        promptText: finalizePrompt(meta.body),
        choices: inlineMcq.choices,
      });
      i++;
      continue;
    }

    const nextChoices: Array<{ readonly idx: 0 | 1 | 2 | 3; readonly text: string }> = [];
    let look = i + 1;
    while (look < lines.length && nextChoices.length < 4) {
      const cTrim = lines[look].trim();
      if (!cTrim) { look++; continue; }
      const cm = cTrim.match(CHOICE_LINE_RE);
      if (!cm) break;
      nextChoices.push({ idx: mapArabicLetterToChoiceIndex(cm[1]), text: cleanFreeformMathCell(cm[2]) });
      look++;
    }
    if (nextChoices.length === 4) {
      inQuestionsBank = true;
      const ordered = ["", "", "", ""];
      nextChoices.forEach((c) => { ordered[c.idx] = c.text; });
      const meta = stripQuestionTypeTagAndNumber(trimmed);
      questions.push({
        questionNumber: questions.length + 1,
        ideaNumber: currentIdeaNumber,
        kind: "mcq",
        rawPromptText: meta.body,
        promptText: finalizePrompt(meta.body),
        choices: [ordered[0], ordered[1], ordered[2], ordered[3]],
      });
      i = look;
      continue;
    }

    if (inQuestionsBank && isNumberedQuestionCandidateLine(trimmed)) {
      const meta = stripQuestionTypeTagAndNumber(trimmed);
      if (meta.body.length >= 6) {
        questions.push({
          questionNumber: questions.length + 1,
          ideaNumber: currentIdeaNumber,
          kind: "essay",
          rawPromptText: meta.body,
          promptText: finalizePrompt(meta.body),
        });
        i++;
        continue;
      }
    }

    if (!inQuestionsBank) proseLines.push(trimmed);
    i++;
  }

  if (questions.length === 0) return [];

  const parsedAnswers = parseFreeformAnswerKeySection(answerKeyLines);
  questions.forEach((q, idx) => {
    const ans = parsedAnswers[idx];
    if (!ans) return;
    if (q.kind === "mcq" && ans.correctIndex !== undefined) q.correctIndex = ans.correctIndex;
    if (ans.modelAnswerAr) q.modelAnswerAr = ans.modelAnswerAr;
    if (ans.stepsAr.length > 0) q.solutionStepsAr = ans.stepsAr;
  });

  const finalTables: WorksheetLawsTableIR[] = rawTables.map(({ table }) => ({
    ...table,
    ideaTitlesByNumber: { ...ideaTitles },
  }));
  const conceptExplanationAr = extractCompactWorksheetProseSummary(proseLines);
  const isPrimary = params.stage === "primary" || Boolean(params.gradeId?.startsWith("prim"));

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
    const elemFig =
      !diag.rawSvgMarkup &&
      !diag.attachedGeometryFigure &&
      isPrimary &&
      /مخطط\s*فن/.test(q.rawPromptText) &&
      !/ارسم\s*مخطط\s*فن/.test(q.rawPromptText)
        ? detectAndBuildMathElementaryVisualFigure(q.rawPromptText, `ws-free-venn-${q.questionNumber}`)
        : undefined;
    const correctChoice =
      q.kind === "mcq" && q.correctIndex !== undefined && q.choices ? q.choices[q.correctIndex] : "";

    return healPrintableMathQuestionItem(
      {
        id: `ws-free-q-${q.questionNumber}`,
        questionNumber: q.questionNumber,
        kind: q.kind === "mcq" ? "mcq" : "essay_algebra",
        branchBadgeAr: branchNameAr,
        marks: q.kind === "mcq" ? 1 : 2,
        promptAr: q.promptText,
        mcqChoicesAr: q.choices,
        correctMcqIndex: q.correctIndex,
        modelAnswerAr: q.modelAnswerAr || correctChoice,
        solutionStepsAr: q.solutionStepsAr,
        studentDrillPromptAr: q.kind === "essay" && includeAnswerLines ? "مساحة إجابة الطالب:" : undefined,
        citationBadgeAr: usedLevelHeadings ? `المستوى ${q.ideaNumber}` : `الفكرة ${q.ideaNumber}`,
        rawSvgMarkup: diag.rawSvgMarkup ?? elemFig?.rawSvgMarkup,
        geometryFigure: diag.attachedGeometryFigure ?? elemFig,
        graphSpec: diag.graphSpec,
        ideaBannerTitleAr: idx === 0 ? `ورقة عمل: ${derivedTitle}` : undefined,
        conceptExplanationAr: idx === 0 ? conceptExplanationAr : undefined,
        worksheetLawsTables: idx === 0 && finalTables.length > 0 ? finalTables : undefined,
      },
      q.rawPromptText
    );
  });
}
