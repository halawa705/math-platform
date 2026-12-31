"use client";

/**
 * @file student-published-remedial-worksheets-card.tsx
 * @description عرض أوراق المراجعة العلاجية المخصصة التي نشرها المعلم لصف الطالب،
 * مع إمكانية استعراض الأسئلة داخل الموقع أو طباعتها/حفظها كملف A4 أبيض للحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { useEffect, useState } from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import { sanitizeRawSvgMarkupForEmbed } from "@math-pdf-core/pdf-layout-engine/svg-raw-markup-sanitizer";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import {
  loadPublishedRemedialWorksheetsForGradeSSOT,
  printStudentRemedialWorksheetA4,
  PUBLISHED_REMEDIAL_WORKSHEETS_UPDATED_EVENT,
  refreshPublishedRemedialWorksheetsFromSupabaseSSOT,
  type PublishedRemedialWorksheetRecord,
} from "@/core/ssot/published-remedial-worksheets-ssot";

export const MODULE_ID_STUDENT_PUBLISHED_REMEDIAL_WORKSHEETS_CARD =
  "student_published_remedial_worksheets_card" as const;

const CHOICE_LETTERS = ["أ", "ب", "جـ", "د"] as const;

export interface StudentPublishedRemedialWorksheetsCardProps {
  readonly gradeId?: string;
  readonly compactIfEmpty?: boolean;
}

export default function StudentPublishedRemedialWorksheetsCard({
  gradeId,
  compactIfEmpty = false,
}: StudentPublishedRemedialWorksheetsCardProps) {
  const [items, setItems] = useState<readonly PublishedRemedialWorksheetRecord[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setItems(loadPublishedRemedialWorksheetsForGradeSSOT(gradeId));
    sync();
    void refreshPublishedRemedialWorksheetsFromSupabaseSSOT();
    window.addEventListener(PUBLISHED_REMEDIAL_WORKSHEETS_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PUBLISHED_REMEDIAL_WORKSHEETS_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [gradeId]);

  if (items.length === 0) {
    if (compactIfEmpty) return null;
    return (
      <div className="p-6 rounded-2xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-hairline)] text-center text-xs font-bold text-[var(--text-secondary)]">
        لا توجد أوراق مراجعة منشورة لصفك حالياً.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
          <PlatformVectorIcon name="zap" className="w-4 h-4 text-[var(--brand-gold)]" />
          <span>أوراق مراجعة وتثبيت المهارات ({items.length})</span>
        </h3>
        <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] text-[10px] font-black">
          مخصصة لصفك
        </span>
      </div>

      <div className="space-y-2.5">
        {items.map((rec) => {
          const isOpen = expandedId === rec.id;
          const dateStr = new Date(rec.publishedAtIso).toLocaleDateString("ar-EG", {
            month: "short",
            day: "numeric",
          });
          return (
            <div
              key={rec.id}
              className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)]/65 border border-[var(--brand-gold)]/35 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate">
                    {rec.titleAr}
                  </div>
                  <div className="text-[11px] font-bold text-[var(--text-secondary)] mt-0.5 truncate">
                    {rec.branchNameAr} • {rec.questionsCount} سؤال • نُشرت {dateStr}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : rec.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
                  >
                    <PlatformVectorIcon name="eye" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                    <span>{isOpen ? "إخفاء" : "عرض وحل"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => printStudentRemedialWorksheetA4(rec)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--hero-bg)] text-[var(--hero-fg)] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <PlatformVectorIcon name="printer" className="w-3.5 h-3.5 text-[var(--brand-gold)]" />
                    <span>طباعة / PDF</span>
                  </button>
                </div>
              </div>

              {isOpen && (
                <ol className="space-y-2 pt-2 border-t border-[var(--border-hairline)] text-xs">
                  {rec.questions.map((q) => (
                    <li
                      key={q.displayOrder}
                      className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5"
                    >
                      <div className="font-black text-[var(--text-primary)]">
                        س{q.displayOrder}:{" "}
                        <SafeKaTeXBiDiMathRenderer text={q.promptAr} />
                      </div>
                      {q.figureSvgMarkup && (
                        <div
                          className="my-2 p-2 rounded-xl bg-white border border-slate-200 max-w-[280px] mx-auto flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeRawSvgMarkupForEmbed(q.figureSvgMarkup),
                          }}
                        />
                      )}
                      {q.choicesAr && q.choicesAr.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                          {q.choicesAr.map((c, idx) => (
                            <span key={idx}>
                              ({CHOICE_LETTERS[idx] ?? idx + 1}){" "}
                              <SafeKaTeXBiDiMathRenderer text={c} />
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
