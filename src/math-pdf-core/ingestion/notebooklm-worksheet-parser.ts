/**
 * @file notebooklm-worksheet-parser.ts
 * @description محلل حتمي ذكي لرد NotebookLM الخاص بورقة العمل:
 * يستخرج كبسولة الدرس (اسم الدرس، الفكرة العامة، حصر الأفكار)، جدول القوانين الموحد،
 * الأمثلة المحلولة (`=== [EXAMPLE: n] ===`)، ويرسم نماذج مساحة المستطيل والتجزئة كـ Vector SVG نقي،
 * مع أسئلة التدريب المتتالية الموسومة بالفكرة، ومحلل احتياطي تلقائي لـ Markdown/TSV الحر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 205 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { detectAndBuildAreaModelSvg } from "../geometry-engine/arithmetic-area-model/area-model-arithmetic-svg-builder";
import { isStudentAskedToConstructAreaModel } from "../geometry-engine/arithmetic-area-model/area-model-decomposer-ssot";
import { detectAndBuildPartialQuotientsDivisionSvg } from "../geometry-engine/arithmetic-area-model/partial-quotients-division-svg-builder";
import { detectAndBuildFactorTreeSolutionSvg } from "../geometry-engine/elementary-visuals/factor-tree-auto-svg-synthesizer";
import { type CurriculumStageKind } from "./unsolicited-diagram-guard";
import { resolveWorksheetItemDiagram } from "./notebooklm-worksheet-diagram-matcher";
import { healPrintableMathQuestionItem } from "./printable-question-self-healer-ssot";
import {
  parseWorksheetIdeasInventory,
  parseWorksheetLawsTables,
} from "./notebooklm-worksheet-laws-table-parser";
import {
  parseWorksheetQuestionsBlocks,
  parseWorksheetWorkedExamplesBlocks,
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
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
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
  if (clean.length > 68) {
    const firstClause = clean.split(/[،.؛(\n]/)[0]?.trim() || "";
    if (firstClause.length >= 10 && firstClause.length <= 68) {
      return firstClause.replace(/^ورقة\s*عمل\s*[:\-–]?\s*/i, "").trim();
    }
    return `${clean.replace(/^ورقة\s*عمل\s*[:\-–]?\s*/i, "").trim().slice(0, 64).trim()}…`;
  }
  return clean.replace(/^ورقة\s*عمل\s*[:\-–]?\s*/i, "").trim();
}

function parseCoreBlock(raw: string): ParsedWorksheetCore {
  const coreMatch = raw.match(
    /===\s*\[(?:WORKSHEET_CORE|كبسولة_الدرس|لب_الدرس)\]\s*===([\s\S]*?)(?====\s*\[(?:LAWS_TABLE|EXAMPLE|مثال|QUESTION|سؤال)|$)/i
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
    readonly isLawsReferenceDocument?: boolean;
    readonly capsuleBranchBadgeAr?: string;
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
        figureId: `worksheet_struct_fig_${q.isWorkedExample ? "ex_" : ""}${q.questionNumber || idx + 1}`,
        numeralMode: params.numeralMode,
        notationLanguage: params.notationLanguage,
      })
    : {};
  const isWorkedEx = Boolean(q.isWorkedExample);
  const isEssay = q.kind === "essay";
  const factorTreeSolSvg =
    !arithmeticSvg && !diag.rawSvgMarkup && !diag.graphSpec
      ? detectAndBuildFactorTreeSolutionSvg({
          promptText: q.promptText,
          stepsText: q.steps.join(" "),
        })
      : null;

  return healPrintableMathQuestionItem(
    {
      id: isWorkedEx ? `ws-ex-${q.questionNumber || idx + 1}` : `ws-q-${q.questionNumber || idx + 1}`,
      questionNumber: q.questionNumber || idx + 1,
      kind: q.kind === "mcq" ? "mcq" : "essay_algebra",
      branchBadgeAr: isWorkedEx ? "مثال محلول" : branchNameAr,
      marks: q.marks,
      promptAr: q.promptText,
      mcqChoicesAr: q.choices,
      synthesizedMcqIndices: q.synthesizedMcqIndices,
      correctMcqIndex: q.correctIndex,
      modelAnswerAr: q.rawSolution || q.steps.join(" ⇐ "),
      solutionStepsAr: q.steps,
      citationBadgeAr: overrides.citationBadgeAr,
      studentDrillPromptAr: !isWorkedEx && isEssay && includeAnswerLines ? "مساحة إجابة الطالب:" : undefined,
      isWorkedExample: isWorkedEx || undefined,
      answerLinesCount: isWorkedEx ? 0 : undefined,
      rawSvgMarkup: arithmeticSvg ?? diag.rawSvgMarkup ?? undefined,
      solutionRawSvgMarkup: factorTreeSolSvg ?? undefined,
      geometryFigure: diag.geometryFigure,
      graphSpec: diag.graphSpec,
      figureDiagnosticsAr: diag.figureDiagnosticsAr,
      ideaBannerTitleAr: overrides.ideaBannerTitleAr,
      conceptExplanationAr: overrides.conceptExplanationAr,
      worksheetLawsTables: overrides.worksheetLawsTables,
      isLawsReferenceDocument: overrides.isLawsReferenceDocument,
      capsuleBranchBadgeAr: overrides.capsuleBranchBadgeAr,
    },
    fullPrompt
  );
}

export function parseNotebookLMWorksheetResponse(
  params: ParseNotebookLMWorksheetParams
): readonly PrintableMathQuestionItem[] {
  const { rawText, lessonTitleArabic } = params;
  if (!rawText || !rawText.trim()) return [];

  const workedExamples = parseWorksheetWorkedExamplesBlocks(rawText);
  const questions = parseWorksheetQuestionsBlocks(rawText);
  const allBlocks = [...workedExamples, ...questions];
  const core = parseCoreBlock(rawText);
  const cleanTitle = deriveCleanWorksheetTitle(
    core.lessonTitle || lessonTitleArabic,
    core.generalOverview
  );
  const explanationText = core.generalOverview || undefined;
  const ideaTitles = parseWorksheetIdeasInventory(rawText);
  const lawsTables = parseWorksheetLawsTables(rawText, ideaTitles);

  if (allBlocks.length === 0) {
    if (lawsTables.length > 0) {
      const { branchNameAr } = params;
      if (lawsTables.length === 1) {
        const bannerTitle = /^موسوعة\s*القوانين/i.test(cleanTitle)
          ? cleanTitle
          : `موسوعة القوانين: ${cleanTitle}`;
        return [
          {
            id: "ws-laws-only-1",
            questionNumber: 1,
            kind: "essay_algebra",
            branchBadgeAr: branchNameAr,
            marks: 0,
            promptAr: "",
            modelAnswerAr: "",
            answerLinesCount: 0,
            isLawsOnlyAnchor: true,
            ideaBannerTitleAr: bannerTitle,
            conceptExplanationAr: explanationText,
            worksheetLawsTables: [lawsTables[0]],
          },
        ];
      }
      return lawsTables.map((tbl, idx) => ({
        id: `ws-laws-only-${idx + 1}`,
        questionNumber: idx + 1,
        kind: "essay_algebra",
        branchBadgeAr: branchNameAr,
        marks: 0,
        promptAr: "",
        modelAnswerAr: "",
        answerLinesCount: 0,
        isLawsOnlyAnchor: true,
        ideaBannerTitleAr: tbl.titleAr || `الدرس ${idx + 1}`,
        conceptExplanationAr: idx === 0 ? explanationText : undefined,
        worksheetLawsTables: [{ ...tbl, titleAr: undefined }],
      }));
    }
    return parseFreeformMarkdownWorksheet(params);
  }

  const isLawsRefDoc =
    /^موسوعة\s*القوانين/i.test(cleanTitle) ||
    lawsTables.some((t) => t.headerCells.some((h) => /في\s*ماذا\s*يُستخدم|يُستخدم/.test(h)));
  const hasAnyIdeaSignal =
    Object.keys(ideaTitles).length > 0 ||
    lawsTables.length > 0 ||
    allBlocks.some((q) => q.ideaNumber !== undefined);

  let lastIdea = 1;
  return allBlocks.map((q, idx) => {
    const effectiveIdea = q.ideaNumber ?? lastIdea;
    lastIdea = effectiveIdea;
    return buildQuestionItem(q, idx, params, {
      citationBadgeAr: q.isWorkedExample
        ? hasAnyIdeaSignal ? `مثال • الفكرة ${effectiveIdea}` : "مثال محلول"
        : hasAnyIdeaSignal ? `الفكرة ${effectiveIdea}` : undefined,
      ideaBannerTitleAr:
        idx === 0
          ? isLawsRefDoc
            ? /^موسوعة\s*القوانين/i.test(cleanTitle)
              ? cleanTitle
              : `موسوعة القوانين: ${cleanTitle}`
            : `ورقة عمل: ${cleanTitle}`
          : undefined,
      conceptExplanationAr: idx === 0 ? explanationText : undefined,
      worksheetLawsTables: idx === 0 && lawsTables.length > 0 ? lawsTables : undefined,
      isLawsReferenceDocument: idx === 0 && isLawsRefDoc ? true : undefined,
      capsuleBranchBadgeAr: idx === 0 ? params.branchNameAr : undefined,
    });
  });
}
