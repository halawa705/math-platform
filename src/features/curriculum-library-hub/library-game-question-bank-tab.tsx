"use client";

/**
 * @file library-game-question-bank-tab.tsx
 * @description تبويب تغذية «بنك أسئلة الألعاب» في المكتبة: يلصق المعلم رد NotebookLM الخام،
 * فيستخلص الموقع تلقائياً أسئلة الاختيار النظيفة فقط (بدون رسومات أو براهين معقدة) ويحفظها لتطبيق الطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { useState } from "react";
import { loadEnabledGradesSSOT } from "@/core/ssot/teacher-identity-ssot";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import { parseNotebookLMExamQuestionsToIR } from "@math-pdf-core/ingestion/notebooklm-exam-questions-parser";

export const MODULE_ID_LIBRARY_GAME_QUESTION_BANK_TAB =
  "library_game_question_bank_tab" as const;

export default function LibraryGameQuestionBankTab() {
  const [grades] = useState(() => loadEnabledGradesSSOT());
  const [gradeId, setGradeId] = useState<string>(() => loadEnabledGradesSSOT()[0]?.id || "prep-3");
  const [lessonTitleAr, setLessonTitleAr] = useState<string>("");
  const [rawReply, setRawReply] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleExtractAndSave = async () => {
    const trimmedReply = rawReply.trim();
    if (!trimmedReply) {
      setStatusMsg("⚠️ الصق رد NotebookLM أولاً قبل الاستخلاص.");
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const stage = gradeId.startsWith("prim")
        ? "primary"
        : gradeId.startsWith("sec")
          ? "secondary"
          : "preparatory";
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
        body: JSON.stringify({
          gradeId,
          lessonTitleAr: lessonTitleAr.trim() || "تدريبات الدرس",
          questions: parsed,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        extractedCount?: number;
        savedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.success) {
        setStatusMsg(`⚠️ ${data.error || "تعذر حفظ أسئلة الألعاب في قاعدة البيانات."}`);
        return;
      }
      setStatusMsg(
        `✓ تم فحص ${parsed.length} سؤال واستخلاص وحفظ ${data.savedCount ?? data.extractedCount ?? 0} سؤال خفيف ونظيف في بنك الألعاب (دون الرسومات أو الأسئلة المعقدة).`
      );
      setRawReply("");
    } catch {
      setStatusMsg("⚠️ تعذر الاتصال بالخادم أثناء حفظ أسئلة الألعاب.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${PLATFORM_UI_SSOT.card} p-4 sm:p-5 space-y-3`}>
      <div>
        <h2 className={PLATFORM_UI_SSOT.sectionTitle}>🎮 تغذية بنك أسئلة الألعاب من NotebookLM</h2>
        <p className={PLATFORM_UI_SSOT.mutedHint}>
          الصق أي رد من NotebookLM هنا، وسيختار النظام تلقائياً أسئلة «اختر» المباشرة والنظيفة فقط لتصل لتطبيق الطالب بأقل حجم ممكن.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-extrabold text-[var(--text-secondary)]">الصف الدراسي</span>
          <select
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
            className={PLATFORM_UI_SSOT.input}
          >
            {grades.map((g) => (
              <option key={g.id} value={g.id}>{g.nameArabic}</option>
            ))}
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
          rows={6}
          value={rawReply}
          onChange={(e) => setRawReply(e.target.value)}
          placeholder="الصق رد الأسئلة من NotebookLM هنا..."
          className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs sm:text-sm font-bold leading-relaxed outline-none focus:border-[var(--brand-gold)]"
        />
      </label>

      <button
        type="button"
        disabled={busy}
        onClick={handleExtractAndSave}
        className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-60`}
      >
        {busy ? "جاري التنقية والحفظ..." : "⚡ استخلاص وحفظ أسئلة الألعاب النظيفة"}
      </button>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)]">
          {statusMsg}
        </div>
      )}
    </section>
  );
}
