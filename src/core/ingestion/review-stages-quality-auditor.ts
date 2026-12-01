/**
 * @file review-stages-quality-auditor.ts
 * @description فاحص جودة تلقائي لردود المراحل الثلاث في المراجعة النهائية والشهرية قبل المعاينة:
 * يتحقق من تطابق أعداد أسئلة (اختر/مقالي) مع المطلوب، واكتمال حلول المرحلة ٣ لكل سؤال مقالي،
 * ووجود أي خيارات اختر احتاجت استكمالاً تلقائياً.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 120 سطراً).
 */

import type { MathBranchId } from "../ssot/math-branches-ssot";
import { mergeFinalReviewThreeStagesToPrintableItems } from "./notebooklm-final-review-parser";

export const MODULE_ID_REVIEW_STAGES_QUALITY_AUDITOR =
  "review_stages_quality_auditor" as const;

export interface ReviewStagesQualityReport {
  readonly hasAnyReply: boolean;
  readonly extractedMcqCount: number;
  readonly expectedMcqCount: number;
  readonly extractedEssayCount: number;
  readonly expectedEssayCount: number;
  readonly hasStage3: boolean;
  readonly matchedEssaySolutionsCount: number;
  readonly missingSolutionEssayNumbers: readonly number[];
  readonly synthesizedMcqCount: number;
  readonly autoSynthesizedSolutionGraphCount: number;
  readonly warningsAr: readonly string[];
  readonly infoNoticesAr: readonly string[];
  readonly status: "ok" | "warning";
}

export function auditFinalReviewStagesQuality(params: {
  readonly stage1Raw: string;
  readonly stage2Raw: string;
  readonly stage3Raw: string;
  readonly expectedMcqCount: number;
  readonly expectedEssayCount: number;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly titleArabic: string;
  readonly gradeId?: string;
}): ReviewStagesQualityReport {
  const s1Filled = (params.stage1Raw || "").trim().length > 5;
  const s2Filled = (params.stage2Raw || "").trim().length > 5;
  const hasStage3 = (params.stage3Raw || "").trim().length > 5;
  const hasAnyReply = s1Filled || s2Filled;

  if (!hasAnyReply) {
    return {
      hasAnyReply: false,
      extractedMcqCount: 0,
      expectedMcqCount: params.expectedMcqCount,
      extractedEssayCount: 0,
      expectedEssayCount: params.expectedEssayCount,
      hasStage3,
      matchedEssaySolutionsCount: 0,
      missingSolutionEssayNumbers: [],
      synthesizedMcqCount: 0,
      autoSynthesizedSolutionGraphCount: 0,
      warningsAr: [],
      infoNoticesAr: [],
      status: "ok",
    };
  }

  const items = mergeFinalReviewThreeStagesToPrintableItems({
    stage1Raw: params.stage1Raw,
    stage2Raw: params.stage2Raw,
    stage3Raw: hasStage3 ? params.stage3Raw : "",
    branchId: params.branchId,
    branchNameAr: params.branchNameAr,
    titleArabic: params.titleArabic,
    gradeId: params.gradeId,
  });

  const mcqs = items.filter((q) => q.kind === "mcq");
  const essays = items.filter((q) => q.kind !== "mcq");

  const missingSolutionEssayNumbers: number[] = [];
  if (hasStage3) {
    essays.forEach((essay, idx) => {
      const hasSteps = Boolean(essay.solutionStepsAr && essay.solutionStepsAr.length > 0);
      if (!hasSteps) missingSolutionEssayNumbers.push(idx + 1);
    });
  }

  const matchedEssaySolutionsCount = hasStage3
    ? Math.max(0, essays.length - missingSolutionEssayNumbers.length)
    : 0;

  const synthesizedMcqCount = mcqs.filter(
    (q) => (q.synthesizedMcqIndices?.length ?? 0) > 0
  ).length;

  const autoGraphEssayNumbers: number[] = [];
  essays.forEach((essay, idx) => {
    if (essay.solutionGraphSpec) autoGraphEssayNumbers.push(idx + 1);
  });
  const autoSynthesizedSolutionGraphCount = autoGraphEssayNumbers.length;

  const warningsAr: string[] = [];
  const infoNoticesAr: string[] = [];
  if (s1Filled && params.expectedMcqCount > 0 && mcqs.length !== params.expectedMcqCount) {
    warningsAr.push(
      `عدد أسئلة اختر المستخرجة (${mcqs.length}) يختلف عن المطلوب (${params.expectedMcqCount}).`
    );
  }
  if (s2Filled && params.expectedEssayCount > 0 && essays.length !== params.expectedEssayCount) {
    warningsAr.push(
      `عدد الأسئلة المقالية المستخرجة (${essays.length}) يختلف عن المطلوب (${params.expectedEssayCount}).`
    );
  }
  if (hasStage3 && missingSolutionEssayNumbers.length > 0) {
    const displayed = missingSolutionEssayNumbers
      .slice(0, 8)
      .map((n) => `#${n}`)
      .join("، ");
    const suffix = missingSolutionEssayNumbers.length > 8 ? "..." : "";
    warningsAr.push(
      `ناقص حلول في المرحلة ٣ للمسائل المقالية: ${displayed}${suffix}`
    );
  }
  if (synthesizedMcqCount > 0) {
    warningsAr.push(
      `يوجد (${synthesizedMcqCount}) سؤال اختر بخيارات ناقصة تم استكمالها تلقائياً — يُفضّل مراجعتها.`
    );
  }
  if (autoSynthesizedSolutionGraphCount > 0) {
    const displayedGraphs = autoGraphEssayNumbers.slice(0, 8).map((n) => `#${n}`).join("، ");
    const suffix = autoGraphEssayNumbers.length > 8 ? "..." : "";
    infoNoticesAr.push(
      `تم توليد جدول القيم والتمثيل البياني تلقائياً في الحل النموذجي لـ (${autoSynthesizedSolutionGraphCount}) مسألة تمثيل بياني (مقالي: ${displayedGraphs}${suffix}).`
    );
  }

  return {
    hasAnyReply,
    extractedMcqCount: mcqs.length,
    expectedMcqCount: params.expectedMcqCount,
    extractedEssayCount: essays.length,
    expectedEssayCount: params.expectedEssayCount,
    hasStage3,
    matchedEssaySolutionsCount,
    missingSolutionEssayNumbers,
    synthesizedMcqCount,
    autoSynthesizedSolutionGraphCount,
    warningsAr,
    infoNoticesAr,
    status: warningsAr.length === 0 ? "ok" : "warning",
  };
}
