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

export const MODULE_ID_MODERN_EDITORIAL_ADAPTIVE_COLUMNS_SOLVER =
  "modern_editorial_adaptive_columns_solver" as const;

export type EditorialSlotTier = 3 | 2 | 1;

export interface ExtractedInlineThreeSubItems {
  readonly stemPromptAr: string;
  readonly subItemsAr: readonly [string, string, string];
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
  const patterns: readonly RegExp[] = [
    /^([\s\S]*?:)\s*(?:\(?[1١]\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?[2٢]\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?[3٣]\)?[\)\.\-–])\s*([^\n]+?)\s*$/,
    /^([\s\S]*?:)\s*(?:\(?أ\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?ب\)?[\)\.\-–])\s*([^\n]+?)\s+(?:\(?جـ?\)?[\)\.\-–])\s*([^\n]+?)\s*$/,
  ];

  for (const re of patterns) {
    const m = rawPrompt.match(re);
    if (!m) continue;
    const cleanSubItem = (val: string): string => val.replace(/[\s،,.؛:;]+$/g, "").trim();
    const stem = m[1].trim();
    const s1 = cleanSubItem(m[2]);
    const s2 = cleanSubItem(m[3]);
    const s3 = cleanSubItem(m[4]);
    if (!stem || !s1 || !s2 || !s3) continue;
    if (
      estimateVisualChoiceLength(s1) <= 46 &&
      estimateVisualChoiceLength(s2) <= 46 &&
      estimateVisualChoiceLength(s3) <= 46
    ) {
      return { stemPromptAr: stem, subItemsAr: [s1, s2, s3] };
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
  if (qHasPipeTable || (q.worksheetLawsTables && q.worksheetLawsTables.length > 0)) return 1;
  if (!isSolved && !qHasFig && extractInlineThreeSubItems(q.promptAr) !== null) return 1;

  const cleanText = qHasFig ? stripLeadingFigurePrefix(q.promptAr) : q.promptAr;
  const qLen = estimateVisualChoiceLength(cleanText);

  if (isSolved) {
    if (q.solutionGraphSpec || q.solutionRawSvgMarkup) return 1;
    if (qHasFig && idPrefix === "ed-ans") return 1;
    if (qLen > 105) return 1;
    const steps = getQuestionSteps(q);
    if (steps.some((st) => /^\s*\|.*\|/m.test(st))) return 1;
    if (steps.length > 4) return 1;
    const stepLens = steps.map(estimateVisualChoiceLength);
    const maxStepLen = stepLens.length > 0 ? Math.max(...stepLens) : 0;
    const totalStepsLen = stepLens.reduce((sum, n) => sum + n, 0);
    return maxStepLen <= 60 && totalStepsLen <= 155 ? 2 : 1;
  }

  if (qHasFig) {
    return qLen <= 98 ? 2 : 1;
  }

  const arabicWords = countArabicProseWordsOutsideMath(cleanText);
  if (qLen > 76 || (qLen > 58 && arabicWords >= 11)) {
    return 1;
  }
  if (qLen <= 42 && arabicWords <= 4) {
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
}): readonly FlowItem[] {
  const { questions, startNumber, isSolved, idPrefix, explicitDisplayNumbers } = params;
  const result: FlowItem[] = [];
  let cursor = 0;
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
      })),
    });
  };

  while (cursor < questions.length) {
    const q1 = questions[cursor];
    const t1 = classifyEditorialSlotTier(q1, isSolved, idPrefix);

    if (t1 === 1) {
      pushGroup([q1]);
      cursor += 1;
      continue;
    }

    if (t1 === 3) {
      let tier3Run = 1;
      while (
        cursor + tier3Run < questions.length &&
        classifyEditorialSlotTier(questions[cursor + tier3Run], isSolved, idPrefix) === 3
      ) {
        tier3Run++;
      }
      if (tier3Run === 3 || tier3Run >= 5) {
        pushGroup([q1, questions[cursor + 1], questions[cursor + 2]]);
        cursor += 3;
        continue;
      }
    }

    if (cursor + 1 < questions.length) {
      const q2 = questions[cursor + 1];
      const t2 = classifyEditorialSlotTier(q2, isSolved, idPrefix);
      const diagramCompat = isSolved || hasDiagram(q1) === hasDiagram(q2);
      const stepsBalanced =
        !isSolved || Math.abs(getQuestionSteps(q1).length - getQuestionSteps(q2).length) <= 2;

      if (t2 >= 2 && diagramCompat && stepsBalanced) {
        pushGroup([q1, q2]);
        cursor += 2;
        continue;
      }
    }

    pushGroup([q1]);
    cursor += 1;
  }

  return result;
}
