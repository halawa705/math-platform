"use client";

/**
 * @file studio-worksheet-laws-publish-bar.tsx
 * @description شريط ذري لنشر «موسوعة القوانين» مباشرةً في حساب طلاب الصف كمرجع ثابت قبل الامتحان (بدون أسئلة).
 * يُحفظ داخل خزينة المنصة السحابية بوسم `laws_encyclopedia` ليظهر فورياً في قسم «موسوعة القوانين» لدى الطلاب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import { useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import {
  loadPersistedPDFPrintSettingsSSOT,
  PRINT_FONT_FAMILIES_SSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { getActiveTermNumberSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  deleteDocumentFromOvermathDriveVault,
  saveDocumentToOvermathDriveVaultAsync,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";

export const MODULE_ID_STUDIO_WORKSHEET_LAWS_PUBLISH_BAR =
  "studio_worksheet_laws_publish_bar" as const;

export interface StudioWorksheetLawsPublishBarProps {
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly branchId: MathBranchId;
  readonly branchNameAr: string;
  readonly unitTitleAr: string;
  readonly lessonsScopeAr: string;
  readonly rawReply: string;
  readonly notationLanguage: MathNotationLanguage;
  readonly parsedQuestions: readonly PrintableMathQuestionItem[];
}

export default function StudioWorksheetLawsPublishBar({
  gradeId,
  gradeNameAr,
  branchId,
  branchNameAr,
  unitTitleAr,
  lessonsScopeAr,
  rawReply,
  notationLanguage,
  parsedQuestions,
}: StudioWorksheetLawsPublishBarProps) {
  const [publishedDocId, setPublishedDocId] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const hasLaws = parsedQuestions.some(
    (q) => Boolean(q.isLawsOnlyAnchor) || Boolean(q.worksheetLawsTables && q.worksheetLawsTables.length > 0)
  );
  if (parsedQuestions.length === 0 || !hasLaws) return null;

  const handlePublish = async () => {
    setIsPublishing(true);
    setStatusMsg(null);
    try {
      const cleanScope = lessonsScopeAr.replace(/^موسوعة\s*القوانين\s*[—\-:]\s*/, "").trim() || lessonsScopeAr;
      const baseTitleAr = `موسوعة القوانين — ${cleanScope}`;
      const settings = loadPersistedPDFPrintSettingsSSOT();
      const fontMeta = PRINT_FONT_FAMILIES_SSOT[settings.fontFamilyId];
      const { record, cloudSynced } = await saveDocumentToOvermathDriveVaultAsync({
        titleAr: baseTitleAr,
        docKind: "worksheet",
        worksheetSubMode: "laws_encyclopedia",
        branchAr: branchNameAr || "الرياضيات",
        gradeAr: gradeNameAr,
        gradeId,
        unitAr: unitTitleAr.trim() || undefined,
        termNumber: getActiveTermNumberSSOT(),
        pagesCount: Math.max(1, parsedQuestions.length),
        fontUsed: `${fontMeta.nameArabic.split("—")[0].trim()} ${settings.exactFontSizePt}pt`,
        rawSourcePayload: {
          sourceTabId: "worksheet",
          worksheetSubMode: "laws_encyclopedia",
          branchId,
          branchNameAr: branchNameAr || "الرياضيات",
          gradeId,
          unitTitleAr: unitTitleAr.trim() || undefined,
          lessonTitleAr: cleanScope,
          baseTitleAr,
          singleReply: rawReply,
          notationLanguage,
          numeralMode: settings.numeralMode,
          essayAnswerLinesCount: 0,
        },
        questions: parsedQuestions,
        settings,
      });
      setPublishedDocId(record.id);
      setStatusMsg(
        cloudSynced
          ? `✓ تم النشر في حساب طلاب ${gradeNameAr} كمرجع قوانين ثابت.`
          : "⚠️ حُفظت الموسوعة محلياً فقط — تعذر الاتصال بالسحابة الآن."
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = () => {
    if (!publishedDocId) return;
    deleteDocumentFromOvermathDriveVault(publishedDocId);
    setPublishedDocId(null);
    setStatusMsg(null);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/25 border border-indigo-300/70 dark:border-indigo-800/60 flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0 flex items-center gap-2">
        <span className="w-8 h-8 rounded-xl bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
          <PlatformVectorIcon name="book" className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-black text-[var(--text-primary)] truncate">
            {publishedDocId
              ? `تم نشر موسوعة القوانين لطلاب ${gradeNameAr}`
              : `نشر موسوعة القوانين كمرجع ثابت لطلاب ${gradeNameAr}`}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-secondary)] truncate">
            {statusMsg || "تظهر في حساب الطالب داخل قسم «📐 موسوعة القوانين» قبل الامتحان (بدون أسئلة)."}
          </div>
        </div>
      </div>

      {publishedDocId ? (
        <button
          type="button"
          onClick={handleUnpublish}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-black text-rose-700 dark:text-rose-300 cursor-pointer shrink-0"
        >
          تراجع عن النشر
        </button>
      ) : (
        <button
          type="button"
          disabled={isPublishing}
          onClick={() => void handlePublish()}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs disabled:opacity-50"
        >
          <PlatformVectorIcon name="rocket" className="w-3.5 h-3.5" />
          <span>{isPublishing ? "جارٍ النشر..." : "📌 نشر كمرجع ثابت للطلاب"}</span>
        </button>
      )}
    </div>
  );
}
