/**
 * @file notebooklm-freeform-worksheet-tsv-and-prose-helper.ts
 * @description مساعد ذري للمحلل الحر لأوراق عمل NotebookLM:
 * يحلل جداول TSV المنسوخة بـ Tab، وأسئلة الاختيار من متعدد المدمجة في سطر واحد،
 * ووسوم نوع السؤال والأرقام، ويستخلص ملخصاً موجزاً للشرح التأسيسي لعرضه في كبسولة الورقة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 220 سطراً).
 */

import type {
  WorksheetLawsTableIR,
  WorksheetLawsTableRowIR,
} from "../ir/worksheet-laws-table-ir";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import {
  normalizeArabicDigitsToWestern,
  normalizeWorksheetTableCellText,
} from "./notebooklm-worksheet-laws-table-parser";

export const MODULE_ID_NOTEBOOKLM_FREEFORM_WORKSHEET_TSV_AND_PROSE_HELPER =
  "notebooklm_freeform_worksheet_tsv_and_prose_helper" as const;

const NUMBERED_QUESTION_PREFIX_RE = /^(?:[0-9٠-٩]+)\s*[.\-)\]]\s*/;

export function isTsvTableLine(line: string): boolean {
  if (!line.includes("\t")) return false;
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^(?:[0-9٠-٩]+)\s*[.\-)\]]\s*\((?:اختر|أكمل|أوجد|مسألة|اكتشف)/.test(trimmed)) {
    return false;
  }
  const cells = line.split("\t").map((c) => c.trim()).filter(Boolean);
  return cells.length >= 2;
}

export function cleanFreeformMathCell(raw: string): string {
  const sanitized = cleanStudentFacingMathPromptSSOT(normalizeWorksheetTableCellText(raw));
  return canonicalizeMathText(sanitized)
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function parseTsvTableBlockToLawsTable(params: {
  readonly lines: readonly string[];
  readonly titleAr?: string;
  readonly ideaTitlesByNumber: Readonly<Record<number, string>>;
  readonly fallbackIdeaNumber?: number | null;
}): WorksheetLawsTableIR | null {
  const rawRows = params.lines
    .map((line) => line.split("\t").map((cell) => cell.trim()))
    .filter((cells) => cells.filter(Boolean).length >= 2);

  if (rawRows.length < 2) return null;

  const colCount = Math.max(...rawRows.map((r) => r.length));
  const fitRow = (row: readonly string[]): string[] =>
    row.length < colCount
      ? [...row, ...Array<string>(colCount - row.length).fill("")]
      : row.slice(0, colCount);

  const headerCells = fitRow(rawRows[0]).map((c) =>
    cleanFreeformMathCell(c).replace(/<br\s*\/?>/gi, " ").trim()
  );

  const rows: WorksheetLawsTableRowIR[] = rawRows.slice(1).map((rawRow) => {
    const fitted = fitRow(rawRow);
    const labelRaw = fitted[0] ?? "";
    const brParts = labelRaw
      .split(/<br\s*\/?>/i)
      .map(cleanFreeformMathCell)
      .filter(Boolean);
    const labelAr = brParts[0] ?? "";
    const formulaText = brParts.length > 1 ? brParts.slice(1).join(" ") : undefined;
    const valueCells = fitted.slice(1).map((cell) =>
      cleanFreeformMathCell(cell.replace(/<br\s*\/?>/gi, "\n"))
    );
    return {
      ideaNumber: params.fallbackIdeaNumber ?? null,
      labelAr,
      formulaText,
      valueCells,
    };
  });

  return {
    titleAr: params.titleAr?.trim() || undefined,
    headerCells,
    rows,
    ideaTitlesByNumber: params.ideaTitlesByNumber,
    diagnosticsAr: [],
  };
}

const INLINE_FOUR_CHOICES_RE =
  /^(.*?)\s*\(\s*(?:أ|ا)\s*\)\s*([\s\S]+?)\s*(?:[—–\-|،؛]\s*|\s{2,}|\s+)\(\s*ب\s*\)\s*([\s\S]+?)\s*(?:[—–\-|،؛]\s*|\s{2,}|\s+)\(\s*(?:جـ|ج)\s*\)\s*([\s\S]+?)\s*(?:[—–\-|،؛]\s*|\s{2,}|\s+)\(\s*د\s*\)\s*([\s\S]+?)\s*$/;

function trimTrailingChoiceSeparator(choice: string): string {
  return choice.replace(/\s*[—–\-|،؛]+\s*$/, "").trim();
}

export function parseInlineMcqChoicesFromLine(line: string): {
  readonly promptPart: string;
  readonly choices: readonly [string, string, string, string];
} | null {
  const m = line.trim().match(INLINE_FOUR_CHOICES_RE);
  if (!m) return null;
  const promptPart = m[1].trim();
  const c0 = cleanFreeformMathCell(trimTrailingChoiceSeparator(m[2]));
  const c1 = cleanFreeformMathCell(trimTrailingChoiceSeparator(m[3]));
  const c2 = cleanFreeformMathCell(trimTrailingChoiceSeparator(m[4]));
  const c3 = cleanFreeformMathCell(trimTrailingChoiceSeparator(m[5]));
  if (!promptPart || !c0 || !c1 || !c2 || !c3) return null;
  return {
    promptPart,
    choices: [c0, c1, c2, c3],
  };
}

const MCQ_TAG_RE = /^(?:اختر|اختيار(?:\s*من\s*متعدد)?|MCQ)$/i;

export interface ParsedQuestionPrefixMeta {
  readonly localNumber?: number;
  readonly explicitTag?: string;
  readonly isExplicitMcqTag: boolean;
  readonly body: string;
}

export function stripQuestionTypeTagAndNumber(line: string): ParsedQuestionPrefixMeta {
  const trimmed = line.trim();
  const numMatch = trimmed.match(/^([0-9٠-٩]+)\s*[.\-)\]]\s*([\s\S]+)$/);
  const localNumber = numMatch?.[1]
    ? parseInt(normalizeArabicDigitsToWestern(numMatch[1]), 10)
    : undefined;
  let rest = (numMatch?.[2] ?? trimmed).trim();

  let explicitTag: string | undefined;
  const tagMatch = rest.match(/^\(([^()]{2,32})\)\s*([\s\S]+)$/);
  if (tagMatch?.[1]) {
    const candidate = tagMatch[1].trim();
    const isKnownQuestionTag =
      /اختر|اختيار|MCQ|أكمل|اكمل|أوجد|اوجد|مسألة|اكتشف|تفكير|لغز|تحليل|مقارنة|تطبيق|تحدي|برهن|أثبت|احسب|قارن|رتب|ضع\s*علامة|أجب|حل/i.test(
        candidate
      );
    if (isKnownQuestionTag) {
      explicitTag = candidate;
      rest = tagMatch[2].trim();
    }
  }

  return {
    localNumber: Number.isFinite(localNumber) ? localNumber : undefined,
    explicitTag,
    isExplicitMcqTag: Boolean(explicitTag && MCQ_TAG_RE.test(explicitTag)),
    body: rest,
  };
}

export function extractCompactWorksheetProseSummary(
  proseLines: readonly string[]
): string | undefined {
  const cleaned = proseLines
    .map((l) => l.trim())
    .filter((l) => l.length >= 25)
    .filter((l) => !/^(\d+\.|#{1,4}\s)/.test(l))
    .filter((l) => !l.includes("\t") && !l.startsWith("|"));

  if (cleaned.length === 0) return undefined;

  const prioritized = [
    ...cleaned.filter((l) => /خلاصة\s*التأسيس|تنبيه\s*مهم/.test(l)),
    ...cleaned.filter((l) => !/خلاصة\s*التأسيس|تنبيه\s*مهم/.test(l)),
  ];

  const picked: string[] = [];
  let charTotal = 0;
  for (const line of prioritized) {
    const text = cleanFreeformMathCell(line);
    if (!text) continue;
    if (picked.length >= 3 || (picked.length >= 1 && charTotal + text.length > 420)) {
      break;
    }
    picked.push(text);
    charTotal += text.length;
  }

  if (picked.length === 0) return undefined;
  const joined = picked.join(" ");
  return joined.length > 460 ? `${joined.slice(0, 457).trimEnd()}…` : joined;
}

export function isNumberedQuestionCandidateLine(line: string): boolean {
  const t = line.trim();
  if (!NUMBERED_QUESTION_PREFIX_RE.test(t)) return false;
  if (/^\d+\.\d+\s/.test(t)) return false;
  return true;
}

export const FREEFORM_ANSWER_KEY_HEADING_RE =
  /مفتاح\s*الإجاب|نموذج\s*الإجاب|الإجابات\s*(?:السريع|النموذجي)/i;
export const FREEFORM_QUESTIONS_BANK_HEADING_RE =
  /بنك\s*الأسئلة|الأسئلة\s*التدريبية|أسئلة\s*اختيار\s*من\s*متعدد|تمارين|تدريبات|المستوى\s*(?:الأول|الاول|الثاني|الثالث|الرابع|الخامس|1|2|3|4|5)|MCQ/i;
export const FREEFORM_LEVEL_HEADING_RE =
  /^المستوى\s+(الأول|الاول|الثاني|الثالث|الرابع|الخامس|1|2|3|4|5)\s*[:\-–]?\s*(.*)$/i;
export const FREEFORM_LEVEL_ORDINAL_MAP: Readonly<Record<string, number>> = {
  الأول: 1, الاول: 1, "1": 1, الثاني: 2, "2": 2, الثالث: 3, "3": 3, الرابع: 4, "4": 4, الخامس: 5, "5": 5,
};
const PLAIN_NUMBERED_SECTION_RE = /^\d+(?:\.\d+)?\s*[.)]?\s+([\u0600-\u06FF][\s\S]{3,})$/;

export function cleanFreeformHeadingTitle(rawHeading: string): string {
  return normalizeWorksheetTableCellText(rawHeading)
    .replace(/^\[?\s*الصفحة\s+[^\]]+\]?\s*[:\-–]?\s*/i, "")
    .trim();
}

export function isPipeTableLine(line: string): boolean {
  const t = line.trim();
  return t.startsWith("|") && (t.match(/\|/g)?.length ?? 0) >= 2;
}

export function isIgnoredFreeformLine(line: string): boolean {
  const t = line.trim();
  if (!t || /^-{3,}$/.test(t) || t.startsWith(">")) return true;
  if (t.startsWith("📄") || t.includes("إذا أردت")) return true;
  return false;
}

export function isPlainSectionHeadingLine(
  trimmed: string,
  inQuestionsBank: boolean,
  inAnswerKey: boolean
): boolean {
  if (!trimmed || trimmed.includes("\t") || trimmed.startsWith("|") || trimmed.length > 110) return false;
  if (FREEFORM_ANSWER_KEY_HEADING_RE.test(trimmed) || FREEFORM_LEVEL_HEADING_RE.test(trimmed)) return true;
  if (/^\d+\.\d+\s+/.test(trimmed)) return true;
  if (inQuestionsBank || inAnswerKey) return false;
  return PLAIN_NUMBERED_SECTION_RE.test(trimmed) && !/[؟?]/.test(trimmed) && !/^\d+\.\s*\(/.test(trimmed);
}
