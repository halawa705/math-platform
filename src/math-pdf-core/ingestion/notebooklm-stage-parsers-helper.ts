/**
 * @file notebooklm-stage-parsers-helper.ts
 * @description محلل وناسج مراحل المذكرة الدراسية بتفنيط حتمي دقيق وفق الهيكل البيداغوجي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { MathBranchId } from "../ssot/math-branches-ssot";
import {
  findStructuredFigureTagSpan,
  stripStructuredFigureTagsFromText,
} from "../structured-figures/structured-figure-json-extractor";
import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import { synthesizeEmptyMcqChoices } from "./mcq-empty-choice-synthesizer";
import { type CurriculumStageKind } from "./unsolicited-diagram-guard";
import {
  mergeLogicalSolutionSteps,
  parseChoicesTupleFromBlock,
  resolveCorrectChoiceIndex,
  stripInlineChoicesFromPromptText,
} from "./notebooklm-exam-questions-parser";
import { cleanExamStudentPromptArabic, extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import { hasTrueSequentialParenthesesNumbering } from "./notebooklm-unnumbered-questions-splitter";
import {
  isBareLessonHeaderLine,
  stripNotebookLMSelfTalkMonologue,
  stripNotebookLMStageEnvelope,
} from "./notebooklm-stage-envelope-cleaner";
import {
  hasMeaningfulPromptText,
  healPrintableMathQuestionItem,
  recoverAskedPromptFromFigureTag,
} from "./printable-question-self-healer-ssot";

export const MODULE_ID_NOTEBOOKLM_STAGE_PARSERS_HELPER = "notebooklm_stage_parsers_helper" as const;

export const IDEA_HEADER_SPLIT_REGEX =
  /(?=(?:^|\n)\s*(?:###?\s*)?الفكرة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|السابعة|الثامنة|التاسعة|العاشرة|الحادية\s*عشر[ةه]|الثانية\s*عشر[ةه]|الثالثة\s*عشر[ةه]|الرابعة\s*عشر[ةه]|الخامسة\s*عشر[ةه]|السادسة\s*عشر[ةه]|السابعة\s*عشر[ةه]|الثامنة\s*عشر[ةه]|التاسعة\s*عشر[ةه]|العشرون|[0-9٠-٩]+))/i;

function cleanBracketedField(val: string): string {
  return val.replace(/\s*---+\s*$/g, "").replace(/^[\s\[*#]+|[\s\]*#]+$/g, "").trim();
}

export function extractConceptAndRule(block: string): { concept: string; rule: string; examplesPart: string } {
  let splitIdx = block.search(/(?=(?:^|\n|\s{2,}|\.\s+)(?:#{1,6}\s*)?(?:\*\*|__)?(?:المثال\s*(?:[0-9٠-٩]+|[أ-ي]+)?|مثال\s*(?:[0-9٠-٩]+|[أ-ي]+|\([0-9٠-٩]+\))?|المثال\s*\||معرف\s*المثال|نص\s*(?:المسألة|المثال))(?:\*\*|__)?(?:\s*[:|]|\s+[0-9٠-٩]|\s*$))/i);
  if (splitIdx === -1) {
    const fb = block.match(/(?:^|\n|\s+)(?:#{1,6}\s*)?(?:\*\*|__)?(?:المثال\s*[0-9٠-٩]+|المثال\s*\||معرف\s*المثال|نص\s*المسألة)/i);
    if (fb?.index !== undefined) splitIdx = fb.index;
  }
  const header = splitIdx !== -1 ? block.slice(0, splitIdx) : block;
  const examplesPart = splitIdx !== -1 ? block.slice(splitIdx) : "";
  const concept = header.match(/(?:\*\*|__)?(?:مفهوم\s*الفكرة|المفهوم_الرياضي|المفهوم\s*الرياضي|الشرح)(?:\*\*|__)?\s*[:：]\s*([\s\S]*?)(?=(?:\n|\s{2,}|\.\s+)(?:\*\*|__)?(?:القاعدة|القانون|صندوق|$))/i);
  const rule = header.match(/(?:\*\*|__)?(?:القاعدة\s*والقانون(?:\s*المعتمد)?|القاعدة\s*الرياضية|القاعدة|القانون_أو_القاعدة|القانون\s*أو\s*القاعدة|صندوق_القاعدة|القانون)(?:\*\*|__)?\s*[:：]\s*([\s\S]*?)(?=(?:\n|\s+)(?:\*\*|__)?(?:المثال|مثال|معرف\s*المثال|نص\s*المسألة)|$)/i);
  return {
    concept: stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(cleanBracketedField(concept?.[1] ?? ""))),
    rule: stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(cleanBracketedField(rule?.[1] ?? ""))),
    examplesPart,
  };
}

const cleanEnvelopeAndSelfTalk = (raw: string) =>
  stripNotebookLMSelfTalkMonologue(stripNotebookLMStageEnvelope(raw));

export function parseStage3SolutionsMap(stage3Cleaned: string): {
  readonly byCode: Map<string, readonly string[]>;
  readonly byIndex: Map<number, readonly string[]>;
} {
  const byCode = new Map<string, readonly string[]>();
  const byIndex = new Map<number, readonly string[]>();
  if (!stage3Cleaned) return { byCode, byIndex };

  const codeSplits = stage3Cleaned.split(/معرف\s*السؤال\s*:\s*((?:practice|homework|drill|try|hw|m|w|q|s)-\d+-\d+)/i);
  for (let i = 1; i < codeSplits.length; i += 2) {
    const rawBody = cleanEnvelopeAndSelfTalk(stripStructuredFigureTagsFromText((codeSplits[i + 1] || "").split(/نموذج إجابة|معرف الفكرة/i)[0] || ""));
    const steps = mergeLogicalSolutionSteps(rawBody.replace(/^\s*(?:خطوات الحل|الناتج النهائي المعتمد|سلم التصحيح)\s*:\s*/gim, ""))
      .filter((l) => !/^درج/i.test(l) && !isBareLessonHeaderLine(l));
    if (steps.length > 0) byCode.set(codeSplits[i].trim().toLowerCase(), steps);
  }

  const numSplits = stage3Cleaned.split(/(?:===\s*\[(?:SOLUTION|حل|QUESTION)\s*:\s*(\d+)\][^\n]*===|(?:#{1,6}\s+|[-•*]\s+)?حل\s+(?:السؤال|المسألة|التمرين)\s*(?:#?\[?(\d+)\]?)?\s*:)/i);
  let seq = 1;
  for (let i = 1; i < numSplits.length; i += 3) {
    const qNum = Number(numSplits[i] || numSplits[i + 1]) || seq++;
    const rawSolutionBody = cleanEnvelopeAndSelfTalk(stripStructuredFigureTagsFromText(numSplits[i + 2] || ""));
    const steps = mergeLogicalSolutionSteps(rawSolutionBody.replace(/^(?:#{1,6}\s*|[-•*]\s*)?(?:خطوات[_\s]الحل|الإجابة[_\s]الصحيحة|الناتج[_\s]النهائي)\s*:\s*/gim, ""))
      .filter((l) => !isBareLessonHeaderLine(l));
    if (steps.length > 0) byIndex.set(qNum, steps);
  }
  return { byCode, byIndex };
}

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

  const firstIdeaIdx = s2Raw.search(IDEA_HEADER_SPLIT_REGEX);
  const ideaBlocks = (firstIdeaIdx !== -1 ? s2Raw.slice(firstIdeaIdx) : s2Raw).split(IDEA_HEADER_SPLIT_REGEX).filter((b) => b.length > 20);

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
    if (hwBody) allHomework.push(...parseSplits(hwBody, /معرف\s*السؤال\s*:\s*((?:hw|homework|w)-\d+-\d+)/i, false));
    drillsByIdea.set(key, drills);
    drillsByIdea.set(`idx-${idx + 1}`, drills);
  });

  return { drillsByIdea, allHomework };
}

export function parseSolvedExamplesFromSection(
  examplesSection: string,
  ideaTitle: string,
  concept: string
): Array<{
  promptAr: string;
  steps: string[];
  rawFinal: string;
  geometryRaw?: string;
  solutionGeometryRaw?: string;
  mcqChoicesAr?: readonly [string, string, string, string];
  synthesizedMcqIndices?: readonly number[];
}> {
  const cleanSection = examplesSection.split(/(?:^|\n)\s*نهاية\s*الفكرة/i)[0] || "";
  const exSplits = cleanSection
    .split(/(?=(?:^|\n|\s{2,}|\.\s+)(?:#{1,6}\s*)?(?:\*\*|__)?(?:المثال\s*(?:الأول|الاول|الثاني|الثالث|الرابع|الخامس|[0-9٠-٩]+)?|مثال\s*(?:[0-9٠-٩]+|[أ-ي]+|\([0-9٠-٩]+\))|المثال\s*\||معرف\s*المثال|المثال-[0-9٠-٩]+-[0-9٠-٩]+)(?:\*\*|__)?(?:\s*[:|]|\s+[0-9٠-٩]|\s*\||\s*$))/i)
    .filter((b) => /(?:المثال|مثال|نص\s*المسألة|خطوات\s*الحل|الحل)/i.test(b));

  return (exSplits.length > 0 ? exSplits : [cleanSection]).map((exBody) => {
    const promptMatch = exBody.match(/(?:\*\*|__)?(?:نص\s*المسألة|نص\s*المثال|المسألة)(?:\*\*|__)?\s*[:：]\s*([\s\S]*?)(?=(?:^|\n)\s*(?:[-•*]\s*)?(?:\*\*|__)?(?:خطوات\s*الحل|خطوات_الحل|الحل\s*[:：]|البرهان(?:\s*والخطوات)?\s*[:：]|الخطوة\s*[0-9٠-٩:]|الناتج\s*النهائي|المثال|$))/i);
    const rawProblem = promptMatch?.[1] ||
      exBody.split(/(?=(?:^|\n)\s*(?:[-•*]\s*)?(?:\*\*|__)?(?:خطوات\s*الحل|خطوات_الحل|الحل\s*[:：]|البرهان(?:\s*والخطوات)?\s*[:：]|الخطوة\s*[0-9٠-٩:]))/i)[0]?.trim() || concept || ideaTitle;
    const baseProblem = rawProblem
      .replace(/^(?:#{1,6}\s*)?(?:\*\*|__)?(?:المثال\s*\S+|مثال\s*\S+)(?:\*\*|__)?\s*|^(?:\|\s*)?معرف\s*المثال\s*:\s*\S+\s*|^(?:\*\*|__)?(?:نص\s*المسألة|نص\s*المثال|المسألة)(?:\*\*|__)?\s*[:：]\s*/gi, "")
      .split(/(?=(?:المثال|مثال|معرف\s*المثال))/i)[0].trim();
    const rawCleanedProblem = cleanStudentFacingMathPromptSSOT(baseProblem);
    const cleanProblem = hasMeaningfulPromptText(rawCleanedProblem)
      ? rawCleanedProblem
      : recoverAskedPromptFromFigureTag(baseProblem) || rawCleanedProblem;
    const rawExampleChoices = parseChoicesTupleFromBlock(cleanProblem);
    const finalPrompt = rawExampleChoices ? stripInlineChoicesFromPromptText(cleanProblem) : cleanProblem;
    const stepsMatch = exBody.match(/(?:^|\n)\s*(?:[-•*]\s*)?(?:\*\*|__)?(?:خطوات\s*الحل(?:\s*والشرح(?:\s*بالتفصيل)?)?|خطوات_الحل|الحل(?:\s*بالتفصيل)?(?:\*\*|__)?\s*[:：]|البرهان(?:\s*والخطوات)?(?:\*\*|__)?\s*[:：])(?:\*\*|__)?\s*[:：]?\s*([\s\S]*?)(?=(?:^|\n)\s*(?:[-•*]\s*)?(?:\*\*|__)?(?:الناتج\s*النهائي|الإجابة\s*النهائية|نهاية\s*الفكرة|نهاية\s*المثال|المثال|الفكرة|$))/i);
    const rawFinalMatch = exBody.match(/(?:\*\*|__)?(?:الناتج\s*النهائي(?:\s*المعتمد)?|الإجابة\s*النهائية)(?:\*\*|__)?\s*[:：]\s*([\s\S]*?)(?=(?:^|\n)\s*(?:#{1,6}\s*)?(?:\*\*|__)?(?:نهاية\s*الفكرة|نهاية\s*المثال|المثال\s*(?:[0-9٠-٩]+|الأول|الثاني|الثالث|الرابع|الخامس)|الفكرة\s+|---)|$)/i);
    const rawFinal = cleanEnvelopeAndSelfTalk(
      (rawFinalMatch?.[1] || "")
        .split(/\r?\n/)
        .map((l) => l.replace(/^\*\*|\*\*$/g, "").trim())
        .filter((l) => l.length > 0 && !/^`?\[\s*شكل\s*:/i.test(l) && !isBareLessonHeaderLine(l))
        .join("\n")
        .trim()
    );
    const stepsBoundaryIdx = exBody.search(/(?:\n|\s+)(?:[-•*]\s*)?(?:\*\*|__)?(?:خطوات\s*الحل|خطوات_الحل|الحل(?:\s*بالتفصيل)?\s*[:：]|البرهان(?:\s*والخطوات)?\s*[:：])/i);
    const stepsSearchArea = stepsMatch?.[1] ? "" : stepsBoundaryIdx !== -1 ? exBody.slice(stepsBoundaryIdx) : exBody.slice(rawProblem.length);
    const fallbackStepsLines = !stepsMatch?.[1]
      ? stepsSearchArea.split(/\r?\n/).filter((line) => /^\s*(?:\d+[.\-–)]|\([0-9٠-٩]+\)|(?:الخطوة|خطوة)\s*\S+)\s+/.test(line)).join("\n")
      : "";
    const cleanedStepsSource = cleanEnvelopeAndSelfTalk(
      stripStructuredFigureTagsFromText(stepsMatch?.[1] || fallbackStepsLines).replace(/\[\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]*\]/gi, "")
    );
    const steps = mergeLogicalSolutionSteps(cleanedStepsSource).filter(
      (l) => !isBareLessonHeaderLine(l) &&
        !/^(?:معرف\s*المثال|معرف\s*الفكرة|نص\s*المسألة|نوع\s*المسألة|المثال\s*\d+|مثال\s*\d+|الفكرة\s*\S+|\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني)|شكل|نموذج\s*بصري))/i.test(l) &&
        !/example-\d+-\d+/i.test(l) && !/(?:مفهوم\s*الفكرة|القاعدة\s*الرياضية|حاول\s*بنفسك|الواجب\s*المنزلي)/i.test(l)
    );
    if (rawFinal && !steps.some((s) => s.includes(rawFinal))) steps.push(`الناتج النهائي: ${rawFinal}`);
    const synthExample = rawExampleChoices ? synthesizeEmptyMcqChoices({ choices: rawExampleChoices, solutionText: `${rawFinal} ${steps.join(" ")}` }) : undefined;
    const structuredProblemTag = findStructuredFigureTagSpan(rawProblem)?.rawTag;
    const problemGeoMatch = rawProblem.match(/\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:\s*([^\]\n]+)\]/i);
    const stepsAreaRaw = `${stepsMatch?.[1] || fallbackStepsLines || ""}\n${rawFinalMatch?.[1] || ""}`;
    const structuredSolutionTag = findStructuredFigureTagSpan(stepsAreaRaw)?.rawTag;
    const solutionGeoMatch = stepsAreaRaw.match(/\[?\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:\s*([^\]\n]+)\]/i);
    return {
      promptAr: finalPrompt || ideaTitle,
      steps,
      rawFinal,
      geometryRaw: structuredProblemTag || problemGeoMatch?.[1],
      solutionGeometryRaw: structuredSolutionTag || solutionGeoMatch?.[1],
      mcqChoicesAr: synthExample?.choices,
      synthesizedMcqIndices: synthExample && synthExample.synthesizedIndices.length > 0 ? synthExample.synthesizedIndices : undefined,
    };
  });
}

export function buildStage2PrintableItem(params: {
  readonly id: string;
  readonly questionNumber: number;
  readonly block: ExtractedQuestionBlock;
  readonly branchNameAr: string;
  readonly branchId?: MathBranchId;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
  readonly lessonTitleArabic?: string;
  readonly defaultPrompt: string;
  readonly defaultAnswer: string;
  readonly bannerTitleAr?: string;
  readonly solutionsMap: { readonly byCode: Map<string, readonly string[]>; readonly byIndex: Map<number, readonly string[]> };
}): PrintableMathQuestionItem {
  const isExplicitDrillNonMcq = params.id.includes("-drill-") && !/\[اختر\]|اختر\s+الإجابة/i.test(params.block.rawText);
  const rawChoices = parseChoicesTupleFromBlock(params.block.promptText, isExplicitDrillNonMcq ? "مقالي" : params.block.kindTag);
  const rawPrompt = rawChoices ? stripInlineChoicesFromPromptText(params.block.promptText) : params.block.promptText;
  const isMcq = (params.block.rawText || "").includes("اختر") || (params.block.kindTag || "").includes("اختر") || rawChoices !== undefined;
  const altCode = params.block.qCode
    ? params.block.qCode.startsWith("homework-") ? params.block.qCode.replace(/^homework-/, "practice-") : params.block.qCode.replace(/^practice-/, "homework-")
    : undefined;
  const matchedSteps = (params.block.qCode ? params.solutionsMap.byCode.get(params.block.qCode) : undefined) || (altCode ? params.solutionsMap.byCode.get(altCode) : undefined) || params.solutionsMap.byIndex.get(params.questionNumber);
  const synthResult = rawChoices ? synthesizeEmptyMcqChoices({ choices: rawChoices, solutionText: matchedSteps?.join(" ") }) : undefined;
  const mcqChoices = synthResult?.choices;
  const synthesizedMcqIndices = synthResult && synthResult.synthesizedIndices.length > 0 ? synthResult.synthesizedIndices : undefined;
  const diag = extractExamQuestionDiagrams({
    block: params.block.rawText,
    basePrompt: rawPrompt,
    rawDrawing: "",
    branchId: params.branchId ?? "plane_geometry",
    lessonId: params.id,
    lessonTitleArabic: params.lessonTitleArabic ?? "",
    orderNumber: params.questionNumber,
    gradeId: params.gradeId,
    stage: params.stage,
  });
  const hasDiagram = Boolean(diag.attachedGeometryFigure || diag.graphSpec || diag.rawSvgMarkup);
  const cleanedPrompt = cleanExamStudentPromptArabic(rawPrompt, hasDiagram);
  const resolvedPrompt = hasMeaningfulPromptText(cleanedPrompt)
    ? cleanedPrompt
    : recoverAskedPromptFromFigureTag(params.block.rawText) || params.defaultPrompt;

  return healPrintableMathQuestionItem(
    {
      id: params.id,
      questionNumber: params.questionNumber,
      kind: isMcq ? "mcq" : diag.attachedGeometryFigure || diag.graphSpec ? "essay_geometry" : "essay_algebra",
      branchBadgeAr: params.branchNameAr,
      marks: isMcq ? 1 : 2,
      promptAr: resolvedPrompt,
      mcqChoicesAr: mcqChoices,
      synthesizedMcqIndices,
      correctMcqIndex: resolveCorrectChoiceIndex(matchedSteps?.[matchedSteps.length - 1] || "", mcqChoices),
      modelAnswerAr: matchedSteps ? matchedSteps.join(" ⇐ ") : params.defaultAnswer,
      solutionStepsAr: matchedSteps,
      geometryFigure: diag.attachedGeometryFigure,
      graphSpec: diag.graphSpec,
      rawSvgMarkup: diag.rawSvgMarkup,
      figureDiagnosticsAr: diag.figureDiagnosticsAr,
      partialStatsFigureSpec: diag.partialStatsSpec,
      ideaBannerTitleAr: params.bannerTitleAr,
      ideaIndex: params.block.ideaIndex,
    },
    params.block.rawText
  );
}
