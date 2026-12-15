/**
 * @file notebooklm-game-question-extractor.ts
 * @description مستخلص أسئلة الألعاب التعليمية فائق الخفة من مخرجات NotebookLM:
 * يختار فقط أسئلة الاختيار من متعدد النظيفة والمباشرة، ويستبعد أي سؤال يعتمد على
 * رسم هندسي أو جدول أو برهان معقد، ويحوّل رموز LaTeX البسيطة إلى نص موبايل عربي مقروء.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

export const MODULE_ID_NOTEBOOKLM_GAME_QUESTION_EXTRACTOR =
  "notebooklm_game_question_extractor" as const;

export interface CompactGameBankRow {
  readonly id: string;
  readonly grade_id: string;
  readonly lesson_title_ar: string;
  readonly prompt_ar: string;
  readonly options_json: readonly [string, string, string, string];
  readonly correct_index: 0 | 1 | 2 | 3;
}

function stableShortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * يحوّل رموز LaTeX البسيطة إلى نص واضح وخفيف لعرضه على الموبايل بدون محرك KaTeX.
 */
export function cleanLatexForMobileDisplay(raw: string): string {
  let s = (raw || "").trim();
  if (!s) return "";

  s = s
    .replace(/\$/g, "")
    .replace(/\\left\s*/g, "")
    .replace(/\\right\s*/g, "")
    .replace(/\\text\{([^{}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^{}]*)\}/g, "$1")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1/$2")
    .replace(/\\dfrac\{([^{}]+)\}\{([^{}]+)\}/g, "$1/$2")
    .replace(/\\sqrt\{([^{}]+)\}/g, "√$1")
    .replace(/\^\s*\{?2\}?/g, "²")
    .replace(/\^\s*\{?3\}?/g, "³")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\pi/g, "ط")
    .replace(/\\leq/g, "≤")
    .replace(/\\geq/g, "≥")
    .replace(/\\neq/g, "≠")
    .replace(/\\approx/g, "≈")
    .replace(/\\degree|\^\\circ|\\circ/g, "°")
    .replace(/\\angle/g, "∠")
    .replace(/\\triangle/g, "△")
    .replace(/\\in/g, "∈")
    .replace(/\\notin/g, "∉")
    .replace(/\\subset/g, "⊂")
    .replace(/\\cup/g, "∪")
    .replace(/\\cap/g, "∩")
    .replace(/\\infty/g, "∞")
    .replace(/\\([a-zA-Z]+)/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return s;
}

function hasComplexOrUnsupportedMarkup(q: QuestionAssessmentIR): boolean {
  if (
    q.attachedGeometryFigure ||
    q.attachedStatisticsDataset ||
    q.graphSpec ||
    q.rawSvgMarkup ||
    q.rawDrawingTagArabic ||
    q.partialStatsFigureSpec ||
    q.imageUrl
  ) {
    return true;
  }
  const raw = q.promptArabic || "";
  if (
    raw.includes("[شكل:") ||
    raw.includes("|---") ||
    /\\begin\{|\\matrix|\\array|\\cases/.test(raw)
  ) {
    return true;
  }
  return false;
}

/**
 * يستخلص فقط أسئلة الاختيار من متعدد النظيفة والمناسبة لألعاب الموبايل بدون تكرار.
 */
export function extractCleanGameQuestionsFromIR(params: {
  readonly gradeId: string;
  readonly lessonTitleAr?: string;
  readonly questions: readonly QuestionAssessmentIR[];
}): readonly CompactGameBankRow[] {
  const gradeId = params.gradeId.trim();
  if (!gradeId) return [];

  const seenIds = new Set<string>();
  const rows: CompactGameBankRow[] = [];

  for (const q of params.questions) {
    if (!q || q.patternKind !== "mcq") continue;
    if (hasComplexOrUnsupportedMarkup(q)) continue;

    const idx = q.correctMcqChoiceIndex;
    if (idx !== 0 && idx !== 1 && idx !== 2 && idx !== 3) continue;

    const choices = q.mcqChoicesArabic;
    if (!Array.isArray(choices) || choices.length !== 4) continue;

    const cleanedPrompt = cleanLatexForMobileDisplay(q.promptArabic);
    if (cleanedPrompt.length < 6 || cleanedPrompt.length > 220) continue;

    const cleanedOptions = choices.map((c) => cleanLatexForMobileDisplay(String(c || "")));
    if (cleanedOptions.some((opt) => !opt || opt.length > 80)) continue;

    const lessonTitle = cleanLatexForMobileDisplay(
      q.lessonTitleArabic || params.lessonTitleAr || "تدريبات عامة"
    ).slice(0, 80);

    const id = `gq_${gradeId}_${stableShortHash(cleanedPrompt)}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    rows.push({
      id,
      grade_id: gradeId,
      lesson_title_ar: lessonTitle || "تدريبات عامة",
      prompt_ar: cleanedPrompt,
      options_json: [
        cleanedOptions[0],
        cleanedOptions[1],
        cleanedOptions[2],
        cleanedOptions[3],
      ],
      correct_index: idx,
    });
  }

  return rows;
}
