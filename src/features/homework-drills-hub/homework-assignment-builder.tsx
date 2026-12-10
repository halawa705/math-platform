"use client";

/**
 * @file homework-assignment-builder.tsx
 * @description باني الواجب المنزلي الإلكتروني للمعلم: مربوط حصرياً بالصفوف المفعلة والوحدات الحقيقية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 195 سطراً).
 */

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  CURRICULUM_UNITS_UPDATED_EVENT,
  loadActiveCurriculumUnitsSSOT,
  type CurriculumUnitNode,
} from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  IDENTITY_UPDATED_EVENT_NAME,
  copyPromptAndOpenGradeNotebookLmSSOT,
  loadEnabledGradesSSOT,
} from "@/core/ssot/teacher-identity-ssot";
import { buildWorksheetDrillNotebookLMPrompt } from "@math-pdf-core/prompts/worksheet-drill-prompt-builder";
import { parseNotebookLMExamQuestionsToIR } from "@math-pdf-core/ingestion/notebooklm-exam-questions-parser";
import { publishOnlineHomeworkAssignment, type PublishedOnlineHomeworkAssignment } from "./homework-auto-grading-engine";

export const MODULE_ID_HOMEWORK_ASSIGNMENT_BUILDER = "homework_assignment_builder" as const;

interface HomeworkAssignmentBuilderProps {
  readonly onHomeworkPublished?: (hw: PublishedOnlineHomeworkAssignment) => void;
}

export default function HomeworkAssignmentBuilder({ onHomeworkPublished }: HomeworkAssignmentBuilderProps) {
  const [enabledGrades, setEnabledGrades] = useState(() => loadEnabledGradesSSOT());
  const [gradeId, setGradeId] = useState<string>("prep-3");
  const [units, setUnits] = useState<readonly CurriculumUnitNode[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("");
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [mcqCount, setMcqCount] = useState<number>(5);
  const [essayCount, setEssayCount] = useState<number>(2);
  const [editablePrompt, setEditablePrompt] = useState<string>("");
  const [notebookReply, setNotebookReply] = useState<string>("");
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [publishedSuccess, setPublishedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const syncUnits = () => {
      setEnabledGrades(loadEnabledGradesSSOT());
      const loaded = loadActiveCurriculumUnitsSSOT(gradeId);
      setUnits(loaded);
      const firstUnit = loaded[0];
      setSelectedUnitId(firstUnit?.id || "");
      setSelectedLessonId(firstUnit?.lessons[0]?.id || "");
    };
    syncUnits();
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncUnits);
    window.addEventListener(CURRICULUM_UNITS_UPDATED_EVENT, syncUnits);
    return () => {
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncUnits);
      window.removeEventListener(CURRICULUM_UNITS_UPDATED_EVENT, syncUnits);
    };
  }, [gradeId]);

  const activeGrade = enabledGrades.find((g) => g.id === gradeId) || enabledGrades[0];
  const activeUnit = units.find((u) => u.id === selectedUnitId) || units[0];
  const activeLesson = activeUnit?.lessons.find((l) => l.id === selectedLessonId) || activeUnit?.lessons[0];
  const branchId = activeUnit?.branchId || "plane_geometry";

  useEffect(() => {
    setEditablePrompt(
      buildWorksheetDrillNotebookLMPrompt({
        gradeNameArabic: activeGrade?.nameArabic || "الصف الثالث الإعدادي",
        branchId,
        lessonTitleArabic: activeLesson?.titleArabic || "الدرس الأول",
        quickMcqCount: mcqCount,
        quickEssayCount: essayCount,
        durationMinutes: 25,
      })
    );
  }, [activeGrade, branchId, activeLesson, mcqCount, essayCount]);

  const handlePublishOnlineHomework = () => {
    const parsedQuestions = parseNotebookLMExamQuestionsToIR({
      rawText: notebookReply,
      branchId,
      unitId: activeUnit?.id || "u1",
      lessonId: activeLesson?.id || "l1",
      lessonTitleArabic: activeLesson?.titleArabic || "الدرس الأول",
      gradeId: activeGrade?.id || gradeId,
    });

    const newAssignment: PublishedOnlineHomeworkAssignment = {
      assignmentId: `hw_${Date.now()}`,
      gradeId: activeGrade?.id || gradeId,
      gradeNameArabic: activeGrade?.nameArabic || "الصف الثالث الإعدادي",
      unitId: activeUnit?.id || "u1",
      unitTitleArabic: activeUnit?.titleArabic || "الوحدة الأولى",
      lessonId: activeLesson?.id || "l1",
      lessonTitleArabic: activeLesson?.titleArabic || "الدرس الأول",
      branchId,
      createdAtIso: new Date().toISOString().slice(0, 10),
      questions: parsedQuestions,
    };

    publishOnlineHomeworkAssignment(newAssignment);
    onHomeworkPublished?.(newAssignment);
    setPublishedSuccess(true);
    setTimeout(() => setPublishedSuccess(false), 3000);
  };

  return (
    <div className="p-4 rounded-2xl platform-card space-y-4">
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">📝 إعداد ونشر واجب تفاعلي</h3>
          <p className="text-[11px] font-bold text-slate-500">اختر الصف والدرس وعدد الأسئلة، ثم انسخ البرومبت لدفتر NotebookLM الخاص بالصف</p>
        </div>
        <button
          type="button"
          onClick={() => { copyPromptAndOpenGradeNotebookLmSSOT(editablePrompt, gradeId); setCopiedPrompt(true); setTimeout(() => setCopiedPrompt(false), 3000); }}
          className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-hairline)] text-xs font-black cursor-pointer"
        >
          {copiedPrompt ? "✓ تم نسخ البرومبت وفتح NotebookLM" : "١. نسخ برومبت الواجب وفتح NotebookLM ↗"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">الصف الدراسي</label>
          <select value={gradeId} onChange={(e) => setGradeId(e.target.value)} className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black">
            {enabledGrades.map((g) => (<option key={g.id} value={g.id}>{g.nameArabic}</option>))}
          </select>
        </div>

        <div className="col-span-2">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">الوحدة {activeUnit ? `(${activeUnit.branchNameArabic})` : ""}</label>
          <select
            value={selectedUnitId}
            onChange={(e) => {
              const nextU = units.find((u) => u.id === e.target.value);
              setSelectedUnitId(e.target.value);
              if (nextU?.lessons[0]) setSelectedLessonId(nextU.lessons[0].id);
            }}
            className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black"
          >
            {units.length === 0 ? (<option value="">لم يتم تقسيم هذا الصف بعد</option>) : units.map((u) => (<option key={u.id} value={u.id}>[{u.branchNameArabic}] {u.titleArabic}</option>))}
          </select>
        </div>

        <div className="col-span-2">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">الدرس المستهدف</label>
          <select value={selectedLessonId} onChange={(e) => setSelectedLessonId(e.target.value)} className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black">
            {(activeUnit?.lessons || []).map((l) => (<option key={l.id} value={l.id}>{l.orderIndex}. {l.titleArabic}</option>))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">أسئلة اختر (MCQ)</label>
          <input type="number" min={0} max={30} value={mcqCount} onChange={(e) => setMcqCount(Number(e.target.value))} className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">مسائل مقالية</label>
          <input type="number" min={0} max={20} value={essayCount} onChange={(e) => setEssayCount(Number(e.target.value))} className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-black" />
        </div>
      </div>

      {units.length === 0 && (
        <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
          <span>لم تقم بتقسيم وحدات هذا الصف بعد في مستكشف المنهج.</span>
          <Link href="/library" className="min-h-[44px] px-3 inline-flex items-center rounded-xl bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] font-black shrink-0">تقسيم المنهج الآن ↗</Link>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-slate-500">نص برومبت الواجب الموجه إلى NotebookLM (يمكنك تعديله)</label>
        <textarea rows={4} value={editablePrompt} onChange={(e) => setEditablePrompt(e.target.value)} className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-bold leading-relaxed" />
      </div>

      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
        <label className="block text-[11px] font-bold text-slate-500">٢. الصق رد NotebookLM هنا لتحويله إلى واجب تفاعلي للطالب</label>
        <textarea rows={4} value={notebookReply} onChange={(e) => setNotebookReply(e.target.value)} placeholder="الصق رد أسئلة الواجب من NotebookLM هنا..." className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-xs font-bold leading-relaxed" />
        <button type="button" onClick={handlePublishOnlineHomework} className="w-full min-h-[48px] rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-sm font-black cursor-pointer">
          {publishedSuccess ? "✓ تم نشر الواجب في بوابة الطالب" : "نشر الواجب للطلاب"}
        </button>
      </div>
    </div>
  );
}
