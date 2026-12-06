/**
 * @file notebooklm-booklet-stages-merger.ts
 * @description دامج ومحلل ردود المراحل الثلاث للمذكرة الدراسية بتفنيط صارم يمنع تسرب الأفكار أو دمج الأمثلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import type { CurriculumStageKind } from "./unsolicited-diagram-guard";
import { cleanExamStudentPromptArabic, extractExamQuestionDiagrams } from "./exam-question-diagram-extractor";
import { healPrintableMathQuestionItem } from "./printable-question-self-healer-ssot";
import { convertQuestionAssessmentIRToPrintableItem, type PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { sanitizeNotebookLMCitationsAndLatex } from "./notebooklm-citation-latex-sanitizer";
import { parseNotebookLMExamQuestionsToIR, resolveCorrectChoiceIndex } from "./notebooklm-exam-questions-parser";
import {
  IDEA_HEADER_SPLIT_REGEX,
  buildStage2PrintableItem,
  extractConceptAndRule,
  parseSolvedExamplesFromSection,
  parseStage2ByIdeas,
  parseStage3SolutionsMap,
} from "./notebooklm-stage-parsers-helper";
import { matchAndRenderStatisticsFigure } from "../statistics-engine/statistics-orchestrator";
import { recoverStrippedStatsFigureFromContext } from "../statistics-engine/statistics-chart-table-value-recovery";
import { resolveStructuredFigureFromInput } from "../structured-figures/structured-figure-registry-orchestrator";
import { buildStructuredStatisticsFigure } from "../structured-figures/structured-statistics-figure-builder";

export const MODULE_ID_NOTEBOOKLM_BOOKLET_STAGES_MERGER = "notebooklm_booklet_stages_merger" as const;

export function mergeBookletThreeStagesRepliesToPrintableItems(params: {
  readonly stage1Raw: string;
  readonly stage2Raw?: string;
  readonly stage3Raw?: string;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly unitId: string;
  readonly lessonId: string;
  readonly lessonTitleArabic: string;
  readonly gradeId?: string;
  readonly stage?: CurriculumStageKind;
}): readonly PrintableMathQuestionItem[] {
  let rawS1 = params.stage1Raw || "";
  let rawS2 = params.stage2Raw || "";
  if (!rawS2) {
    const s2MarkerMatch =
      rawS1.match(/(?:^|\n)\s*(?:##?\s*)?(?:مذكرة\s*الطالب|تمارين\s*وواجبات\s*بدون\s*حلول)/i) ??
      rawS1.match(/(?:^|\n)\s*(?=(?:###?\s*)?الفكرة\s+(?:الأولى|الاولى|1|١)[^\n]*\n\s*(?:أولاً\s*:\s*)?(?:تمارين\s*)?\(?حاول\s*بنفسك\)?)/i);
    if (s2MarkerMatch?.index !== undefined) {
      rawS2 = rawS1.slice(s2MarkerMatch.index);
      rawS1 = rawS1.slice(0, s2MarkerMatch.index);
    }
  }

  const cleanS1 = sanitizeNotebookLMCitationsAndLatex(rawS1).cleanedText;
  const cleanS2 = sanitizeNotebookLMCitationsAndLatex(rawS2).cleanedText;
  const cleanS3 = sanitizeNotebookLMCitationsAndLatex(params.stage3Raw || "").cleanedText;
  const solutionsMap = parseStage3SolutionsMap(cleanS3);
  const { drillsByIdea, allHomework } = parseStage2ByIdeas(cleanS2);
  const resultItems: PrintableMathQuestionItem[] = [];
  let exampleCounter = 0;
  let drillCounter = 0;

  if (cleanS1) {
    const cleanBlocksText = cleanS1.replace(/(?:^|\n)\s*نهاية\s*الفكرة[^\n]*/gi, "").replace(/(?:^|\n)\s*(?:---|___|\*\*\*)\s*(?=\n|$)/g, "\n\n");
    const firstIdeaIdx = cleanBlocksText.search(IDEA_HEADER_SPLIT_REGEX);
    const rawBlocks = (firstIdeaIdx !== -1 ? cleanBlocksText.slice(firstIdeaIdx) : cleanBlocksText)
      .split(IDEA_HEADER_SPLIT_REGEX)
      .map((b) => b.trim())
      .filter((b) => b.length > 20);

    const mergedBlocks: string[] = [];
    rawBlocks.forEach((block) => {
      const ideaTitle = block.match(/(?:###?\s*)?الفكرة\s+([^:\n|]+)/i)?.[1]?.trim() || "";
      const lastBlock = mergedBlocks[mergedBlocks.length - 1];
      const lastIdeaTitle = lastBlock?.match(/(?:###?\s*)?الفكرة\s+([^:\n|]+)/i)?.[1]?.trim() || "";
      if (lastBlock && ideaTitle && ideaTitle === lastIdeaTitle) {
        mergedBlocks[mergedBlocks.length - 1] = `${lastBlock}\n\n${block}`;
      } else {
        mergedBlocks.push(block);
      }
    });

    mergedBlocks.forEach((block, ideaIdx) => {
      const titleMatch = block.match(/(?:###?\s*)?الفكرة\s+([^:\n|]+)(?:[:|]\s*([^\n|]+))?/i);
      const ideaNumAr = titleMatch?.[1]?.trim() || `${ideaIdx + 1}`;
      const ideaNameAr = (titleMatch?.[2] || "").replace(/^\[|\]$/g, "").trim();
      const fullTitle = `الفكرة ${ideaNumAr}${ideaNameAr ? `: ${ideaNameAr}` : ""}`;
      const ideaKey = block.match(/معرف\s*الفكرة\s*:\s*(idea-\d+)/i)?.[1]?.toLowerCase() || `idea-${ideaIdx + 1}`;

      const { concept, rule, examplesPart } = extractConceptAndRule(block);
      const examples = parseSolvedExamplesFromSection(examplesPart, fullTitle, concept);
      if (!concept && !rule && examples.every((e) => e.promptAr === fullTitle || e.steps.length === 0)) return;

      examples.forEach((ex, exIdx) => {
        const diag = extractExamQuestionDiagrams({
          block: ex.geometryRaw
            ? (/^`?\[\s*شكل\s*:/i.test(ex.geometryRaw.trim()) ? `${ex.promptAr} ${ex.geometryRaw}` : `${ex.promptAr} [نموذج بصري: ${ex.geometryRaw}]`)
            : ex.promptAr,
          basePrompt: ex.promptAr,
          rawDrawing: ex.geometryRaw || "",
          branchId: params.branchId,
          lessonId: `${params.lessonId}_ex_${ideaIdx + 1}`,
          lessonTitleArabic: params.lessonTitleArabic,
          orderNumber: exIdx + 1,
          gradeId: params.gradeId,
          stage: params.stage,
          isWorkedExample: true,
        });
        let geoMatch = diag.attachedGeometryFigure;
        const graphSpec = diag.graphSpec;
        let exRawSvgMarkup = diag.rawSvgMarkup;
        let exDiagnosticsAr = diag.figureDiagnosticsAr;
        let exPartialStatsSpec = diag.partialStatsSpec;
        if (!exRawSvgMarkup && !geoMatch && ex.geometryRaw && /`?\[\s*شكل\s*:/i.test(ex.geometryRaw)) {
          const exStruct = resolveStructuredFigureFromInput({
            rawText: ex.geometryRaw,
            figureId: `struct_${params.lessonId}_ex_${ideaIdx + 1}_${exIdx + 1}`,
            contextPromptArabic: ex.promptAr,
          });
          if (exStruct.partialStatsSpec) {
            exPartialStatsSpec = exStruct.partialStatsSpec;
            const recoveredSpec = recoverStrippedStatsFigureFromContext(
              exStruct.partialStatsSpec,
              [ex.promptAr, ...ex.steps, ex.rawFinal]
            );
            if (recoveredSpec) {
              const recoveredFig = buildStructuredStatisticsFigure(
                recoveredSpec,
                `struct_rec_${ideaIdx + 1}_${exIdx + 1}`,
                "english",
                "western"
              );
              if (recoveredFig?.rawSvgMarkup) {
                geoMatch = recoveredFig;
                exRawSvgMarkup = recoveredFig.rawSvgMarkup;
                exDiagnosticsAr = undefined;
                exPartialStatsSpec = undefined;
              }
            }
          }
        }
        const hasExDiagram = Boolean(geoMatch || graphSpec || exRawSvgMarkup);
        const cleanedExPrompt = cleanExamStudentPromptArabic(ex.promptAr, hasExDiagram);
        const isStructuredJsonRaw = /`?\[\s*شكل\s*:|"template"\s*:/i.test(ex.geometryRaw || "");
        const readableFallbackGeo = isStructuredJsonRaw
          ? ""
          : (ex.geometryRaw || "")
              .replace(/(?:^|[؛;\s])نوع\s*=\s*[^؛;\n]+/gi, "")
              .replace(/[؛;]\s*/g, "، ")
              .replace(/^[،,\s]+/, "")
              .trim();
        const safePromptAr =
          !hasExDiagram && readableFallbackGeo && !cleanedExPrompt.includes(readableFallbackGeo.slice(0, 12))
            ? `${cleanedExPrompt} (${readableFallbackGeo})`
            : cleanedExPrompt;

        let solutionRawSvgMarkup: string | undefined;
        if (ex.solutionGeometryRaw) {
          if (/`?\[\s*شكل\s*:/i.test(ex.solutionGeometryRaw)) {
            const solStruct = resolveStructuredFigureFromInput({
              rawText: ex.solutionGeometryRaw,
              figureId: `stats_sol_${ideaIdx + 1}_${exIdx + 1}`,
              contextPromptArabic: [ex.promptAr, ...ex.steps].join(" "),
            });
            if (solStruct.rawSvgMarkup || solStruct.figure?.rawSvgMarkup) {
              solutionRawSvgMarkup = solStruct.rawSvgMarkup || solStruct.figure?.rawSvgMarkup;
            } else if (solStruct.partialStatsSpec) {
              const recSol = recoverStrippedStatsFigureFromContext(
                solStruct.partialStatsSpec,
                [ex.promptAr, ...ex.steps, ex.rawFinal]
              );
              if (recSol) {
                solutionRawSvgMarkup = buildStructuredStatisticsFigure(
                  recSol,
                  `stats_sol_rec_${ideaIdx + 1}_${exIdx + 1}`,
                  "english",
                  "western"
                )?.rawSvgMarkup;
              }
            }
          }
          if (!solutionRawSvgMarkup) {
            solutionRawSvgMarkup = matchAndRenderStatisticsFigure(
              `${ex.promptAr} ${ex.solutionGeometryRaw}`,
              `stats_sol_${ideaIdx + 1}_${exIdx + 1}`
            )?.rawSvgMarkup;
          }
        }
        resultItems.push(
          healPrintableMathQuestionItem({
            id: `booklet-s1-example-${ideaIdx + 1}-${exIdx + 1}`,
            questionNumber: ++exampleCounter,
            ideaIndex: ideaIdx + 1,
            kind: ex.mcqChoicesAr ? "mcq" : geoMatch || graphSpec ? "essay_geometry" : "essay_algebra",
            branchBadgeAr: params.branchNameAr,
            marks: 2,
            isWorkedExample: true,
            promptAr: safePromptAr,
            mcqChoicesAr: ex.mcqChoicesAr,
            synthesizedMcqIndices: ex.synthesizedMcqIndices,
            correctMcqIndex: resolveCorrectChoiceIndex(ex.rawFinal || ex.steps.join(" "), ex.mcqChoicesAr),
            modelAnswerAr: ex.steps.join(" ⇐ ") || ex.rawFinal || "تطبيق مباشر",
            solutionStepsAr: ex.steps.length > 0 ? ex.steps : undefined,
            geometryFigure: geoMatch,
            graphSpec,
            rawSvgMarkup: exRawSvgMarkup,
            solutionRawSvgMarkup,
            figureDiagnosticsAr: exDiagnosticsAr,
            partialStatsFigureSpec: exPartialStatsSpec,
            ideaBannerTitleAr: exIdx === 0 ? fullTitle : undefined,
            conceptExplanationAr: exIdx === 0 ? concept : undefined,
            framedRuleAr: exIdx === 0 ? rule : undefined,
          })
        );
      });

      const matchingDrills = drillsByIdea.get(ideaKey) || drillsByIdea.get(`idx-${ideaIdx + 1}`) || [];
      matchingDrills.forEach((drill, dIdx) => {
        resultItems.push(
          buildStage2PrintableItem({
            id: `booklet-s1-drill-${ideaIdx + 1}-${dIdx + 1}`,
            questionNumber: ++drillCounter,
            block: { ...drill, ideaIndex: ideaIdx + 1 },
            branchNameAr: params.branchNameAr,
            branchId: params.branchId,
            gradeId: params.gradeId,
            stage: params.stage,
            lessonTitleArabic: params.lessonTitleArabic,
            defaultPrompt: `تمرين حاول بنفسك (${dIdx + 1})`,
            defaultAnswer: "حل الطالب كتطبيق مباشر على الفكرة",
            solutionsMap,
          })
        );
      });
    });

    if (resultItems.length === 0) {
      const fallbackQs = parseNotebookLMExamQuestionsToIR({
        rawText: cleanS1,
        branchId: params.branchId,
        unitId: params.unitId,
        lessonId: params.lessonId,
        lessonTitleArabic: params.lessonTitleArabic,
        gradeId: params.gradeId,
        stage: params.stage,
      });
      fallbackQs.forEach((q, idx) => {
        const item = convertQuestionAssessmentIRToPrintableItem(q, params.branchNameAr);
        resultItems.push({
          ...item,
          questionNumber: resultItems.length + 1,
          ideaIndex: 1,
          ideaBannerTitleAr: idx === 0 ? `أولاً: شرح الأفكار والأمثلة المحلولة — ${params.lessonTitleArabic}` : undefined,
        });
      });
    }
  } else if (drillsByIdea.size > 0) {
    let seenIdx = 0;
    for (const [key, drills] of drillsByIdea.entries()) {
      if (!key.startsWith("idea-")) continue;
      seenIdx += 1;
      drills.forEach((drill, dIdx) => {
        resultItems.push(
          buildStage2PrintableItem({
            id: `booklet-s2-only-drill-${seenIdx}-${dIdx + 1}`,
            questionNumber: ++drillCounter,
            block: { ...drill, ideaIndex: seenIdx },
            branchNameAr: params.branchNameAr,
            branchId: params.branchId,
            gradeId: params.gradeId,
            stage: params.stage,
            lessonTitleArabic: params.lessonTitleArabic,
            defaultPrompt: `تمرين حاول بنفسك (${dIdx + 1})`,
            defaultAnswer: "حل الطالب كتطبيق مباشر على الفكرة",
            bannerTitleAr: dIdx === 0 ? `الفكرة (${seenIdx}) — تمارين حاول بنفسك` : undefined,
            solutionsMap,
          })
        );
      });
    }
  }

  allHomework.forEach((hw, hIdx) => {
    resultItems.push(
      buildStage2PrintableItem({
        id: `booklet-s2-hw-${hIdx + 1}`,
        questionNumber: hIdx + 1,
        block: hw,
        branchNameAr: params.branchNameAr,
        branchId: params.branchId,
        gradeId: params.gradeId,
        stage: params.stage,
        lessonTitleArabic: params.lessonTitleArabic,
        defaultPrompt: `سؤال واجب (${hIdx + 1})`,
        defaultAnswer: "واجب منزلي للتقييم والتصحيح",
        bannerTitleAr: hIdx === 0 ? "📚 تمارين الواجب المنزلي الشاملة على الدرس" : undefined,
        solutionsMap,
      })
    );
  });

  return resultItems;
}
