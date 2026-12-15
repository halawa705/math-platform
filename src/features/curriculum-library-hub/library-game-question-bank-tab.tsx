"use client";

/**
 * @file library-game-question-bank-tab.tsx
 * @description تبويب تغذية وإدارة «بنك أسئلة الألعاب» في المكتبة: يلصق المعلم رد NotebookLM الخام،
 * فيستخلص الموقع تلقائياً أسئلة الاختيار النظيفة فقط مع عرض عدد الأسئلة المخزنة وإمكانية حذف أي سؤال.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import { useCallback, useEffect, useState } from "react";
import { loadEnabledGradesSSOT } from "@/core/ssot/teacher-identity-ssot";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import { parseNotebookLMExamQuestionsToIR } from "@math-pdf-core/ingestion/notebooklm-exam-questions-parser";

export const MODULE_ID_LIBRARY_GAME_QUESTION_BANK_TAB =
  "library_game_question_bank_tab" as const;

interface StoredGameQuestionItem {
  readonly id: string;
  readonly grade_id: string;
  readonly lesson_title_ar: string;
  readonly prompt_ar: string;
}

export default function LibraryGameQuestionBankTab() {
  const [grades] = useState(() => loadEnabledGradesSSOT());
  const [gradeId, setGradeId] = useState<string>(() => loadEnabledGradesSSOT()[0]?.id || "prep-3");
  const [lessonTitleAr, setLessonTitleAr] = useState<string>("");
  const [rawReply, setRawReply] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [storedItems, setStoredItems] = useState<readonly StoredGameQuestionItem[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);

  const loadStoredQuestions = useCallback(async (targetGradeId: string) => {
    setLoadingList(true);
    try {
      const res = await fetch(`/api/game-bank/sync?gradeId=${encodeURIComponent(targetGradeId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: readonly StoredGameQuestionItem[] };
      if (Array.isArray(data.items)) setStoredItems(data.items);
    } catch {
      // ignore network error
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadStoredQuestions(gradeId);
  }, [gradeId, loadStoredQuestions]);

  const handleExtractAndSave = async () => {
    const trimmedReply = rawReply.trim();
    if (!trimmedReply) {
      setStatusMsg("⚠️ الصق رد NotebookLM أولاً قبل الاستخلاص.");
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const stage = gradeId.startsWith("prim") ? "primary" : gradeId.startsWith("sec") ? "secondary" : "preparatory";
      const parsed = parseNotebookLMExamQuestionsToIR({
        rawText: trimmedReply,
        branchId: "algebra",
        unitId: "game-bank-unit",
        lessonId: "game-bank-lesson",
        lessonTitleArabic: lessonTitleAr.trim() || "تدريبات الدرس",
        gradeId,
        stage,
        notationLanguage: "arabic",
        numeralMode: "western",
      });
      if (parsed.length === 0) {
        setStatusMsg("⚠️ لم يتم التعرف على أسئلة اختيار واضحة في النص الملصق.");
        return;
      }

      const res = await fetch("/api/game-bank/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gradeId, lessonTitleAr: lessonTitleAr.trim() || "تدريبات الدرس", questions: parsed }),
      });
      const data = (await res.json()) as { success?: boolean; extractedCount?: number; savedCount?: number; error?: string };
      if (!res.ok || !data.success) {
        setStatusMsg(`⚠️ ${data.error || "تعذر حفظ أسئلة الألعاب في قاعدة البيانات."}`);
        return;
      }
      setStatusMsg(`✓ تم فحص ${parsed.length} سؤال واستخلاص وحفظ ${data.savedCount ?? data.extractedCount ?? 0} سؤال خفيف ونظيف في بنك الألعاب.`);
      setRawReply("");
      await loadStoredQuestions(gradeId);
    } catch {
      setStatusMsg("⚠️ تعذر الاتصال بالخادم أثناء حفظ أسئلة الألعاب.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      const res = await fetch(`/api/game-bank/sync?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        setStoredItems((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      // ignore delete error
    }
  };

  return (
    <div className="space-y-4">
      <section className={`${PLATFORM_UI_SSOT.card} p-4 sm:p-5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={PLATFORM_UI_SSOT.sectionTitle}>🎮 تغذية بنك أسئلة الألعاب من NotebookLM</h2>
            <p className={PLATFORM_UI_SSOT.mutedHint}>
              الصق أي رد من NotebookLM هنا، وسيختار النظام تلقائياً أسئلة «اختر» المباشرة والنظيفة فقط لتصل لتطبيق الطالب بأقل حجم ممكن.
            </p>
          </div>
          <span className={PLATFORM_UI_SSOT.pillBadge}>
            {loadingList ? "جاري العد..." : `المخزن لهذا الصف: ${storedItems.length} سؤال`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-extrabold text-[var(--text-secondary)]">الصف الدراسي</span>
            <select value={gradeId} onChange={(e) => setGradeId(e.target.value)} className={PLATFORM_UI_SSOT.input}>
              {grades.map((g) => (<option key={g.id} value={g.id}>{g.nameArabic}</option>))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-extrabold text-[var(--text-secondary)]">اسم الدرس</span>
            <input
              type="text"
              value={lessonTitleAr}
              onChange={(e) => setLessonTitleAr(e.target.value)}
              placeholder="مثال: حل معادلتين في متغيرين"
              className={PLATFORM_UI_SSOT.input}
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-extrabold text-[var(--text-secondary)]">رد NotebookLM الخام</span>
          <textarea
            rows={5}
            value={rawReply}
            onChange={(e) => setRawReply(e.target.value)}
            placeholder="الصق رد الأسئلة من NotebookLM هنا..."
            className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs sm:text-sm font-bold leading-relaxed outline-none focus:border-[var(--brand-gold)]"
          />
        </label>

        <button type="button" disabled={busy} onClick={handleExtractAndSave} className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-60`}>
          {busy ? "جاري التنقية والحفظ..." : "⚡ استخلاص وحفظ أسئلة الألعاب النظيفة"}
        </button>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)]">
            {statusMsg}
          </div>
        )}
      </section>

      {storedItems.length > 0 && (
        <section className={`${PLATFORM_UI_SSOT.card} p-4 sm:p-5 space-y-2.5`}>
          <h3 className="text-sm font-black text-[var(--text-primary)]">الأسئلة المحفوظة حالياً في البنك ({storedItems.length})</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {storedItems.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-black text-[var(--brand-gold)]">{item.lesson_title_ar || "تدريبات عامة"}</div>
                  <div className="text-xs font-bold text-[var(--text-primary)] break-words">{item.prompt_ar}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteQuestion(item.id)}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-black cursor-pointer"
                >
                  حذف
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
