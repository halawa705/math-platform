"use client";

/**
 * @file student-personal-mistakes-notebook.tsx
 * @description كراسة أخطائي الشخصية للطالب: تجمع تلقائياً الأسئلة التي أخطأ فيها في اختباراته السابقة للمراجعة السريعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Printer, WifiOff } from "lucide-react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { ARABIC_CHOICE_LETTERS } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { renderQuestionFigureSvg } from "@math-pdf-core/pdf-layout-engine/question-figure-svg-renderer";
import { computeFigureAspectFromVertices } from "@math-pdf-core/pdf-layout-engine/question-figure-box-size";
import { loadAllPublishedExamsSSOT, resolveExamTermNumber } from "@/features/electronic-exams-hub/published-online-exams-store";
import { loadAllExamSubmissionsSSOT } from "@/features/teacher-home-dashboard/grade-honor-roll-ssot";
import {
  printStudentMistakesSheetA4,
  type PrintableStudentMistakeEntry,
} from "./student-mistakes-sheet-a4-printer";

export const MODULE_ID_STUDENT_PERSONAL_MISTAKES_NOTEBOOK =
  "student_personal_mistakes_notebook" as const;

const MISTAKES_OFFLINE_CACHE_PREFIX = "math_platform_student_mistakes_cache_v1:";

interface MistakeEntry extends PrintableStudentMistakeEntry {
  readonly canOpenExam: boolean;
}

function readOfflineMistakesCache(cleanCode: string): readonly MistakeEntry[] {
  if (typeof window === "undefined" || !cleanCode) return [];
  try {
    const raw = window.localStorage.getItem(`${MISTAKES_OFFLINE_CACHE_PREFIX}${cleanCode}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MistakeEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
  } catch {
    return [];
  }
}

export default function StudentPersonalMistakesNotebook({
  studentCode,
  studentNameAr,
  termFilter = "all",
  onOpenExamReview,
}: {
  readonly studentCode?: string;
  readonly studentNameAr?: string;
  readonly termFilter?: "all" | 1 | 2;
  readonly onOpenExamReview?: (examId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [cachedMistakes, setCachedMistakes] = useState<readonly MistakeEntry[]>([]);

  const cleanCode = (studentCode || "").trim().toUpperCase();

  const liveMistakes = useMemo<readonly MistakeEntry[]>(() => {
    if (!cleanCode) return [];
    const examsById = new Map(loadAllPublishedExamsSSOT().map((e) => [e.examId, e]));
    const subs = loadAllExamSubmissionsSSOT()
      .filter((s) => {
        if (s.studentCode.trim().toUpperCase() !== cleanCode) return false;
        if (termFilter === "all") return true;
        const exam = examsById.get(s.examId);
        return exam ? resolveExamTermNumber(exam) === termFilter : true;
      })
      .sort((a, b) => (b.submittedAtIso || "").localeCompare(a.submittedAtIso || ""));

    const list: MistakeEntry[] = [];
    for (const sub of subs) {
      const items = sub.resultJson?.items;
      const exam = examsById.get(sub.examId);
      if (!items || !exam) continue;
      for (const res of items) {
        if (res.isCorrect || res.pendingTeacherReview) continue;
        const q = exam.questions.find((item) => item.questionId === res.questionId);
        if (!q) continue;
        const ans = sub.answersJson?.[res.questionId];
        let studentAns = "لم تتم الإجابة";
        if (ans?.choiceIndex !== undefined && ans.choiceIndex !== null && q.mcqChoicesArabic) {
          const letter = ARABIC_CHOICE_LETTERS[ans.choiceIndex] ?? String(ans.choiceIndex + 1);
          const choiceText = q.mcqChoicesArabic[ans.choiceIndex] || "";
          studentAns = `(${letter}) ${choiceText}`.trim();
        } else if (ans?.text?.trim()) {
          studentAns = ans.text.trim();
        }
        const notationLanguage = q.notationLanguage ?? "english";
        const numeralMode = q.numeralMode ?? (notationLanguage === "arabic" ? "eastern" : "western");
        const hasSvgSource = Boolean(q.attachedGeometryFigure || q.graphSpec || q.rawSvgMarkup);
        const aspect = q.attachedGeometryFigure
          ? computeFigureAspectFromVertices(q.attachedGeometryFigure.vertices)
          : 1.45;
        const heightPx = Math.max(160, Math.min(235, Math.round(310 / aspect)));
        const figureSvg = hasSvgSource
          ? renderQuestionFigureSvg(q, {
              widthPx: 310,
              heightPx,
              numeralMode,
              notationLanguage,
              backgroundColorHex: "#FFFFFF",
              strokeColorHex: "#182644",
              accentColorHex: "#C68B2C",
            })
          : null;
        list.push({
          id: `${sub.examId}__${res.questionId}`,
          examId: sub.examId,
          examTitleAr: sub.examTitleAr || exam.titleAr,
          promptArabic: q.promptArabic,
          studentAnswerLabelAr: studentAns,
          notationLanguage,
          numeralMode,
          canOpenExam: true,
          figureSvg,
          imageUrl: q.imageUrl,
        });
        if (list.length >= 25) return list;
      }
    }
    return list;
  }, [cleanCode, termFilter]);

  useEffect(() => {
    if (!cleanCode) {
      setCachedMistakes([]);
      return;
    }
    if (liveMistakes.length > 0 && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          `${MISTAKES_OFFLINE_CACHE_PREFIX}${cleanCode}`,
          JSON.stringify(liveMistakes)
        );
      } catch {
        // storage quota fallback
      }
      setCachedMistakes(liveMistakes);
    } else {
      setCachedMistakes(readOfflineMistakesCache(cleanCode));
    }
  }, [cleanCode, liveMistakes]);

  const isOfflineSnapshot = liveMistakes.length === 0 && cachedMistakes.length > 0;
  const mistakes = liveMistakes.length > 0 ? liveMistakes : cachedMistakes;

  if (!studentCode || mistakes.length === 0) return null;

  return (
    <section className="platform-card rounded-3xl p-5 sm:p-6 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="flex-1 flex items-center justify-between gap-2 text-right cursor-pointer min-w-0"
        >
          <div className="space-y-0.5 min-w-0">
            <h3 className="text-sm sm:text-base font-black text-[var(--text-primary)] flex flex-wrap items-center gap-2">
              <span>📓</span>
              <span>كراسة أخطائي للمراجعة السريعة</span>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-black">
                {mistakes.length}
              </span>
              {isOfflineSnapshot && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 text-[10px] font-black">
                  <WifiOff className="w-3 h-3" />
                  <span>متاح بدون إنترنت</span>
                </span>
              )}
            </h3>
            <p className="text-[11px] font-bold text-[var(--text-secondary)]">
              أحدث الأسئلة التي أخطأت فيها من اختباراتك السابقة — محفوظة تلقائياً للمراجعة حتى بدون إنترنت
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>
      </div>

      {expanded && (
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              يمكنك طباعة الورقة أو حفظها كـ PDF لحلها بالورقة والقلم
            </span>
            <button
              type="button"
              onClick={() =>
                printStudentMistakesSheetA4({
                  studentCode: cleanCode,
                  studentNameAr,
                  entries: mistakes,
                })
              }
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة / حفظ PDF لورقة أخطائي</span>
            </button>
          </div>
          {mistakes.map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)]/70 border border-rose-500/20 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black text-[var(--brand-gold)]">
                  {m.examTitleAr}
                </span>
                {m.canOpenExam && onOpenExamReview && (
                  <button
                    type="button"
                    onClick={() => onOpenExamReview(m.examId)}
                    className="min-h-[38px] px-3 rounded-lg bg-[var(--hero-bg)] text-[var(--hero-fg)] text-[11px] font-black cursor-pointer"
                  >
                    مراجعة الحل في الاختبار ⬅
                  </button>
                )}
              </div>
              <div className="font-bold text-[var(--text-primary)] leading-relaxed">
                <SafeKaTeXBiDiMathRenderer
                  text={m.promptArabic}
                  numeralMode={m.numeralMode}
                  notationLanguage={m.notationLanguage}
                />
              </div>
              {m.figureSvg ? (
                <div
                  className="w-full max-w-[350px] mx-auto p-2 rounded-xl bg-white border border-slate-200 flex justify-center overflow-hidden [&>svg]:max-w-full [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{ __html: m.figureSvg }}
                />
              ) : m.imageUrl ? (
                <div className="w-full max-w-[350px] mx-auto p-2 rounded-xl bg-white border border-slate-200 flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.imageUrl} alt="رسم السؤال" className="max-h-48 w-auto object-contain rounded-lg" />
                </div>
              ) : null}
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                إجابتك المسجلة:{" "}
                <SafeKaTeXBiDiMathRenderer
                  text={m.studentAnswerLabelAr}
                  numeralMode={m.numeralMode}
                  notationLanguage={m.notationLanguage}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
