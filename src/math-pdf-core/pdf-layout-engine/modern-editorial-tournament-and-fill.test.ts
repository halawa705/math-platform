import { describe, it, expect } from "vitest";
import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { FlowItem, FlowPage } from "./flow-item-model";
import { expandCapsuleIntoFlowReadyAnchors } from "./worksheet-laws-table-flow-slicer";
import { buildEditorialGroupSplitVariants } from "./editorial-group-solution-splitter";
import { packFlowItemsIntoPages } from "./flow-page-packer";
import { auditFlowPages } from "./flow-layout-quality-audit";
import {
  scorePackedPagesOccupancy,
  selectTopEditorialTournamentCandidates,
} from "./autofit-composite-quality-scorer";
import {
  buildReorderedEditorialItems,
  packModernEditorialWithBestOrder,
} from "./modern-editorial-boundary-pack-optimizer";
import { getLadderForMode } from "./autofit-ladders";

function makeQuestion(id: string, num: number, solvedSteps?: string[]): PrintableMathQuestionItem {
  return {
    id,
    questionNumber: num,
    kind: "essay_algebra",
    branchBadgeAr: "الجبر",
    marks: 2,
    promptAr: `أوجد قيمة س في المسألة ${num}`,
    solutionStepsAr: solvedSteps ?? ["الخطوة الأولى", "الخطوة الثانية"],
    modelAnswerAr: "س = ٥",
  };
}

const DENSITY = {
  gapMinPx: 4,
  gapMaxPx: 10,
  maxStretchPerItemPx: 20,
  maxStretchRatio: 0.12,
};

const BUDGETS = {
  firstPagePx: 900,
  nextPagePx: 960,
  firstPageCompactPx: 900,
};

describe("Modern Editorial Tournament, Granularity, Splitting & Elastic Trim", () => {
  it("separates prose from worksheet laws table only when separateProseFromTables=true", () => {
    const anchor: PrintableMathQuestionItem = {
      ...makeQuestion("cap-1", 1),
      ideaBannerTitleAr: "الفكرة الأولى",
      conceptExplanationAr: "شرح المفهوم الأول بالتفصيل.",
      framedRuleAr: "الوسط الحسابي = مجموع القيم ÷ عددها",
      worksheetLawsTables: [
        {
          titleAr: "جدول القوانين",
          headerCells: ["المقياس", "القانون"],
          rows: [
            { ideaNumber: 1, labelAr: "المدى", formulaText: "أكبر قيمة - أصغر قيمة", valueCells: [] },
            { ideaNumber: 1, labelAr: "الوسيط", formulaText: "القيمة المتوسطة", valueCells: [] },
          ],
          ideaTitlesByNumber: { 1: "الفكرة الأولى" },
          diagnosticsAr: [],
        },
      ],
    };

    const legacy = expandCapsuleIntoFlowReadyAnchors(anchor, false);
    expect(legacy).toHaveLength(1);

    const separated = expandCapsuleIntoFlowReadyAnchors(anchor, false, {
      separateProseFromTables: true,
    });
    expect(separated).toHaveLength(2);
    expect(separated[0].worksheetLawsTables).toBeUndefined();
    expect(separated[0].conceptExplanationAr).toBeTruthy();
    expect(separated[1].conceptExplanationAr).toBeUndefined();
    expect(separated[1].worksheetLawsTables).toHaveLength(1);
  });

  it("omits k=0 orphan splits for text-only groups, keeps k=0 for diagram groups, and marks isContinuedOnNextPage on head slots", () => {
    const textGroup: Extract<FlowItem, { readonly kind: "editorial_question_group" }> = {
      id: "grp-worked-1",
      kind: "editorial_question_group",
      span: "full",
      slots: [
        {
          question: makeQuestion("ex-1", 1, ["المعطيات: أ ب = ٥ سم", "إذن المحيط = ٢٠ سم"]),
          displayNumber: 1,
          isSolved: true,
        },
        {
          question: makeQuestion("ex-2", 2, ["س + ٢ = ٧", "إذن س = ٥"]),
          displayNumber: 2,
          isSolved: true,
        },
      ],
    };

    const textVariants = buildEditorialGroupSplitVariants(textGroup);
    expect(textVariants.length).toBe(1);
    expect(textVariants[0].k).toBe(1);
    if (textVariants[0].head.kind === "editorial_question_group") {
      expect(textVariants[0].head.hideSolutionStrip).toBeUndefined();
      expect(textVariants[0].head.slots[0].isContinuedOnNextPage).toBe(true);
    }

    const diagramGroup: Extract<FlowItem, { readonly kind: "editorial_question_group" }> = {
      id: "grp-worked-geo",
      kind: "editorial_question_group",
      span: "full",
      slots: [
        {
          question: {
            ...makeQuestion("ex-geo-1", 3, ["المعطيات: المثلث قائم", "الناتج: ١٠ سم"]),
            rawSvgMarkup: "<svg></svg>",
          },
          displayNumber: 3,
          isSolved: true,
        },
      ],
    };

    const geoVariants = buildEditorialGroupSplitVariants(diagramGroup);
    expect(geoVariants.length).toBe(2);
    expect(geoVariants[0].k).toBe(0);
    if (geoVariants[0].head.kind === "editorial_question_group") {
      expect(geoVariants[0].head.hideSolutionStrip).toBe(true);
      expect(geoVariants[0].head.slots[0].isContinuedOnNextPage).toBe(true);
    }
    expect(geoVariants[1].k).toBe(1);
  });

  it("allows substantial capsule at page bottom when fill >= 80% and absorbs overflow via 1-line trim", () => {
    const qGroup = (id: string, num: number): FlowItem => ({
      id,
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: makeQuestion(`q-${num}`, num), displayNumber: num, isSolved: false }],
    });

    const capsule: FlowItem = {
      id: "cap-bottom",
      kind: "idea_capsule",
      span: "full",
      anchorQuestion: { ...makeQuestion("cap-q", 0), ideaBannerTitleAr: "فكرة ٢" },
      ideaIndex: 2,
    };

    const items: FlowItem[] = [qGroup("g1", 1), qGroup("g2", 2), capsule, qGroup("g3", 3)];
    // مجموع الارتفاعات: 340 + 335 + 235 + (فجوتان * 2px = 4) = 914px > 900px (فائض 14px يمتصّه تقليص سطر واحد 18px)
    const heights = new Map<string, number>([
      ["g1", 340],
      ["g2", 335],
      ["cap-bottom", 235],
      ["g3", 450],
    ]);

    const pages = packFlowItemsIntoPages(items, heights, {
      budgets: BUDGETS,
      density: DENSITY,
      allowSubstantialCapsuleAtBottom: true,
      itemElasticTrimCapPx: 18,
    });

    expect(pages).toHaveLength(2);
    expect(pages[0].overflowsBudget).toBe(false);
    expect(pages[0].trimmedLinesById?.["g2"]).toBe(1);

    const audit = auditFlowPages(pages, heights);
    expect(audit[0].overflowsBudget).toBe(false);
    expect(audit[0].rawFillRatio).toBeGreaterThanOrEqual(0.95);
  });

  it("reorders within unsolved runs only when beneficial and synchronizes answer-key numbers", () => {
    const unsolved = (id: string, num: number): FlowItem => ({
      id,
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: makeQuestion(`qid-${num}`, num), displayNumber: num, isSolved: false }],
    });
    const solved = (id: string, num: number): FlowItem => ({
      id,
      kind: "editorial_question_group",
      span: "full",
      slots: [{ question: makeQuestion(`qid-${num}`, num), displayNumber: num, isSolved: true }],
    });

    // مجموعة فيها سؤالان: 100px ثم 360px؛ وضع 360px أولاً مع سؤال لاحق أو تفادي فجوة يحافظ على تطابق أرقام الأسئلة والإجابات
    const items: FlowItem[] = [
      unsolved("u1", 1),
      unsolved("u2", 2),
      unsolved("u3", 3),
      solved("s1", 1),
      solved("s2", 2),
      solved("s3", 3),
    ];
    const heights = new Map<string, number>([
      ["u1", 400],
      ["u2", 520],
      ["u3", 490],
      ["s1", 200],
      ["s2", 200],
      ["s3", 200],
    ]);

    const reorderedDesc = buildReorderedEditorialItems(items, heights, "desc");
    expect(reorderedDesc.hasAnyReorder).toBe(true);
    const firstUnsolved = reorderedDesc.items[0];
    const firstSolved = reorderedDesc.items[3];
    if (
      firstUnsolved.kind === "editorial_question_group" &&
      firstSolved.kind === "editorial_question_group"
    ) {
      expect(firstUnsolved.slots[0].question.id).toBe("qid-2");
      expect(firstUnsolved.slots[0].displayNumber).toBe(1);
      // السؤال رقم 2 سابقاً أصبح الأول (displayNumber=1)، وفي قسم الإجابات أُعيد ترقيم qid-2 أيضاً ليصبح 1
      const syncedForQ2 = reorderedDesc.items
        .slice(3)
        .find(
          (it) => it.kind === "editorial_question_group" && it.slots[0].question.id === "qid-2"
        );
      expect(syncedForQ2?.kind).toBe("editorial_question_group");
      if (syncedForQ2?.kind === "editorial_question_group") {
        expect(syncedForQ2.slots[0].displayNumber).toBe(1);
      }
    }

    const best = packModernEditorialWithBestOrder(items, heights, {
      budgets: BUDGETS,
      density: DENSITY,
      allowSubstantialCapsuleAtBottom: true,
    });
    expect(best.pages.length).toBeGreaterThan(0);
    expect(best.pages.every((p) => !p.overflowsBudget)).toBe(true);
  });

  it("scores high-occupancy layouts above low-occupancy layouts and selects distinct Top-3 candidates", () => {
    const ladder = getLadderForMode("booklet_fill");
    expect(ladder.length).toBe(6);

    const makePage = (used: number, budget: number): FlowPage => ({
      pageNumber: 1,
      isFirstPage: true,
      segments: [],
      usedHeightPx: used,
      budgetHeightPx: budget,
      gapPx: 6,
      targetHeightPxById: {},
      overflowsBudget: used > budget + 1,
    });

    const comfortPages = [makePage(810, 950), makePage(810, 950), makePage(780, 950)];
    const optimalPages = [makePage(925, 950), makePage(920, 950), makePage(880, 950)];
    const tightPages = [makePage(845, 950), makePage(760, 950)];

    const comfortMetrics = scorePackedPagesOccupancy(comfortPages, ladder[0]);
    const optimalMetrics = scorePackedPagesOccupancy(optimalPages, ladder[1]);
    const tightMetrics = scorePackedPagesOccupancy(tightPages, ladder[4]);

    expect(optimalMetrics.compositeScore).toBeGreaterThan(comfortMetrics.compositeScore);

    const candidates = selectTopEditorialTournamentCandidates([
      { rungIndex: 0, rung: ladder[0], orderStrategy: "original", pages: comfortPages, heights: new Map(), metrics: comfortMetrics },
      { rungIndex: 1, rung: ladder[1], orderStrategy: "original", pages: optimalPages, heights: new Map(), metrics: optimalMetrics },
      { rungIndex: 4, rung: ladder[4], orderStrategy: "desc", pages: tightPages, heights: new Map(), metrics: tightMetrics },
    ]);

    expect(candidates.length).toBe(3);
    expect(candidates[0].labelAr).toBe("الأفضل امتلاءً وتوازناً");
    expect(candidates[0].rungIndex).toBe(1);
    expect(candidates[1].labelAr).toBe("أقصى توفير للورق");
    expect(candidates[1].metrics.pagesCount).toBe(2);
    expect(candidates[2].labelAr).toBe("خط أكبر وأريح");
    expect(candidates[2].rung.fontPt).toBe(14);
  });

  it("always returns 3 distinct candidates even when larger font rungs overflow by 1 or #1 is max font", () => {
    const ladder = getLadderForMode("booklet_fill");
    const makePg = (used: number, budget: number): FlowPage => ({
      pageNumber: 1,
      isFirstPage: true,
      segments: [],
      usedHeightPx: used,
      budgetHeightPx: budget,
      gapPx: 6,
      targetHeightPxById: {},
      overflowsBudget: used > budget + 1,
    });

    // الحالة أ: الدرجات الكبرى (0 و1) بها فيض صفحة واحدة، و(2..5) لها نفس عدد الصفحات لكن بدرجات وخطوط مختلفة
    const overPages = [makePg(970, 950), makePg(910, 950)];
    const sameCountHigh = [makePg(925, 950), makePg(920, 950)];
    const sameCountMid = [makePg(915, 950), makePg(905, 950)];
    const sameCountCompact = [makePg(895, 950), makePg(890, 950)];
    const caseACandidates = selectTopEditorialTournamentCandidates([
      { rungIndex: 0, rung: ladder[0], orderStrategy: "original", pages: overPages, heights: new Map(), metrics: scorePackedPagesOccupancy(overPages, ladder[0]) },
      { rungIndex: 1, rung: ladder[1], orderStrategy: "original", pages: overPages, heights: new Map(), metrics: scorePackedPagesOccupancy(overPages, ladder[1]) },
      { rungIndex: 2, rung: ladder[2], orderStrategy: "original", pages: sameCountHigh, heights: new Map(), metrics: scorePackedPagesOccupancy(sameCountHigh, ladder[2]) },
      { rungIndex: 3, rung: ladder[3], orderStrategy: "original", pages: sameCountMid, heights: new Map(), metrics: scorePackedPagesOccupancy(sameCountMid, ladder[3]) },
      { rungIndex: 4, rung: ladder[4], orderStrategy: "original", pages: sameCountCompact, heights: new Map(), metrics: scorePackedPagesOccupancy(sameCountCompact, ladder[4]) },
    ]);
    expect(caseACandidates).toHaveLength(3);
    expect(new Set(caseACandidates.map((c) => c.rungIndex)).size).toBe(3);

    // الحالة ب: المرشح #1 يختار أكبر خط بالفعل (14pt)، والمرشح #2 يختار التوفير (12pt) -> يظهر خيار ثالث متوازن بديل
    const maxFontBest = [makePg(935, 950), makePg(930, 950), makePg(925, 950)];
    const midPages = [makePg(905, 950), makePg(905, 950), makePg(880, 950)];
    const compactTwo = [makePg(900, 950), makePg(860, 950)];
    const caseBCandidates = selectTopEditorialTournamentCandidates([
      { rungIndex: 0, rung: ladder[0], orderStrategy: "original", pages: maxFontBest, heights: new Map(), metrics: scorePackedPagesOccupancy(maxFontBest, ladder[0]) },
      { rungIndex: 1, rung: ladder[1], orderStrategy: "original", pages: midPages, heights: new Map(), metrics: scorePackedPagesOccupancy(midPages, ladder[1]) },
      { rungIndex: 5, rung: ladder[5], orderStrategy: "desc", pages: compactTwo, heights: new Map(), metrics: scorePackedPagesOccupancy(compactTwo, ladder[5]) },
    ]);
    expect(caseBCandidates).toHaveLength(3);
    expect(["📖", "⚖️"]).toContain(caseBCandidates[2].badgeIcon);
  });
});
