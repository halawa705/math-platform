/**
 * @file notebooklm-worksheet-parser.ts
 * @description محلل حتمي ذكي لرد NotebookLM الخاص بورقة العمل:
 * يستخرج كبسولة الدرس (اسم الدرس، الفكرة العامة، حصر الأفكار)، جدول القوانين الموحد،
 * ويرسم نماذج مساحة المستطيل والتجزئة كـ Vector SVG نقي، مع أسئلة التدريب المتتالية الموسومة بالفكرة،
 * ومحلل احتياطي تلقائي لـ Markdown الحر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 170 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { detectAndBuildAreaModelSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { isStudentAskedToConstructAreaModel } from "../geometry-engine/arithmetic-area-model/area-model-decomposer-ssot";
import { detectAndBuildPartialQuotientsDivisionSvg } from "../geometry-engine/arithmetic-area-model/partial-quotients-division-svg-builder";
import { type CurriculumStageKind } from "./unsolicited-diagram-guard";
import { resolveWorksheetItemDiagram } from "./notebooklm-worksheet-diagram-matcher";
import { healPrintableMathQuestionItem } from "./printable-question-self-healer-ssot";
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
}

function deriveCleanWorksheetTitle(scopeRaw: string, overview?: string): string {
  const lessonsInBracket = scopeRaw.match(/\[دروس:\s*([^\]]+)\]/);
  if (lessonsInBracket?.[1] && !/الوحدات|شاملة/.test(scopeRaw)) {
    return lessonsInBracket[1].trim();
  }
  const clean = scopeRaw.replace(/\[باستثناء:[^\]]*\]/g, "").replace(/\[دروس:[^\]]*\]/g, "").trim();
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
  const coreMatch = raw.match(
    /===\s*\[(?:WORKSHEET_CORE|كبسولة_الدرس|لب_الدرس)\]\s*===([\s\S]*?)(?====\s*\[(?:LAWS_TABLE|QUESTION|سؤال)|$)/i
  );
  if (!coreMatch) return {};

  const body = coreMatch[1];
  const lessonTitle = body.match(/اسم_الدرس\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const overviewMatch = body.match(/الفكرة_العامة\s*:\s*([\s\S]*?)(?=حصر_الأفكار|===|$)/i);
  const generalOverview = overviewMatch?.[1]?.trim();

  return { lessonTitle, generalOverview };
}

function buildQuestionItem(
  q: ParsedWorksheetQuestion,
  idx: number,
  params: ParseNotebookLMWorksheetParams,
  overrides: {
    readonly citationBadgeAr?: string;
    readonly ideaBannerTitleAr?: string;
    readonly conceptExplanationAr?: string;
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

  return healPrintableMathQuestionItem(
    {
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
      rawSvgMarkup: arithmeticSvg ?? diag.rawSvgMarkup ?? undefined,
      geometryFigure: diag.geometryFigure,
      graphSpec: diag.graphSpec,
      figureDiagnosticsAr: diag.figureDiagnosticsAr,
      ideaBannerTitleAr: overrides.ideaBannerTitleAr,
      conceptExplanationAr: overrides.conceptExplanationAr,
      worksheetLawsTables: overrides.worksheetLawsTables,
    },
    fullPrompt
  );
}

export function parseNotebookLMWorksheetResponse(
  params: ParseNotebookLMWorksheetParams
): readonly PrintableMathQuestionItem[] {
  const { rawText, lessonTitleArabic } = params;
  if (!rawText || !rawText.trim()) return [];

  const questions = parseWorksheetQuestionsBlocks(rawText);
  if (questions.length === 0) {
    return parseFreeformMarkdownWorksheet(params);
  }

  const core = parseCoreBlock(rawText);
  const cleanTitle = deriveCleanWorksheetTitle(
    core.lessonTitle || lessonTitleArabic,
    core.generalOverview
  );
  const explanationText = core.generalOverview || undefined;
  const ideaTitles = parseWorksheetIdeasInventory(rawText);
  const lawsTables = parseWorksheetLawsTables(rawText, ideaTitles);
  const hasAnyIdeaSignal =
    Object.keys(ideaTitles).length > 0 ||
    lawsTables.length > 0 ||
    questions.some((q) => q.ideaNumber !== undefined);

  let lastIdea = 1;
  return questions.map((q, idx) => {
    const effectiveIdea = q.ideaNumber ?? lastIdea;
    lastIdea = effectiveIdea;
    return buildQuestionItem(q, idx, params, {
      citationBadgeAr: hasAnyIdeaSignal ? `الفكرة ${effectiveIdea}` : undefined,
      ideaBannerTitleAr: idx === 0 ? `ورقة عمل: ${cleanTitle}` : undefined,
      conceptExplanationAr: idx === 0 ? explanationText : undefined,
      worksheetLawsTables: idx === 0 && lawsTables.length > 0 ? lawsTables : undefined,
    });
  });
}
