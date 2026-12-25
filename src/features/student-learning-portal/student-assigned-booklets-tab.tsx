"use client";

/**
 * @file student-assigned-booklets-tab.tsx
 * @description تبويب المذكرات والمراجعات وأوراق العمل المعزولة لصف الطالب فقط (100% عزل للصف)،
 * مع الضغط على اسم أي ملف لتصييره والمذاكرة أونلاين أو طباعته/تصديره PDF مباشرة داخل الموقع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 170 سطراً).
 */

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Star } from "lucide-react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import {
  STUDENT_FAVORITE_BOOKLETS_UPDATED_EVENT,
  loadFavoriteBookletIdsSSOT,
  toggleFavoriteBookletIdSSOT,
} from "@/features/curriculum-library-hub/student-favorite-booklets-store";
import { EGYPTIAN_MATH_GRADES_SSOT } from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import {
  IDENTITY_UPDATED_EVENT_NAME,
  loadTeacherIdentitySSOT,
  type AcademicTermNumber,
} from "@/core/ssot/teacher-identity-ssot";
import {
  OVERMATH_DRIVE_UPDATED_EVENT,
  filterVaultDocumentsForStudentGrade,
  loadOvermathDriveArchive,
  pullVaultArchiveFromSupabaseCloud,
  type OvermathDriveArchivedRecord,
  type VaultDocumentKind,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import StudentPublishedRemedialWorksheetsCard from "./student-published-remedial-worksheets-card";
import StudentGradePocketFormulasCard from "./student-grade-pocket-formulas-card";
import {
  resolveVaultWorksheetSubMode,
  WORKSHEET_SUBMODE_BADGE_MAP,
} from "@/features/curriculum-library-hub/vault-worksheet-submode-badge-resolver";

const DriveArchivePreviewModal = dynamic(
  () => import("@/features/curriculum-library-hub/drive-archive-preview-modal"),
  { ssr: false }
);

export const MODULE_ID_STUDENT_ASSIGNED_BOOKLETS_TAB =
  "student_assigned_booklets_tab" as const;

type StudentVaultCategory = "all" | "favorites" | "booklet" | "reviews" | "worksheet" | "laws_encyclopedia";

const KIND_LABELS: Readonly<Record<VaultDocumentKind, string>> = {
  booklet: "مذكرة درس",
  monthly_review: "مراجعة شهرية",
  final_review: "مراجعة نهائية",
  worksheet: "ورقة عمل",
  exam: "اختبار",
  exam_forms: "نماذج امتحانية",
};

export default function StudentAssignedBookletsTab({
  gradeId,
  studentCode,
}: {
  readonly gradeId?: string;
  readonly studentCode?: string;
}) {
  const [allRecords, setAllRecords] = useState<readonly OvermathDriveArchivedRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<readonly string[]>([]);
  const [activeTerm, setActiveTerm] = useState<AcademicTermNumber>(() =>
    loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1
  );
  const [category, setCategory] = useState<StudentVaultCategory>("all");
  const [previewRecord, setPreviewRecord] = useState<OvermathDriveArchivedRecord | null>(null);
  const [defaultModalMode, setDefaultModalMode] = useState<"questions_only" | "questions_with_answers">("questions_only");

  useEffect(() => {
    const syncLocal = () => setAllRecords(loadOvermathDriveArchive());
    const syncTerm = () =>
      setActiveTerm(loadTeacherIdentitySSOT().activeTermNumber === 2 ? 2 : 1);
    const syncFavorites = () => setFavoriteIds(loadFavoriteBookletIdsSSOT(studentCode));
    syncLocal();
    syncTerm();
    syncFavorites();
    void pullVaultArchiveFromSupabaseCloud().then((merged) => setAllRecords(merged));
    window.addEventListener(OVERMATH_DRIVE_UPDATED_EVENT, syncLocal);
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, syncTerm);
    window.addEventListener(STUDENT_FAVORITE_BOOKLETS_UPDATED_EVENT, syncFavorites);
    window.addEventListener("storage", syncLocal);
    window.addEventListener("storage", syncTerm);
    return () => {
      window.removeEventListener(OVERMATH_DRIVE_UPDATED_EVENT, syncLocal);
      window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, syncTerm);
      window.removeEventListener(STUDENT_FAVORITE_BOOKLETS_UPDATED_EVENT, syncFavorites);
      window.removeEventListener("storage", syncLocal);
      window.removeEventListener("storage", syncTerm);
    };
  }, [studentCode]);

  const gradeName = useMemo(
    () => EGYPTIAN_MATH_GRADES_SSOT.find((g) => g.id === gradeId)?.nameArabic,
    [gradeId]
  );

  const gradeRecords = useMemo(
    () =>
      filterVaultDocumentsForStudentGrade({
        records: allRecords,
        gradeId,
        gradeNameAr: gradeName,
        category: category === "favorites" ? "all" : category,
        termNumber: activeTerm,
      }),
    [allRecords, gradeId, gradeName, category, activeTerm]
  );

  const visibleRecords = useMemo(
    () =>
      category === "favorites"
        ? gradeRecords.filter((r) => favoriteIds.includes(r.id))
        : gradeRecords,
    [category, gradeRecords, favoriteIds]
  );

  const openDocument = (
    doc: OvermathDriveArchivedRecord,
    mode: "questions_only" | "questions_with_answers"
  ) => {
    setDefaultModalMode(mode);
    setPreviewRecord(doc);
  };

  return (
    <div className="space-y-4">
      <StudentGradePocketFormulasCard gradeId={gradeId} />
      <StudentPublishedRemedialWorksheetsCard gradeId={gradeId} compactIfEmpty />

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-1">
        <span className="px-3 py-1.5 rounded-xl bg-[var(--brand-gold)]/15 text-[var(--brand-gold)] border border-[var(--brand-gold)]/35 text-[11px] font-black shrink-0">
          {activeTerm === 2 ? "الفصل الدراسي الثاني" : "الفصل الدراسي الأول"}
        </span>
        {([
          { id: "all", label: "الكل" },
          { id: "favorites", label: `⭐ المفضلة${favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ""}` },
          { id: "booklet", label: "المذكرات" },
          { id: "reviews", label: "المراجعات" },
          { id: "laws_encyclopedia", label: "📐 موسوعة القوانين" },
          { id: "worksheet", label: "أوراق العمل" },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-black cursor-pointer shrink-0 transition-colors ${
              category === tab.id
                ? "bg-[var(--hero-bg)] text-[var(--hero-fg)]"
                : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleRecords.length === 0 ? (
        <div className="p-8 rounded-3xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] text-center space-y-2">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-[var(--bg-surface-muted)] text-[var(--brand-gold)] flex items-center justify-center">
            <PlatformVectorIcon name="book" className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-black text-[var(--text-primary)]">
            {category === "favorites"
              ? "قائمة المفضلة فارغة حالياً"
              : "لا توجد ملفات محفوظة لصفك في هذا القسم بعد"}
          </h3>
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            {category === "favorites"
              ? "اضغط على أيقونة النجمة ⭐ في أي مذكرة لحفظها هنا للرجوع السريع ليلة الامتحان."
              : "ستظهر المذكرات والمراجعات وأوراق العمل الخاصة بصفك هنا فور حفظها من المعلم."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleRecords.map((bk) => {
            const isFav = favoriteIds.includes(bk.id);
            const wsSubMode = bk.docKind === "worksheet" ? resolveVaultWorksheetSubMode(bk) : null;
            const isLawsRef = wsSubMode === "laws_encyclopedia";
            const wsBadgeMeta = wsSubMode ? WORKSHEET_SUBMODE_BADGE_MAP[wsSubMode] : null;
            return (
            <div
              key={bk.id}
              className="p-4 rounded-2xl platform-card flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                      isLawsRef
                        ? "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200"
                        : "bg-[var(--brand-gold)]/15 text-[var(--brand-gold)]"
                    }`}>
                      {isLawsRef
                        ? "📐 موسوعة قوانين • مرجع ثابت"
                        : wsBadgeMeta
                          ? wsBadgeMeta.label
                          : KIND_LABELS[bk.docKind] || "ملف دراسي"}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] text-[10px] font-bold">
                      {bk.branchAr}
                    </span>
                    <span className="text-[10px] font-bold text-[var(--text-secondary)]">
                      {bk.pagesCount} صفحة
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={isFav ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                    onClick={() => setFavoriteIds(toggleFavoriteBookletIdSSOT(bk.id, studentCode))}
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      isFav
                        ? "bg-[var(--brand-gold)]/15 border-[var(--brand-gold)]/55 text-[var(--brand-gold)]"
                        : "bg-[var(--bg-surface-muted)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--brand-gold)]"
                    }`}
                  >
                    <Star className={`w-4 h-4 ${isFav ? "fill-current" : ""}`} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openDocument(bk, "questions_only")}
                  className="text-right text-sm font-black mt-2 text-[var(--text-primary)] hover:text-[var(--brand-primary)] cursor-pointer block w-full"
                >
                  {bk.titleAr}
                </button>
              </div>
              {isLawsRef ? (
                <button
                  type="button"
                  onClick={() => openDocument(bk, "questions_only")}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>📐</span>
                  <span>فتح مرجع القوانين / طباعة PDF</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openDocument(bk, "questions_with_answers")}
                    className="min-h-[42px] px-2.5 rounded-xl bg-[var(--hero-bg)] hover:opacity-95 text-[var(--hero-fg)] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>📖</span>
                    <span>مذاكرة أونلاين</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDocument(bk, "questions_only")}
                    className="min-h-[42px] px-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] hover:border-[var(--brand-gold)]/50 text-[var(--text-primary)] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>📄</span>
                    <span>نسخة PDF</span>
                  </button>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {previewRecord && (
        <DriveArchivePreviewModal
          record={previewRecord}
          isStudentView
          defaultAnswerMode={defaultModalMode}
          onClose={() => setPreviewRecord(null)}
        />
      )}
    </div>
  );
}
