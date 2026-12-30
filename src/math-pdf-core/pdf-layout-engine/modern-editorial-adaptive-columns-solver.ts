/**
 * @file modern-editorial-adaptive-columns-solver.ts
 * @description محرك التصنيف والتجميع التكيّفي للقالب المدرسي الحديث (مستوحى من مراجعة الدحيح):
 * - يرفع تلقائياً رأس الأمر المشترك المتكرر بين المسائل المتتالية إلى شريط القسم الفرعي.
 * - يستخرج الأسئلة ذات الـ 3 فروع القصيرة المتتالية لتُعرض في 3 أعمدة مع 3 خانات للحل.
 * - يصنّف كل مسألة بدقة إلى: 3 أعمدة (صغيرة جداً)، عمودين (متوسطة/هندسة قياسية)، أو عرض كامل بدون أعمدة (كبيرة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 235 سطراً).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import { estimateVisualChoiceLength } from "./compact-mcq-inline-prompt-renderer";
import type { FlowItem } from "./flow-item-model";
import { estimateQuestionMinTableWidthPx } from "./ultra-wide-table-page-detector";
import { hasWideInlineFrequencyTable } from "../statistics-engine/statistics-inline-frequency-table-normalizer";
import { isWideFrequencyTableSvgMarkup } from "../statistics-engine/frequency-table-svg-detector";
import {
  isLongDivisionEssayPrompt,
  isStudentAreaModelDrawingPrompt,
} from "./long-division-and-algorithm-space-detector";

export const MODULE_ID_MODERN_EDITORIAL_ADAPTIVE_COLUMNS_SOLVER =
  "modern_editorial_adaptive_columns_solver" as const;

export type EditorialSlotTier = 3 | 2 | 1;

export interface ExtractedInlineThreeSubItems {
  readonly stemPromptAr: string;
  readonly subItemsAr: readonly [string, string, string];
  readonly labelStyle: "arabic_letters" | "numbers";
}

export interface HoistedQuestionRun {
  readonly hoistedInstructionAr?: string;
  readonly questions: readonly PrintableMathQuestionItem[];
}

const hasDiagram = (q: PrintableMathQuestionItem): boolean =>
  Boolean(q.geometryFigure || q.graphSpec || q.rawSvgMarkup);

function stripLeadingFigurePrefix(promptAr: string): string {
  return promptAr.replace(/^\s*(?:\[?\s*في\s+الشكل\s+المقابل\s*\]?\s*[:\-–،]*\s*)/i, "").trim();
}

function getQuestionSteps(q: PrintableMathQuestionItem): readonly string[] {
  if (q.solutionStepsAr && q.solutionStepsAr.length > 0) return q.solutionStepsAr;
  return q.modelAnswerAr?.trim() ? [q.modelAnswerAr] : [];
}

function countArabicProseWordsOutsideMath(text: string): number {
  const withoutMath = text.replace(/\$[^$]*\$/g, " ");
  const matches = withoutMath.match(/[\u0621-\u064A]{2,}/g);
  return matches ? matches.length : 0;
}

/** يستخرج 3 فروع قصيرة من سؤال واحد (مثل 1) ... 2) ... 3) ... أو أ) ... ب) ... جـ) ...). */
export function extractInlineThreeSubItems(
  rawPrompt: string
): ExtractedInlineThreeSubItems | null {
  if (!rawPrompt) return null;
  const patterns: ReadonlyArray<{ readonly re: RegExp; readonly labelStyle: "arabic_letters" | "numbers" }> = [
    { re: /^([\s\S]*?:)\s*(?:\(?[1١]\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?[2٢]\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?[3٣]\)?[\)\.\-–])\s*([^\n]+?)\s*$/, labelStyle: "numbers" },
    { re: /^([\s\S]*?:)\s*(?:\(?أ\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?ب\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?جـ?\)?[\)\.\-–])\s*([^\n]+?)\s*$/, labelStyle: "arabic_letters" },
  ];

  for (const { re, labelStyle } of patterns) {
    const m = rawPrompt.match(re);
    if (!m) continue;
    const cleanSubItem = (val: string): string => val.replace(/[\s،,.؛:;]+$/g, "").trim();
    const stem = m[1].trim();
    const s1 = cleanSubItem(m[2]);
    const s2 = cleanSubItem(m[3]);
    const s3 = cleanSubItem(m[4]);
    if (!stem || !s1 || !s2 || !s3) continue;
    const hasFourthSubItem =
      labelStyle === "numbers"
        ? /(?:^|[\s،,؛])(?:\(?[4٤]\)?[\)\.\-–])/.test(s3)
        : /(?:^|[\s،,؛])(?:\(?د\)?[\)\.\-–])/.test(s3);
    if (hasFourthSubItem) continue;
    if (
      estimateVisualChoiceLength(s1) <= 46 &&
      estimateVisualChoiceLength(s2) <= 46 &&
      estimateVisualChoiceLength(s3) <= 46
    ) {
      return { stemPromptAr: stem, subItemsAr: [s1, s2, s3], labelStyle };
    }
  }
  return null;
}

const HOISTABLE_PREFIX_RE =
  /^\s*((?:حلل|أوجد|اوجد|احسب|أحسب|اختصر|بسط|بسّط|اجمع|اطرح|مثل|مثّل|قارن|رتب|رتّب|أثبت|اثبت|برهن|ضع(?=\s)|اكتب|أكتب|(?:حل|حُل)(?=\s))[^:\n]{2,72}:)\s+([\s\S]+)$/;

function normalizeHoistKey(prefix: string): string {
  const cleaned = prefix.replace(/\s+/g, " ").trim();
  if (/^حلل[\s\S]*تحليل/i.test(cleaned)) return "factor_complete";
  if (/^أوجد\s+مجموعة\s+حل/i.test(cleaned)) return `sol_set:${cleaned}`;
  return cleaned;
}

/** يرفع البادئة الأمرية المتطابقة المتكررة (مثل «حلل تحليلاً تاماً:») إلى عنوان شريط القسم الفرعي. */
export function hoistSharedGroupInstructions(
  questions: readonly PrintableMathQuestionItem[]
): readonly HoistedQuestionRun[] {
  if (questions.length === 0) return [];
  const runs: HoistedQuestionRun[] = [];
  let idx = 0;

  while (idx < questions.length) {
    const q = questions[idx];
    const match = !hasDiagram(q) ? q.promptAr.match(HOISTABLE_PREFIX_RE) : null;
    if (!match || match[2].trim().length < 3) {
      const lastRun = runs[runs.length - 1];
      if (lastRun && !lastRun.hoistedInstructionAr) {
        (lastRun.questions as PrintableMathQuestionItem[]).push(q);
      } else {
        runs.push({ questions: [q] });
      }
      idx++;
      continue;
    }

    const key = normalizeHoistKey(match[1]);
    const collected: PrintableMathQuestionItem[] = [{ ...q, promptAr: match[2].trim() }];
    let bestDisplayPrefix = match[1].trim();
    let j = idx + 1;

    while (j < questions.length) {
      const qNext = questions[j];
      if (hasDiagram(qNext)) break;
      const nextMatch = qNext.promptAr.match(HOISTABLE_PREFIX_RE);
      if (!nextMatch || nextMatch[2].trim().length < 3) break;
      if (normalizeHoistKey(nextMatch[1]) !== key) break;
      if (nextMatch[1].trim().length > bestDisplayPrefix.length) {
        bestDisplayPrefix = nextMatch[1].trim();
      }
      collected.push({ ...qNext, promptAr: nextMatch[2].trim() });
      j++;
    }

    if (collected.length >= 2) {
      runs.push({ hoistedInstructionAr: bestDisplayPrefix, questions: collected });
      idx = j;
    } else {
      const lastRun = runs[runs.length - 1];
      if (lastRun && !lastRun.hoistedInstructionAr) {
        (lastRun.questions as PrintableMathQuestionItem[]).push(q);
      } else {
        runs.push({ questions: [q] });
      }
      idx++;
    }
  }

  return runs;
}

/** يصنف المسألة إلى: 3 (صغيرة جداً في 3 أعمدة) | 2 (متوسطة في عمودين) | 1 (كبيرة بدون أعمدة). */
export function classifyEditorialSlotTier(
  q: PrintableMathQuestionItem,
  isSolved: boolean,
  idPrefix: string
): EditorialSlotTier {
  const qHasFig = hasDiagram(q);
  const qHasPipeTable = /\n\s*\|.*\|/.test(q.promptAr);
  const qHasWideSvgTable =
    isWideFrequencyTableSvgMarkup(q.rawSvgMarkup) ||
    isWideFrequencyTableSvgMarkup(q.geometryFigure?.rawSvgMarkup);
  const qHasWideNumberLine =
    (q.rawSvgMarkup?.includes('data-wide-number-line="true"') ?? false) ||
    (q.geometryFigure?.rawSvgMarkup?.includes('data-wide-number-line="true"') ?? false);
  if (qHasPipeTable || qHasWideSvgTable || qHasWideNumberLine || hasWideInlineFrequencyTable(q.promptAr) || (q.worksheetLawsTables && q.worksheetLawsTables.length > 0)) return 1;
  if (!isSolved && q.blankStudentAxisSvgMarkup) return 1;
  if (!isSolved && !qHasFig && extractInlineThreeSubItems(q.promptAr) !== null) return 1;

  const cleanText = qHasFig ? stripLeadingFigurePrefix(q.promptAr) : q.promptAr;
  const qLen = estimateVisualChoiceLength(cleanText);
  const arabicWords = countArabicProseWordsOutsideMath(cleanText);

  if (isSolved) {
    const isMcq = q.kind === "mcq" || (Array.isArray(q.mcqChoicesAr) && q.mcqChoicesAr.length >= 2);
    if (isMcq) return 1;
    if (q.solutionGraphSpec || q.solutionRawSvgMarkup) return 1;
    if (qHasFig && idPrefix === "ed-ans") return 1;
    if (qLen > 125) return 1;
    const steps = getQuestionSteps(q);
    if (steps.some((st) => /^\s*\|.*\|/m.test(st))) return 1;
    if (steps.length > 4) return 1;
    const stepLens = steps.map(estimateVisualChoiceLength);
    const maxStepLen = stepLens.length > 0 ? Math.max(...stepLens) : 0;
    const totalStepsLen = stepLens.reduce((sum, n) => sum + n, 0);
    return maxStepLen <= 84 && totalStepsLen <= 255 ? 2 : 1;
  }

  if (qHasFig) {
    if (q.geometryFigure?.familyId === "statistics_family" && (qLen > 75 || arabicWords > 10)) {
      return 1;
    }
    return qLen <= 168 && arabicWords <= 22 ? 2 : 1;
  }

  if (isStudentAreaModelDrawingPrompt(q.promptAr, qHasFig)) {
    return 1;
  }
  if (isLongDivisionEssayPrompt(q.promptAr)) {
    return qLen > 110 ? 1 : 2;
  }

  if (
    arabicWords >= 14 &&
    /(?:ثم\s+(?:أوجد|احسب|أثبت|برهن|رتب|قارن|فسر|حدد|استنتج|تحقق)|موضحاً|مع\s+التعليل|برهن\s+على)/i.test(cleanText)
  ) {
    return 1;
  }

  if (qLen > 142 || arabicWords >= 18) {
    return 1;
  }
  if (qLen <= 62 && arabicWords <= 8) {
    return 3;
  }
  return 2;
}

export function packEditorialQuestionsAdaptive(params: {
  readonly questions: readonly PrintableMathQuestionItem[];
  readonly startNumber: number;
  readonly isSolved: boolean;
  readonly idPrefix: string;
  readonly explicitDisplayNumbers?: ReadonlyMap<string, number>;
  readonly isPracticeDrill?: boolean;
}): readonly FlowItem[] {
  const { questions, startNumber, isSolved, idPrefix, explicitDisplayNumbers, isPracticeDrill } = params;
  const result: FlowItem[] = [];
  const used = new Array<boolean>(questions.length).fill(false);
  let seqNum = startNumber;
  let groupSeq = 0;

  const numFor = (q: PrintableMathQuestionItem): number =>
    explicitDisplayNumbers?.get(q.id) ?? seqNum++;

  const pushGroup = (qs: readonly PrintableMathQuestionItem[]) => {
    const requiresLandscapePage = qs.some(
      (itemQ) =>
        estimateQuestionMinTableWidthPx(itemQ, {
          includeWorksheetLawsTables: false,
        }).requiresLandscapePage
    );
    result.push({
      id: `${idPrefix}-g-${++groupSeq}`,
      kind: "editorial_question_group",
      span: "full",
      requiresLandscapePage,
      slots: qs.map((itemQ) => ({
        question: itemQ,
        displayNumber: numFor(itemQ),
        isSolved,
        ...(isPracticeDrill ? { isPracticeDrill: true } : {}),
      })),
    });
  };

  for (let cursor = 0; cursor < questions.length; cursor++) {
    if (used[cursor]) continue;
    const q1 = questions[cursor];
    const t1 = classifyEditorialSlotTier(q1, isSolved, idPrefix);

    if (t1 === 1) {
      used[cursor] = true;
      pushGroup([q1]);
      continue;
    }

    if (t1 === 3) {
      const consecIndices: number[] = [cursor];
      for (let k = cursor + 1; k < questions.length; k++) {
        if (used[k]) continue;
        if (classifyEditorialSlotTier(questions[k], isSolved, idPrefix) === 3) {
          consecIndices.push(k);
        } else {
          break;
        }
      }
      if (consecIndices.length === 3 || consecIndices.length >= 5) {
        const [i0, i1, i2] = consecIndices;
        used[i0] = used[i1] = used[i2] = true;
        pushGroup([questions[i0], questions[i1], questions[i2]]);
        continue;
      }
    }

    let partnerIdx = -1;
    if (isSolved) {
      if (cursor + 1 < questions.length && !used[cursor + 1]) {
        const q2 = questions[cursor + 1];
        const t2 = classifyEditorialSlotTier(q2, isSolved, idPrefix);
        const diagramCompat = hasDiagram(q1) === hasDiagram(q2);
        const stepsBalanced =
          Math.abs(getQuestionSteps(q1).length - getQuestionSteps(q2).length) <= 2;
        if (t2 >= 2 && diagramCompat && stepsBalanced) {
          partnerIdx = cursor + 1;
        }
      }
    } else if (cursor + 1 < questions.length && !used[cursor + 1]) {
      const q2 = questions[cursor + 1];
      const t2 = classifyEditorialSlotTier(q2, isSolved, idPrefix);
      if (t2 >= 2) {
        const sameDiagramPresence = hasDiagram(q1) === hasDiagram(q2);
        const q1CompactEnough =
          !hasDiagram(q1) || estimateVisualChoiceLength(stripLeadingFigurePrefix(q1.promptAr)) <= 118;
        const q2CompactEnough =
          !hasDiagram(q2) || estimateVisualChoiceLength(stripLeadingFigurePrefix(q2.promptAr)) <= 118;
        if (sameDiagramPresence || (q1CompactEnough && q2CompactEnough)) {
          partnerIdx = cursor + 1;
        }
      }
    }

    if (partnerIdx !== -1) {
      used[cursor] = true;
      used[partnerIdx] = true;
      pushGroup([q1, questions[partnerIdx]]);
      continue;
    }

    used[cursor] = true;
    pushGroup([q1]);
  }

  return result;
}
