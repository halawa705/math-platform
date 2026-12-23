/**
 * @file notebooklm-freeform-worksheet-answer-key-matcher.ts
 * @description محلل قسم نموذج/مفتاح الإجابة في ردود أوراق العمل الحرة من NotebookLM:
 * يدعم المفاتيح المختصرة `(ب) | (جـ) | (أ) | (د)` وكذلك الإجابات المرقمة التفصيلية
 * حتى عند إعادة الترقيم من `1.` داخل كل مستوى.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 150 سطراً).
 */

import { cleanFreeformMathCell } from "./notebooklm-freeform-worksheet-tsv-and-prose-helper";

export const MODULE_ID_NOTEBOOKLM_FREEFORM_WORKSHEET_ANSWER_KEY_MATCHER =
  "notebooklm_freeform_worksheet_answer_key_matcher" as const;

export interface FreeformParsedAnswerEntry {
  readonly correctIndex?: 0 | 1 | 2 | 3;
  readonly modelAnswerAr: string;
  readonly stepsAr: readonly string[];
}

const COMPACT_LETTER_TOKEN_RE = /\((أ|ا|ب|جـ|ج|د)\)/g;
const NUMBERED_ANSWER_LINE_RE = /^(?:[0-9٠-٩]+)\s*[.\-)\]]\s*([\s\S]+)$/;
const LEADING_MCQ_LETTER_RE = /^\(\s*(أ|ا|ب|جـ|ج|د)\s*\)\s*([\s\S]*)$/;
const ANSWER_SUBHEADING_RE =
  /^(?:#{2,4}\s+)?(?:إجابات|حلول)\s+(?:المستوى|القسم|الجزء|أسئلة)/i;

export function mapArabicLetterToChoiceIndex(letter: string): 0 | 1 | 2 | 3 {
  if (letter === "أ" || letter === "ا") return 0;
  if (letter === "ب") return 1;
  if (letter === "جـ" || letter === "ج") return 2;
  return 3;
}

function splitExplanationIntoSteps(rawBody: string): readonly string[] {
  const cleaned = cleanFreeformMathCell(rawBody);
  if (!cleaned) return [];
  const parts = cleaned
    .split(/\s*(?:؛|\||(?<=\d)\.\s+(?=[\u0600-\u06FF]))\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
}

function isCompactLetterOnlyLine(line: string): boolean {
  const matches = line.match(COMPACT_LETTER_TOKEN_RE);
  if (!matches || matches.length === 0) return false;
  if (NUMBERED_ANSWER_LINE_RE.test(line)) return false;
  return matches.length >= 2 || line.includes("|");
}

export function parseFreeformAnswerKeySection(
  lines: readonly string[]
): readonly FreeformParsedAnswerEntry[] {
  const entries: FreeformParsedAnswerEntry[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^-{3,}$/.test(trimmed) || trimmed.startsWith("📄")) continue;
    if (ANSWER_SUBHEADING_RE.test(trimmed)) continue;

    if (isCompactLetterOnlyLine(trimmed)) {
      for (const m of trimmed.matchAll(COMPACT_LETTER_TOKEN_RE)) {
        entries.push({
          correctIndex: mapArabicLetterToChoiceIndex(m[1]),
          modelAnswerAr: "",
          stepsAr: [],
        });
      }
      continue;
    }

    const numMatch = trimmed.match(NUMBERED_ANSWER_LINE_RE);
    if (!numMatch?.[1]) continue;

    const rawBody = numMatch[1].trim();
    const letterMatch = rawBody.match(LEADING_MCQ_LETTER_RE);
    if (letterMatch?.[1]) {
      const correctIndex = mapArabicLetterToChoiceIndex(letterMatch[1]);
      const restCleaned = cleanFreeformMathCell(letterMatch[2] ?? "");
      const modelAnswerAr = restCleaned || `(${letterMatch[1]})`;
      const stepsSource = restCleaned
        .replace(/^[^؛]+؛\s*/, (head) => (head.includes("؛") ? "" : head))
        .trim();
      const stepsAr =
        restCleaned && restCleaned.includes("؛")
          ? splitExplanationIntoSteps(restCleaned)
          : restCleaned
            ? [restCleaned]
            : [];
      entries.push({
        correctIndex,
        modelAnswerAr: stepsSource ? modelAnswerAr : modelAnswerAr,
        stepsAr,
      });
      continue;
    }

    const strippedPrefix = rawBody.replace(/^(?:الحل|الإجابة|التصحيح)\s*:\s*/i, "").trim();
    const cleanedBody = cleanFreeformMathCell(strippedPrefix || rawBody);
    const stepsAr = splitExplanationIntoSteps(strippedPrefix || rawBody);
    entries.push({
      modelAnswerAr: cleanedBody,
      stepsAr,
    });
  }

  return entries;
}
