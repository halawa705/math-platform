"use client";

/**
 * @file studio-worksheet-weakness-remediation-panel.tsx
 * @description لوحة إعدادات التبويب الثالث «علاج نقاط الضعف» (هجين بين شرح وتدريب وموسوعة القوانين):
 * - تعرض الصفوف التي يدرّسها المعلم فقط، وتجلب نقاط الضعف من الاختبارات الإلكترونية حسب الترم المختار.
 * - تعرض وسوم التنفيذ التراكمية (×1، ×2، ×3...) للعلم فقط دون منع التكرار.
 * - تنتهي صلاحية الوسوم تلقائياً: الترم الأول بداية فبراير، والترم الثاني نهاية يونيو.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 295 سطراً).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { loadEnabledGradesSSOT } from "@/core/ssot/teacher-identity-ssot";
import { aggregateLessonMasteryAcrossExams, type LessonMasteryDiagnosticItem } from "@/core/exam-grading/lesson-mastery-and-trend-aggregator";
import { pullExamSubmissionsFromSupabaseCloud, pullPublishedExamsFromSupabaseCloud } from "@/core/supabase/supabase-exams-cloud-puller";
import { loadAllPublishedExamsSSOT, resolveExamTermNumber, type PublishedOnlineExam } from "@/features/electronic-exams-hub/published-online-exams-store";
import { loadAllExamSubmissionsSSOT, type OnlineExamSubmissionRecord } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import { loadActiveWeaknessBadgesMapSSOT, refreshWeaknessRemediationBadgesFromSupabaseSSOT, WEAKNESS_REMEDIATION_BADGES_UPDATED_EVENT, type WeaknessRemediationBadgeRecord } from "@/core/ssot/weakness-remediation-badges-ssot";
import StudioCollapsibleSectionCard from "./studio-collapsible-section-card";

export const MODULE_ID_STUDIO_WORKSHEET_WEAKNESS_REMEDIATION_PANEL = "studio_worksheet_weakness_remediation_panel" as const;
const ERROR_THRESHOLDS = [30, 40, 50, 60] as const;

export interface StudioWorksheetWeaknessRemediationPanelProps {
  readonly selectedGradeId: string;
  readonly selectedTerm: 1 | 2;
  readonly errorThresholdPct: number;
  readonly selectedLessonKeys: readonly string[];
  readonly customWeaknessTopicsAr: string;
  readonly workedExamplesCount: number;
  readonly mcqEnabled: boolean;
  readonly mcqCount: number;
  readonly essayEnabled: boolean;
  readonly essayCount: number;
  readonly onChangeGradeId: (gradeId: string) => void;
  readonly onChangeTerm: (term: 1 | 2) => void;
  readonly onChangeErrorThresholdPct: (pct: number) => void;
  readonly onChangeSelectedLessonKeys: (keys: readonly string[]) => void;
  readonly onChangeCustomWeaknessTopicsAr: (val: string) => void;
  readonly onChangeWorkedExamplesCount: (cnt: number) => void;
  readonly onToggleMcq: (enabled: boolean) => void;
  readonly onChangeMcqCount: (cnt: number) => void;
  readonly onToggleEssay: (enabled: boolean) => void;
  readonly onChangeEssayCount: (cnt: number) => void;
  readonly onDetectedLessonsChange: (lessons: readonly LessonMasteryDiagnosticItem[]) => void;
}

export default function StudioWorksheetWeaknessRemediationPanel(props: StudioWorksheetWeaknessRemediationPanelProps) {
  const {
    selectedGradeId, selectedTerm, errorThresholdPct, selectedLessonKeys, customWeaknessTopicsAr,
    workedExamplesCount, mcqEnabled, mcqCount, essayEnabled, essayCount,
    onChangeGradeId, onChangeTerm, onChangeErrorThresholdPct, onChangeSelectedLessonKeys,
    onChangeCustomWeaknessTopicsAr, onChangeWorkedExamplesCount, onToggleMcq, onChangeMcqCount,
    onToggleEssay, onChangeEssayCount, onDetectedLessonsChange,
  } = props;

  const enabledGrades = useMemo(() => loadEnabledGradesSSOT(), []);
  const [exams, setExams] = useState<readonly PublishedOnlineExam[]>(() => loadAllPublishedExamsSSOT());
  const [submissions, setSubmissions] = useState<readonly OnlineExamSubmissionRecord[]>(() => loadAllExamSubmissionsSSOT());
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [badgesVersion, setBadgesVersion] = useState(0);

  const syncFromCloud = useCallback(async (gradeId: string) => {
    setIsLoadingCloud(true);
    try {
      const [cloudExams, cloudSubs] = await Promise.all([
        pullPublishedExamsFromSupabaseCloud({ gradeId }),
        pullExamSubmissionsFromSupabaseCloud({ gradeId, includeDetails: true }),
        refreshWeaknessRemediationBadgesFromSupabaseSSOT(),
      ]);
      if (cloudExams) setExams(cloudExams);
      if (cloudSubs) setSubmissions(cloudSubs);
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  useEffect(() => { void syncFromCloud(selectedGradeId); }, [selectedGradeId, syncFromCloud]);
  useEffect(() => {
    const onBadges = () => setBadgesVersion((v) => v + 1);
    window.addEventListener(WEAKNESS_REMEDIATION_BADGES_UPDATED_EVENT, onBadges);
    return () => window.removeEventListener(WEAKNESS_REMEDIATION_BADGES_UPDATED_EVENT, onBadges);
  }, []);

  const badgesMap: Readonly<Record<string, WeaknessRemediationBadgeRecord>> = useMemo(() => {
    void badgesVersion;
    return loadActiveWeaknessBadgesMapSSOT(selectedGradeId, selectedTerm);
  }, [selectedGradeId, selectedTerm, badgesVersion]);

  const detectedWeakLessons = useMemo(() => {
    const gradeExams = exams.filter((e) => e.gradeId === selectedGradeId && resolveExamTermNumber(e) === selectedTerm);
    const gradeSubs = submissions.filter((s) => s.gradeId === selectedGradeId && resolveExamTermNumber({ examId: s.examId }) === selectedTerm);
    if (gradeExams.length === 0 || gradeSubs.length === 0) return [];
    return aggregateLessonMasteryAcrossExams({ exams: gradeExams, submissions: gradeSubs, errorThresholdPct }).weakLessons;
  }, [exams, submissions, selectedGradeId, selectedTerm, errorThresholdPct]);

  useEffect(() => { onDetectedLessonsChange(detectedWeakLessons); }, [detectedWeakLessons, onDetectedLessonsChange]);

  const toggleLessonKey = (key: string) => {
    onChangeSelectedLessonKeys(
      selectedLessonKeys.includes(key) ? selectedLessonKeys.filter((k) => k !== key) : [...selectedLessonKeys, key]
    );
  };

  const termExpiryNoteAr = selectedTerm === 1
    ? "وسوم الترم الأول تستمر وتُمسح تلقائياً بداية شهر 2 (فبراير)."
    : "وسوم الترم الثاني تستمر وتُمسح تلقائياً نهاية شهر 6 (يونيو).";

  return (
    <StudioCollapsibleSectionCard icon="zap" titleAr="اختيار الصف ونقاط الضعف (علاجي هجين)" summaryAr={`${selectedLessonKeys.length} مختارة • الترم ${selectedTerm}`} defaultOpen>
      <div className="space-y-3.5 pt-2">
        <div className="space-y-1.5">
          <div className="text-xs font-black text-[var(--text-primary)]">1) اختر الصف الدراسي:</div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {enabledGrades.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeGradeId(g.id)}
                className={`shrink-0 min-h-[42px] px-3 rounded-xl border text-xs font-black whitespace-nowrap cursor-pointer transition ${
                  g.id === selectedGradeId
                    ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] border-[var(--brand-gold)]/70"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]"
                }`}
              >
                {g.nameArabic}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-black text-[var(--text-primary)]">2) الترم:</span>
            {([1, 2] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeTerm(t)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-black cursor-pointer ${
                  selectedTerm === t
                    ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] border-[var(--brand-gold)]/70"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]"
                }`}
              >
                {t === 1 ? "الترم الأول" : "الترم الثاني"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">الخطأ ≥</span>
            {ERROR_THRESHOLDS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => onChangeErrorThresholdPct(pct)}
                className={`min-h-[34px] px-2 rounded-lg text-[11px] font-black cursor-pointer ${
                  errorThresholdPct === pct ? "bg-rose-600 text-white" : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"
                }`}
              >
                {pct}٪
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[var(--text-primary)]">3) نقاط الضعف المرصودة ({detectedWeakLessons.length}):</span>
            <button
              type="button"
              onClick={() => void syncFromCloud(selectedGradeId)}
              disabled={isLoadingCloud}
              className="text-[11px] font-black text-[var(--brand-primary)] underline cursor-pointer disabled:opacity-50"
            >
              {isLoadingCloud ? "جارٍ التحديث..." : "تحديث من السحابة ↻"}
            </button>
          </div>

          {detectedWeakLessons.length === 0 ? (
            <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
              لا توجد نقاط ضعف مرصودة في الاختبارات الإلكترونية لهذا الصف والترم بنسبة خطأ ≥ {errorThresholdPct}٪. يمكنك خفض النسبة بالأعلى أو كتابة نقطة الضعف يدوياً بالأسفل.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
              {detectedWeakLessons.map((lesson) => {
                const checked = selectedLessonKeys.includes(lesson.lessonKey);
                const execCount = badgesMap[lesson.lessonKey]?.executions.length ?? 0;
                return (
                  <label
                    key={lesson.lessonKey}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                      checked
                        ? "bg-rose-50/70 dark:bg-rose-950/25 border-rose-400/70"
                        : execCount > 0
                          ? "bg-emerald-50/50 dark:bg-emerald-950/15 border-emerald-300/70"
                          : "bg-[var(--bg-surface)] border-[var(--border-hairline)]"
                    }`}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggleLessonKey(lesson.lessonKey)} className="mt-1 w-4 h-4 accent-rose-600 shrink-0" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-black text-[var(--text-primary)]">{lesson.lessonTitleAr}</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-black">{lesson.examineeErrorPct}٪ خطأ</span>
                        {execCount > 0 && (
                          <span title="وسم للعلم فقط ولا يمنع عمل ورقة عمل أخرى" className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                            {`${"✓".repeat(Math.min(3, execCount))} نُفّذت ×${execCount}`}
                          </span>
                        )}
                      </div>
                      {lesson.topCommonMistakeAr && <div className="text-[11px] font-bold text-[var(--text-secondary)]">{lesson.topCommonMistakeAr}</div>}
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <p className="text-[10.5px] font-bold text-[var(--text-secondary)]">
            💡 كل مرة تنفّذ ورقة عمل لنقطة ضعف يُضاف وسم عدد المرات (×1، ×2...) للعلم فقط ولا يمنع التكرار. {termExpiryNoteAr}
          </p>
        </div>

        <input
          type="text"
          value={customWeaknessTopicsAr}
          onChange={(e) => onChangeCustomWeaknessTopicsAr(e.target.value)}
          placeholder="نقطة ضعف إضافية يدوياً (اختياري)..."
          className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)]"
        />

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="p-2 rounded-xl border border-emerald-300/70 bg-emerald-50/40 dark:bg-emerald-950/15 space-y-1">
            <span className="block text-[10.5px] font-black text-emerald-900 dark:text-emerald-200 text-center">أمثلة محلولة</span>
            <input type="number" min={1} max={4} value={workedExamplesCount} onChange={(e) => onChangeWorkedExamplesCount(Math.max(1, Math.min(4, parseInt(e.target.value || "2", 10))))} className="w-full min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center text-xs font-black" />
          </div>
          <div className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1">
            <label className="flex items-center justify-center gap-1 text-[10.5px] font-black cursor-pointer">
              <input type="checkbox" checked={mcqEnabled} onChange={(e) => onToggleMcq(e.target.checked)} />
              <span>اختر</span>
            </label>
            <input type="number" min={0} max={40} disabled={!mcqEnabled} value={mcqCount} onChange={(e) => onChangeMcqCount(Math.max(0, parseInt(e.target.value || "0", 10)))} className="w-full min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-center text-xs font-black disabled:opacity-40" />
          </div>
          <div className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1">
            <label className="flex items-center justify-center gap-1 text-[10.5px] font-black cursor-pointer">
              <input type="checkbox" checked={essayEnabled} onChange={(e) => onToggleEssay(e.target.checked)} />
              <span>مقالي</span>
            </label>
            <input type="number" min={0} max={25} disabled={!essayEnabled} value={essayCount} onChange={(e) => onChangeEssayCount(Math.max(0, parseInt(e.target.value || "0", 10)))} className="w-full min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-center text-xs font-black disabled:opacity-40" />
          </div>
        </div>
      </div>
    </StudioCollapsibleSectionCard>
  );
}
