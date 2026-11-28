/**
 * @file notebooklm-worksheet-parser.ts
 * @description محلل حتمي ذكي لرد NotebookLM الخاص بورقة العمل:
 * يدعم الصيغة الموحدة (حصر الأفكار + جدول القوانين المجمع + أسئلة متتالية موسومة بالفكرة)،
 * ويدعم الصيغة السابقة مؤقتاً للتوافقية، مع محلل احتياطي تلقائي لـ Markdown الحر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 270 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { cleanStudentFacingMathPromptSSOT } from "./notebooklm-citation-latex-sanitizer";
import { detectAndBuildAreaModelSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { isStudentAskedToConstructAreaModel } from "../geometry-engine/arithmetic-area-model/area-model-decomposer-ssot";
import { detectAndBuildPartialQuotientsDivisionSvg } from "../geometry-engine/arithmetic-area-model/partial-quotients-division-svg-builder";
import { type CurriculumStageKind } from "./unsolicited-diagram-guard";
import { resolveWorksheetItemDiagram } from "./notebooklm-worksheet-diagram-matcher";
import { mergeLogicalSolutionSteps } from "./notebooklm-exam-questions-parser";
import {
  parseWorksheetIdeasInventory,
  parseWorksheetLawsTables,
} from "./notebooklm-worksheet-laws-table-parser";
import {
  parseWorksheetQuestionsBlocks,
  type ParsedWorksheetQuestion,
} from "./notebooklm-worksheet-questions-block-parser";
import { parseFreeformMarkdownWorksheet } from "./notebooklm-freeform-worksheet-markdown-parser";

export const MODULE_ID_NOTEBOOKLM_WORKSHEET_PARSER =
  "notebooklm_worksheet_parser" as const;

export interface ParseNotebookLMWorksheetParams {
  readonly rawText: string;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly lessonTitleArabic: string;
  readonly includeAnswerLines?: boolean;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
}

interface ParsedWorksheetCore {
  readonly lessonTitle?: string;
  readonly generalOverview?: string;
  readonly smartRulesCards?: string;
}

interface ParsedConceptExample {
  readonly conceptTitle: string;
  readonly examplePrompt: string;
  readonly diagramDesc?: string;
  readonly quickSolutionSteps: readonly string[];
}

function deriveCleanWorksheetTitle(scopeRaw: string, overview?: string): string {
  const clean = scopeRaw.replace(/\[باستثناء:[^\]]*\]/g, "").trim();
  if (/ضرب.*قسمة|قسمة.*ضرب/i.test(clean) || /ضرب.*قسمة|قسمة.*ضرب/i.test(overview || "")) {
    return "ضرب وقسمة الأعداد والكسور العشرية";
  }
  if (/تشابه/i.test(clean)) return "تشابه المضلعات";
  if (clean.length > 40 && clean.includes("الوحدة")) {
    const uNums = Array.from(clean.matchAll(/الوحدة\s+([0-9٠-٩]+)/g)).map((m) => m[1]);
    if (uNums.length > 1) {
      return `تطبيقات شاملة — الوحدات (${uNums.join("، ")})`;
    }
  }
  return clean.replace(/^ورقة\s*عمل\s*[:\-–]?\s*/i, "").trim();
}

function parseCoreBlock(raw: string): ParsedWorksheetCore {
  const coreMatch = raw.match(/===\s*\[(?:WORKSHEET_CORE|كبسولة_الدرس|لب_الدرس)\]\s*===([\s\S]*?)(?====\s*\[(?:LAWS_TABLE|CONCEPT_EXAMPLE|QUESTION|مثال|سؤال)|$)/i);
  if (!coreMatch) return {};

  const body = coreMatch[1];
  const lessonTitle = body.match(/اسم_الدرس\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const overviewMatch = body.match(/الفكرة_العامة\s*:\s*([\s\S]*?)(?=حصر_الأفكار|القوانين_الذكية|===|$)/i);
  const generalOverview = overviewMatch?.[1]?.trim();

  const rulesMatch = body.match(/القوانين_الذكية\s*:?\s*([\s\S]*?)(?====|$)/i);
  const rulesLines = rulesMatch?.[1]?.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("-") || l.startsWith("•") || l.startsWith("*")) || [];

  const ruleCards: string[] = [];
  for (const line of rulesLines) {
    const cleanLine = line.replace(/^[-•*]\s*/, "");
    const lawName = cleanLine.match(/القانون\s*:\s*([^|]+)/i)?.[1]?.trim();
    const verbal = cleanLine.match(/المقولة_اللفظية\s*:\s*([^|]+)/i)?.[1]?.trim();
    const mathFormula = cleanLine.match(/الصيغة_الرياضية\s*:\s*([^|]+)/i)?.[1]?.trim();
    const tip = cleanLine.match(/سر_الحل\s*:\s*(.+)$/i)?.[1]?.trim();

    const parts: string[] = [];
    if (lawName) parts.push(`📌 ${lawName}: ${verbal || ""}`.trim());
    else if (verbal) parts.push(`📌 قاعدة: ${verbal}`);
    if (mathFormula) parts.push(mathFormula);
    if (tip) parts.push(`⚡ سر الحل: ${tip}`);
    if (parts.length > 0) ruleCards.push(parts.join("\n"));
  }

  return {
    lessonTitle,
    generalOverview,
    smartRulesCards: ruleCards.length > 0 ? ruleCards.join("\n\n---\n\n") : undefined,
  };
}

function parseConceptExamples(raw: string): ParsedConceptExample[] {
  const results: ParsedConceptExample[] = [];
  const splits = raw.split(/===\s*\[(?:CONCEPT_EXAMPLE|مثال_الفكرة|مثال_محلول)\s*:\s*(\d+)\]\s*(?:\|\s*عنوان_الفكرة\s*:\s*([^=]+))?===/i);

  for (let i = 1; i < splits.length; i += 3) {
    const conceptTitle = (splits[i + 1] || `الفكرة ${splits[i]}`).trim();
    const chunk = splits[i + 2] || "";
    const nextBoundary = chunk.search(/===\s*\[/);
    const body = nextBoundary !== -1 ? chunk.slice(0, nextBoundary) : chunk;

    const exMatch = body.match(/المثال\s*:\s*([\s\S]*?)(?=(?:\|?\s*الرسم|\|?\s*الحل_السريع|===|$))/i);
    const prompt = (exMatch?.[1] || body).trim();
    const diagMatch = body.match(/الرسم\s*:\s*`?[ \t]*(\[(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]+\])[ \t]*`?/i);
    const solMatch = body.match(/الحل_السريع\s*:\s*([\s\S]*?)$/i);
    const rawSteps = solMatch?.[1]?.trim() || "";
    const steps = mergeLogicalSolutionSteps(rawSteps);

    if (prompt) {
      results.push({
        conceptTitle,
        examplePrompt: cleanStudentFacingMathPromptSSOT(prompt),
        diagramDesc: diagMatch?.[1],
        quickSolutionSteps: steps,
      });
    }
  }

  return results;
}

function buildQuestionItem(
  q: ParsedWorksheetQuestion,
  idx: number,
  params: ParseNotebookLMWorksheetParams,
  overrides: {
    readonly citationBadgeAr?: string;
    readonly ideaBannerTitleAr?: string;
    readonly conceptExplanationAr?: string;
    readonly framedRuleAr?: string;
    readonly worksheetLawsTables?: PrintableMathQuestionItem["worksheetLawsTables"];
  }
): PrintableMathQuestionItem {
  const { branchId, branchNameAr, lessonTitleArabic, includeAnswerLines } = params;
  const fullPrompt = `${q.promptText} ${q.diagramDesc || ""}`;
  const hasExplicitTag = Boolean(q.diagramDesc?.trim());
  const partialQuotientsSvg =
    hasExplicitTag || /المقابل|المقابلة/i.test(q.promptText)
      ? detectAndBuildPartialQuotientsDivisionSvg(fullPrompt)
      : null;
  const areaModelSvg =
    !partialQuotientsSvg && !isStudentAskedToConstructAreaModel(q.promptText, hasExplicitTag)
      ? (detectAndBuildAreaModelSvg(hasExplicitTag ? q.diagramDesc! : fullPrompt) ??
          (hasExplicitTag ? detectAndBuildAreaModelSvg(fullPrompt) : null))
      : null;
  const arithmeticSvg = partialQuotientsSvg ?? areaModelSvg;
  const diag = !arithmeticSvg
    ? resolveWorksheetItemDiagram({
        promptText: q.promptText,
        diagramDesc: q.diagramDesc,
        branchId,
        gradeId: params.gradeId,
        stage: params.stage,
        lessonTitleArabic,
      })
    : {};
  const isEssay = q.kind === "essay";

  return {
    id: `ws-q-${q.questionNumber || idx + 1}`,
    questionNumber: q.questionNumber || idx + 1,
    kind: q.kind === "mcq" ? "mcq" : "essay_algebra",
    branchBadgeAr: branchNameAr,
    marks: q.marks,
    promptAr: q.promptText,
    mcqChoicesAr: q.choices,
    synthesizedMcqIndices: q.synthesizedMcqIndices,
    correctMcqIndex: q.correctIndex,
    modelAnswerAr: q.rawSolution || q.steps.join(" ⇐ "),
    solutionStepsAr: q.steps,
    citationBadgeAr: overrides.citationBadgeAr,
    studentDrillPromptAr: isEssay && includeAnswerLines ? "مساحة إجابة الطالب:" : undefined,
    rawSvgMarkup: arithmeticSvg ?? undefined,
    geometryFigure: diag.geometryFigure,
    graphSpec: diag.graphSpec,
    ideaBannerTitleAr: overrides.ideaBannerTitleAr,
    conceptExplanationAr: overrides.conceptExplanationAr,
    framedRuleAr: overrides.framedRuleAr,
    worksheetLawsTables: overrides.worksheetLawsTables,
  };
}

export function parseNotebookLMWorksheetResponse(
  params: ParseNotebookLMWorksheetParams
): readonly PrintableMathQuestionItem[] {
  const { rawText, branchId, branchNameAr, lessonTitleArabic } = params;
  if (!rawText || !rawText.trim()) return [];

  const core = parseCoreBlock(rawText);
  const cleanTitle = deriveCleanWorksheetTitle(core.lessonTitle || lessonTitleArabic, core.generalOverview);
  const explanationText = core.generalOverview || undefined;
  const questions = parseWorksheetQuestionsBlocks(rawText);
  const hasUnifiedFormat =
    /===\s*\[LAWS_TABLE/i.test(rawText) || /حصر_الأفكار\s*:/i.test(rawText);

  if (hasUnifiedFormat && questions.length > 0) {
    const ideaTitles = parseWorksheetIdeasInventory(rawText);
    const lawsTables = parseWorksheetLawsTables(rawText, ideaTitles);
    let lastIdea = 1;
    return questions.map((q, idx) => {
      const effectiveIdea = q.ideaNumber ?? lastIdea;
      lastIdea = effectiveIdea;
      return buildQuestionItem(q, idx, params, {
        citationBadgeAr: `الفكرة ${effectiveIdea}`,
        ideaBannerTitleAr: idx === 0 ? `ورقة عمل: ${cleanTitle}` : undefined,
        conceptExplanationAr: idx === 0 ? explanationText : undefined,
        worksheetLawsTables: idx === 0 && lawsTables.length > 0 ? lawsTables : undefined,
      });
    });
  }

  const conceptExamples = parseConceptExamples(rawText);
  const framedRuleText = core.smartRulesCards || undefined;
  const output: PrintableMathQuestionItem[] = [];

  conceptExamples.forEach((ex, idx) => {
    const isFirst = idx === 0;
    const fullPrompt = `${ex.examplePrompt} ${ex.diagramDesc || ""}`;
    const arithmeticSvg =
      detectAndBuildPartialQuotientsDivisionSvg(fullPrompt) ??
      detectAndBuildAreaModelSvg(fullPrompt);
    const diag = !arithmeticSvg
      ? resolveWorksheetItemDiagram({ promptText: ex.examplePrompt, diagramDesc: ex.diagramDesc, branchId, gradeId: params.gradeId, stage: params.stage, lessonTitleArabic })
      : {};

    output.push({
      id: `ws-concept-${idx + 1}`,
      questionNumber: idx + 1,
      kind: "essay_algebra",
      branchBadgeAr: branchNameAr,
      marks: 0,
      promptAr: ex.examplePrompt,
      modelAnswerAr: ex.quickSolutionSteps.join(" ⇐ "),
      solutionStepsAr: ex.quickSolutionSteps,
      citationBadgeAr: `💡 مثال محلول: ${ex.conceptTitle}`,
      isWorkedExample: true,
      rawSvgMarkup: arithmeticSvg ?? undefined,
      geometryFigure: diag.geometryFigure,
      graphSpec: diag.graphSpec,
      ideaBannerTitleAr: isFirst ? cleanTitle : undefined,
      conceptExplanationAr: isFirst ? explanationText : undefined,
      framedRuleAr: isFirst ? framedRuleText : undefined,
    });
  });

  questions.forEach((q, idx) => {
    const isFirstQuestion = conceptExamples.length === 0 && idx === 0;
    output.push(
      buildQuestionItem(q, idx, params, {
        citationBadgeAr: q.ideaNumber ? `الفكرة ${q.ideaNumber}` : undefined,
        ideaBannerTitleAr: isFirstQuestion ? cleanTitle : undefined,
        conceptExplanationAr: isFirstQuestion ? explanationText : undefined,
        framedRuleAr: isFirstQuestion ? framedRuleText : undefined,
      })
    );
  });

  if (output.length === 0) {
    return parseFreeformMarkdownWorksheet(params);
  }

  return output;
}
