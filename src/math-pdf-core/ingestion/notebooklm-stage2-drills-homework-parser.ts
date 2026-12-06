/**
 * @file notebooklm-stage2-drills-homework-parser.ts
 * @description محلل المرحلة الثانية من مخرجات NotebookLM (تدريبات «حاول بنفسك» و«الواجب المنزلي») مقسماً حسب الأفكار،
 * مع معالجة التكرار الناتج عن اللصق المزدوج وتصحيح فواصل الجداول الملتصقة برأس الفكرة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import { hasTrueSequentialParenthesesNumbering } from "./notebooklm-unnumbered-questions-splitter";
import {
  hasMeaningfulPromptText,
  recoverAskedPromptFromFigureTag,
} from "./printable-question-self-healer-ssot";

export const MODULE_ID_NOTEBOOKLM_STAGE2_DRILLS_HOMEWORK_PARSER =
  "notebooklm_stage2_drills_homework_parser" as const;

export const IDEA_HEADER_SPLIT_REGEX =
  /(?=(?:^|\n)\s*(?:###?\s*)?الفكرة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|السابعة|الثامنة|التاسعة|العاشرة|الحادية\s*عشر[ةه]|الثانية\s*عشر[ةه]|الثالثة\s*عشر[ةه]|الرابعة\s*عشر[ةه]|الخامسة\s*عشر[ةه]|السادسة\s*عشر[ةه]|السابعة\s*عشر[ةه]|الثامنة\s*عشر[ةه]|التاسعة\s*عشر[ةه]|العشرون|[0-9٠-٩]+))/i;

export interface ExtractedQuestionBlock {
  readonly rawText: string;
  readonly promptText: string;
  readonly qCode?: string;
  readonly kindTag?: string;
  readonly ideaIndex?: number;
}

const QUESTION_PREFIX_RE =
  /^(?:[-•*]\s*)?(?:\*\*)?(?:(?:ال)?سؤال(?:\s+الواجب)?\s*\(?[0-9٠-٩]*\)?|(?:ال)?تمرين\s*\(?[0-9٠-٩]*\)?|(?:ال)?تدريب\s*\(?[0-9٠-٩]*\)?|(?:ال)?مسألة\s*\(?[0-9٠-٩]*\)?|#\d+|\[\d+\]|\(\d+\)|\d+[\.\-–])\s*(?:\|\s*نوع\s*المسألة\s*:\s*[^\n|]+)?\s*(?:\|\s*معرف\s*السؤال\s*:\s*[^\n|]+)?(?:\*\*)?[:\s]*/i;

export function parseStage2ByIdeas(s2Raw: string): {
  readonly drillsByIdea: Map<string, ExtractedQuestionBlock[]>;
  readonly allHomework: ExtractedQuestionBlock[];
} {
  const drillsByIdea = new Map<string, ExtractedQuestionBlock[]>();
  const allHomework: ExtractedQuestionBlock[] = [];
  if (!s2Raw) return { drillsByIdea, allHomework };

  const normalizedS2 = s2Raw.replace(/(\|\s*:?---+:?\s*\|[^\n]*?)(?=الفكرة\s+)/gi, "$1\n\n");
  const firstIdeaIdx = normalizedS2.search(IDEA_HEADER_SPLIT_REGEX);
  const ideaBlocks = (firstIdeaIdx !== -1 ? normalizedS2.slice(firstIdeaIdx) : normalizedS2)
    .split(IDEA_HEADER_SPLIT_REGEX)
    .filter((b) => b.length > 20);
  const hwIndexByCode = new Map<string, number>();
  const drillIndexByIdeaCode = new Map<string, number>();

  ideaBlocks.forEach((block, idx) => {
    const key = block.match(/معرف\s*الفكرة\s*:\s*(idea-\d+)/i)?.[1]?.toLowerCase() || `idea-${idx + 1}`;
    const ideaKind = block.match(/نوع\s*المسألة\s*:\s*\[?([^\]|\n]+)\]?/i)?.[1]?.trim();

    const tryMatch = block.match(/(?:أولاً\s*:\s*)?(?:تمارين\s*)?\(?حاول\s*بنفسك\)?\s*[:：]?\s*([\s\S]*?)(?=(?:^|\n)\s*(?:####?\s*)?(?:[-•*]\s*)?(?:\*\*)?(?:ثانياً\s*:\s*)?(?:تمارين\s*)?(?:الواجب\s*المنزلي|واجبات\s*منزلية|سؤال\s+الواجب)|نهاية\s*الفكرة|###\s*الفكرة|$)/i);
    const hwSecMatch = block.match(/(?:^|\n)\s*(?:####?\s*)?(?:ثانياً\s*:\s*)?(?:تمارين\s*)?(?:الواجب\s*المنزلي|واجبات\s*منزلية)\s*:?\s*\n([\s\S]*?)(?=نهاية\s*الفكرة|###\s*الفكرة|$)/i);
    const hwInlineMatch = !hwSecMatch ? block.match(/((?:^|\n)\s*(?:[-•*]\s*)?(?:\*\*)?سؤال\s+الواجب[\s\S]*?)(?=نهاية\s*الفكرة|###\s*الفكرة|$)/i) : null;
    const hwBody = hwSecMatch?.[1] ?? hwInlineMatch?.[1] ?? "";

    const parseSplits = (bodyRaw: string, codeRe: RegExp, _isDrill: boolean): ExtractedQuestionBlock[] => {
      const body = bodyRaw
        .replace(/`(\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]`\n]+\]?)`/gi, "$1")
        .replace(/^\s*`+\s*$/gm, "");
      const hasExplicitQuestionCodes = codeRe.test(body);
      const headerCodeLineRe =
        /(?:^|\n)\s*(?:[-•*]\s*)?\*{0,2}(?:(?:ال)?سؤال(?:\s+الواجب)?|تمرين|تدريب|مسألة)\s*\d+\*{0,2}\s*\|\s*معرف\s*السؤال\s*:/i;
      let chunks: string[] = [];

      if (hasExplicitQuestionCodes && headerCodeLineRe.test(body)) {
        chunks = body
          .split(
            /(?=(?:^|\n)\s*(?:[-•*]\s*)?\*{0,2}(?:(?:ال)?سؤال(?:\s+الواجب)?|تمرين|تدريب|مسألة)\s*\d+\*{0,2}\s*\|\s*معرف\s*السؤال\s*:)/i
          )
          .map((s) => s.trim())
          .filter((s) => s.length > 10);
      } else if (hasExplicitQuestionCodes) {
        const rawSplit = body
          .split(/(?<=\|\s*معرف\s*السؤال\s*:\s*[a-zA-Z]+-\d+-\d+[^\n]*)\n+/i)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        // إعادة إلحاق وسم [رسم ...] بالسؤال السابق له مباشرة حتى لا يتسرب للسؤال التالي أو يُبطل التقسيم
        const byCodeEnd: string[] = [];
        for (const piece of rawSplit) {
          const leadingTag = piece.match(/^((?:\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي)|نموذج\s*بصري)\s*:[^\]\n]+\]?\s*\n*)+)([\s\S]*)$/i);
          if (leadingTag && byCodeEnd.length > 0) {
            byCodeEnd[byCodeEnd.length - 1] = `${byCodeEnd[byCodeEnd.length - 1]}\n${leadingTag[1].trim()}`;
            const rest = leadingTag[2].trim();
            if (rest.length > 10) byCodeEnd.push(rest);
          } else if (piece.length > 10) {
            byCodeEnd.push(piece);
          }
        }
        if (byCodeEnd.length >= 1) {
          chunks = byCodeEnd;
        }
      }

      if (chunks.length <= 1 && !hasExplicitQuestionCodes) {
        const hasParenSeq = hasTrueSequentialParenthesesNumbering(body);
        const splitRx = hasParenSeq
          ? /(?:^|\n)\s*(?:[-•*]\s*)?(?=(?:\*\*)?(?:(?:ال)?سؤال(?:\s+الواجب|\s*\(?[0-9٠-٩]+\)?|\s*\|)|(?:ال)?تمرين\s*\(?[0-9٠-٩]+\)?|(?:ال)?تدريب\s*\(?[0-9٠-٩]+\)?|(?:ال)?مسألة\s*\(?[0-9٠-٩]+\)?|#\d+|\[\d+\]|\(\d+\)(?!\s*(?:أوجد|اوجد|احسب|أثبت|اثبت|برهن|تحقق|بين))|\d+[\.\-–]))/i
          : /(?:^|\n)\s*(?:[-•*]\s*)?(?=(?:\*\*)?(?:(?:ال)?سؤال(?:\s+الواجب|\s*\(?[0-9٠-٩]+\)?|\s*\|)|(?:ال)?تمرين\s*\(?[0-9٠-٩]+\)?|(?:ال)?تدريب\s*\(?[0-9٠-٩]+\)?|(?:ال)?مسألة\s*\(?[0-9٠-٩]+\)?|#\d+|\[\d+\]|\d+[\.\-–]))/i;
        chunks = body
          .split(splitRx)
          .map((s) => s.trim())
          .filter((s) => s.length > 10);
      }

      if (chunks.length <= 1 && !hasExplicitQuestionCodes) {
        const alt = body
          .split(/\n\s*(?:[-•*]\s*)?(?=(?:في الشكل المقابل|إذا كان\b))/i)
          .map((s) => s.trim())
          .filter((s) => s.length > 10);
        if (alt.length > 1) chunks = alt;
      }

      return chunks.map((s) => {
        const rawCode = s.match(codeRe)?.[1]?.toLowerCase() ?? s.match(/معرف\s*السؤال\s*:\s*([a-zA-Z]+-\d+-\d+)/i)?.[1]?.toLowerCase();
        const normalizedCode = rawCode
          ? _isDrill
            ? rawCode.replace(/^(?:homework|hw)-/, "practice-")
            : rawCode.replace(/^(?:practice|try|drill)-/, "homework-")
          : undefined;
        const strippedPrompt = cleanStudentFacingMathPromptSSOT(
          s.replace(/`(\[?\s*(?:رسم|نموذج\s*بصري)[^\]`\n]+\]?)`/gi, "$1").replace(/^[:\s]+/, "").replace(QUESTION_PREFIX_RE, "").replace(/^[:\s\-–•*]+/, "").trim()
        );
        const promptText = hasMeaningfulPromptText(strippedPrompt)
          ? strippedPrompt
          : recoverAskedPromptFromFigureTag(s) || strippedPrompt;
        return { rawText: s, promptText, qCode: normalizedCode, kindTag: ideaKind, ideaIndex: idx + 1 };
      });
    };

    const drills = tryMatch?.[1] ? parseSplits(tryMatch[1], /معرف\s*السؤال\s*:\s*((?:try|practice|drill|m|q|s)-\d+-\d+)/i, true) : [];
    const existingDrills = drillsByIdea.get(key) ?? [];
    for (const d of drills) {
      if (d.qCode && drillIndexByIdeaCode.has(d.qCode)) {
        const prevIdx = drillIndexByIdeaCode.get(d.qCode)!;
        if (d.rawText.length > (existingDrills[prevIdx]?.rawText.length ?? 0)) existingDrills[prevIdx] = d;
      } else {
        if (d.qCode) drillIndexByIdeaCode.set(d.qCode, existingDrills.length);
        existingDrills.push(d);
      }
    }
    if (hwBody) {
      for (const hw of parseSplits(hwBody, /معرف\s*السؤال\s*:\s*((?:hw|homework|w)-\d+-\d+)/i, false)) {
        const prefix = hw.promptText.replace(/\s+/g, " ").trim().slice(0, 48);
        if (hw.qCode && hwIndexByCode.has(hw.qCode)) {
          const prevIdx = hwIndexByCode.get(hw.qCode)!;
          if (hw.rawText.length > (allHomework[prevIdx]?.rawText.length ?? 0)) allHomework[prevIdx] = hw;
        } else {
          const dupPrefixIdx = prefix.length >= 24 ? allHomework.findIndex((p) => p.promptText.replace(/\s+/g, " ").trim().slice(0, 48) === prefix) : -1;
          if (dupPrefixIdx !== -1) {
            if (hw.qCode || hw.rawText.length > allHomework[dupPrefixIdx].rawText.length) {
              if (hw.qCode) hwIndexByCode.set(hw.qCode, dupPrefixIdx);
              allHomework[dupPrefixIdx] = hw;
            }
          } else {
            if (hw.qCode) hwIndexByCode.set(hw.qCode, allHomework.length);
            allHomework.push(hw);
          }
        }
      }
    }
    drillsByIdea.set(key, existingDrills);
    drillsByIdea.set(`idx-${idx + 1}`, existingDrills);
  });

  return { drillsByIdea, allHomework };
}
