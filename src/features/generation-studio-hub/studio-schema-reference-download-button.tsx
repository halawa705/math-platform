"use client";

/**
 * @file studio-schema-reference-download-button.tsx
 * @description زر ذري لتحميل «ملف مرجع صيغ الرسوم الهندسية والبيانية لـ NotebookLM» بضغطة واحدة
 * مع رسالة إرشادية موجزة ومناسبة لشاشات الموبايل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import { useState } from "react";
import {
  buildNotebookLMFigureSchemaReferenceMarkdown,
  NOTEBOOKLM_SCHEMA_REFERENCE_FILENAME,
} from "@math-pdf-core/prompts/notebooklm-figure-schema-reference-generator";

export const MODULE_ID_STUDIO_SCHEMA_REFERENCE_DOWNLOAD_BUTTON =
  "studio_schema_reference_download_button" as const;

export default function StudioSchemaReferenceDownloadButton() {
  const [downloadedFeedback, setDownloadedFeedback] = useState<boolean>(false);

  const handleDownload = () => {
    const content = buildNotebookLMFigureSchemaReferenceMarkdown();
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = NOTEBOOKLM_SCHEMA_REFERENCE_FILENAME;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedFeedback(true);
    setTimeout(() => setDownloadedFeedback(false), 4500);
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      title="ارفع هذا الملف مرة واحدة كمصدر ثابت داخل دفتر NotebookLM ليحفظ صيغ كل الأشكال الهندسية والدوائر والرسوم البيانية دون أن يقتبس منه أي سؤال"
      className={`min-h-[40px] px-3 rounded-xl border text-xs font-black cursor-pointer transition-all shrink-0 ${
        downloadedFeedback
          ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200"
          : "bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border-[var(--brand-gold)]/45  text-[var(--brand-primary)]  hover:bg-[var(--bg-surface-muted)]"
      }`}
    >
      {downloadedFeedback
        ? "✓ تم تحميل مرجع الصيغ — ارفعه في NotebookLM"
        : "📘 تحميل مرجع صيغ الرسوم لـ NotebookLM"}
    </button>
  );
}
