/**
 * @file remedial-worksheet-studio-launcher.ts
 * @description جسر الترحيل التآزري من صفحة التحليلات إلى استوديو ورقة العمل العلاجية ونوت بوك للصف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { PsychometricQuestionDiagnostic } from "@/core/exam-grading/exam-diagnostic-metrics-calculator";
import type { LessonMasteryDiagnosticItem } from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import { buildRemedialWorksheetNotebookLMPrompt } from "@math-pdf-core/prompts/remedial-worksheet-prompt-builder";
import { loadPersistedPDFPrintSettingsSSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import {
  copyPromptAndOpenGradeNotebookLmSSOT,
  loadTeacherIdentitySSOT,
  resolveGradeNotebookLmUrlSSOT,
} from "@/core/ssot/teacher-identity-ssot";
import type { RemedialPromptGradePrefs } from "@/core/ssot/remedial-lesson-review-state-ssot";
import {
  saveStudioGlobalContextSSOT,
  saveStudioWorksheetSettingsSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";
import { recordWeaknessRemediationExecutionSSOT } from "@/core/ssot/weakness-remediation-badges-ssot";

export const MODULE_ID_REMEDIAL_WORKSHEET_STUDIO_LAUNCHER =
  "remedial_worksheet_studio_launcher" as const;

export function buildRemedialWorksheetDirectives(params: {
  readonly weakestQuestions: readonly PsychometricQuestionDiagnostic[];
}): {
  readonly branchId: MathBranchId;
  readonly lessonTitle: string;
  readonly customDirectives: string;
} {
  const weak = params.weakestQuestions
    .filter((q) => q.errorPct >= 30 || q.isFlaggedAmbiguous)
    .sort((a, b) => b.errorPct - a.errorPct)
    .slice(0, 3);
  const top = weak[0] ?? params.weakestQuestions[0];
  const branchId: MathBranchId = top?.branchId ?? "algebra";
  const lessons = Array.from(new Set(weak.map((q) => q.lessonTitleAr).filter(Boolean)));
  const lessonTitle =
    lessons.length > 0
      ? `شيت علاجي — ${lessons.slice(0, 2).join(" و ")}`
      : "شيت واجب علاجي للمفاهيم المتعثرة";

  const distractorNotes = weak
    .filter((q) => q.distractorBreakdown.length > 0)
    .map(
      (q) =>
        `سؤال ${q.displayOrderNumber} (${q.lessonTitleAr}): تجنّب فخ ${q.distractorBreakdown[0].choiceLetterAr} (${q.distractorBreakdown[0].shareOfErrorsPct}٪ من الأخطاء)`
    );

  const customDirectives = [
    lessons.length > 0 ? `التركيز العلاجي على دروس: ${lessons.join("، ")}.` : "",
    distractorNotes.length > 0 ? `الأخطاء الشائعة المستهدفة: ${distractorNotes.join(" | ")}.` : "",
    "تدرّج من التمهيد المبسط إلى التطبيق المباشر مع تنبيه قصير على الخطأ الشائع.",
  ]
    .filter(Boolean)
    .join(" ");

  return { branchId, lessonTitle, customDirectives };
}

export async function launchRemedialWorksheetWorkflow(params: {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly weakLessons: readonly LessonMasteryDiagnosticItem[];
  readonly prefs: RemedialPromptGradePrefs;
  readonly openNotebook?: boolean;
}): Promise<{
  readonly prompt: string;
  readonly copied: boolean;
  readonly openedUrl: string;
  readonly gradeNotebookUrl: string;
}> {
  const { gradeId, gradeNameAr, weakLessons, prefs, openNotebook = true } = params;
  const effectiveMcq = prefs.mcqEnabled ? prefs.mcqCount : 0;
  const effectiveEssay = prefs.essayEnabled ? prefs.essayCount : 0;
  const notationLanguage = loadPersistedPDFPrintSettingsSSOT().notationLanguage ?? "english";

  const prompt = buildRemedialWorksheetNotebookLMPrompt({
    gradeId,
    gradeNameArabic: gradeNameAr,
    lessons: weakLessons.map((l) => ({
      lessonTitleAr: l.lessonTitleAr,
      branchId: l.branchId,
      examineeErrorPct: l.examineeErrorPct,
      topCommonMistakeAr: l.topCommonMistakeAr,
    })),
    mcqCount: effectiveMcq,
    essayCount: effectiveEssay,
    notationLanguage,
  });

  const primaryBranch: MathBranchId = weakLessons[0]?.branchId ?? "algebra";
  const lessonNames = weakLessons.map((l) => l.lessonTitleAr).slice(0, 3);
  const scopeTitle =
    lessonNames.length > 0
      ? `مراجعة أخطاء — ${lessonNames.join(" و ")}${weakLessons.length > 3 ? " وغيرها" : ""}`
      : "ورقة عمل علاجية — مراجعة الأخطاء";

  const customDirectives = weakLessons
    .map(
      (l) =>
        `${l.lessonTitleAr} (${l.examineeErrorPct}٪ خطأ${l.topCommonMistakeAr ? ` - ${l.topCommonMistakeAr}` : ""})`
    )
    .join(" | ");

  saveStudioGlobalContextSSOT({
    activeTabId: "worksheet",
    activePane: "builder",
    gradeId,
    branchId: primaryBranch,
    unitTitle: "مراجعة أخطاء الاختبارات",
    lessonTitle: scopeTitle,
    targetedScopeText: scopeTitle,
    sheetTitle: `${gradeNameAr} — ${scopeTitle}`,
    selectedUnitIds: [],
    selectedLessonIds: [],
  });

  saveStudioWorksheetSettingsSSOT({
    activeWorksheetSubMode: "weakness_remediation",
    weaknessSelectedGradeId: gradeId,
    weaknessSelectedLessonKeys: weakLessons.map((l) => l.lessonKey),
    weaknessMcqEnabled: prefs.mcqEnabled,
    weaknessMcqCount: prefs.mcqCount,
    weaknessEssayEnabled: prefs.essayEnabled,
    weaknessEssayCount: prefs.essayCount,
    weaknessErrorThresholdPct: prefs.errorThresholdPct,
    mcqEnabled: prefs.mcqEnabled,
    mcqCount: prefs.mcqCount,
    essayEnabled: prefs.essayEnabled,
    essayCount: prefs.essayCount,
    targetedUnitsOrLessons: scopeTitle,
    customDirectives: customDirectives
      ? `معالجة أخطاء الطلاب حتى الإتقان في: ${customDirectives}`
      : "معالجة أخطاء الطلاب حتى إتقان المهارات المستهدفة.",
    savedReplyWeaknessRemediation: "",
  });

  const activeTerm = loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1;
  recordWeaknessRemediationExecutionSSOT({
    gradeId,
    termNumber: activeTerm,
    lessons: weakLessons.map((l) => ({
      lessonKey: l.lessonKey,
      lessonTitleAr: l.lessonTitleAr,
      errorPctAtTime: l.examineeErrorPct,
    })),
  });

  const gradeNotebookUrl = resolveGradeNotebookLmUrlSSOT(loadTeacherIdentitySSOT(), gradeId);

  const result = await copyPromptAndOpenGradeNotebookLmSSOT(gradeId, prompt, {
    openNotebook,
  });

  return {
    prompt,
    copied: result.copied,
    openedUrl: result.openedUrl,
    gradeNotebookUrl,
  };
}
