"use client";

/**
 * @file settings-google-drive-bridge-card.tsx
 * @description بطاقة إعداد واختبار ربط Google Drive لحساب `overmath.math@gmail.com`
 * مع نسخ سكربت التنظيم الهرمي (منصة الفارس / الترم / النوع / الصف الدراسي).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { useState } from "react";
import type { OwnerTeacherIdentity } from "@/core/ssot/teacher-identity-ssot";
import { OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL } from "@/features/curriculum-library-hub/overmath-google-drive-vault";

export const MODULE_ID_SETTINGS_GOOGLE_DRIVE_BRIDGE_CARD =
  "settings_google_drive_bridge_card" as const;

const APPS_SCRIPT_CODE = `function getOrCreateFolder(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, service: "Overmath Drive Bridge" }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || "{}");
    if (data.testOnly) {
      return ContentService.createTextOutput(JSON.stringify({ ok: true, message: "Connected" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (data.action === "delete") {
      var ids = data.fileIds || [];
      var deletedCount = 0;
      for (var i = 0; i < ids.length; i++) {
        if (!ids[i]) continue;
        try { DriveApp.getFileById(String(ids[i])).setTrashed(true); deletedCount++; } catch (errDel) {}
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true, deletedCount: deletedCount }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    var root = getOrCreateFolder(DriveApp.getRootFolder(), "منصة الفارس");
    var term = getOrCreateFolder(root, data.termFolderAr || "الترم الأول");
    var cat = getOrCreateFolder(term, data.categoryFolderAr || "المذكرات");
    var grade = getOrCreateFolder(cat, data.gradeFolderAr || "صفوف عامة");
    var unit = getOrCreateFolder(grade, data.unitFolderAr || "عام - كل الوحدات");
    if (data.existingFileId) {
      try { DriveApp.getFileById(String(data.existingFileId)).setTrashed(true); } catch (errPrev) {}
    }
    var safeTitle = String(data.titleAr || "مستند رياضيات").replace(/[\\\\/:*?"<>|]/g, "-").slice(0, 150);
    var fileName = safeTitle + ".pdf";
    var blob;
    try {
      blob = Utilities.newBlob(data.htmlContent || "", "text/html", safeTitle + ".html")
        .getAs("application/pdf").setName(fileName);
    } catch (err) {
      fileName = safeTitle + ".html";
      blob = Utilities.newBlob(data.htmlContent || "", "text/html", fileName);
    }
    var old = unit.getFilesByName(fileName);
    while (old.hasNext()) old.next().setTrashed(true);
    var file = unit.createFile(blob);
    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      fileId: file.getId(),
      fileUrl: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      folderPath: ["منصة الفارس", data.termFolderAr, data.categoryFolderAr, data.gradeFolderAr, data.unitFolderAr].join(" / ")
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export default function SettingsGoogleDriveBridgeCard({
  identity,
  onChange,
}: {
  readonly identity: OwnerTeacherIdentity;
  readonly onChange: (next: OwnerTeacherIdentity) => void;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [testStatus, setTestStatus] = useState<{ readonly ok: boolean; readonly text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const url = identity.googleDriveWebhookUrl ?? "";

  const handleCopyCode = () => {
    if (typeof navigator !== "undefined") void navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestStatus(null);
    try {
      const res = await fetch("/api/drive/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: url, testOnly: true }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      setTestStatus(
        res.ok && data.success
          ? { ok: true, text: `✓ تم الاتصال بنجاح بحساب ${OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL}` }
          : { ok: false, text: `⚠️ ${data.error || "فشل الاتصال بالجسر"}` }
      );
    } catch {
      setTestStatus({ ok: false, text: "⚠️ تعذر اختبار الاتصال حالياً" });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-3 pt-2 text-xs">
      <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-1 font-bold">
        <div>📧 الحساب المستهدف: <span className="font-mono text-[var(--brand-primary)]">{OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL}</span></div>
        <div className="text-[11px] text-slate-600 dark:text-slate-300">
          📁 التنظيم التلقائي: منصة الفارس ← الترم (الأول/الثاني) ← النوع (مذكرات/مراجعات/أوراق عمل/اختبارات/نماذج امتحانية) ← مجلد الصف ← مجلد كل وحدة.
        </div>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">🔗 رابط جسر Google Apps Script (Web App URL)</span>
        <input
          type="url"
          dir="ltr"
          value={url}
          onChange={(e) => onChange({ ...identity, googleDriveWebhookUrl: e.target.value })}
          placeholder="https://script.google.com/macros/s/.../exec"
          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleCopyCode} className="min-h-[40px] px-3 rounded-xl bg-[var(--hero-bg)] text-white text-[11px] font-black cursor-pointer">
          {copiedCode ? "✓ تم نسخ كود الجسر" : "📋 نسخ كود جسر Google Apps Script"}
        </button>
        <button type="button" disabled={testing || !url.trim()} onClick={() => void handleTest()} className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-black cursor-pointer">
          {testing ? "⏳ جارٍ الاختبار..." : "🔌 اختبار الاتصال بجوجل درايف"}
        </button>
      </div>

      {testStatus && (
        <div className={`p-2 rounded-xl text-[11px] font-black ${testStatus.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-300" : "bg-rose-50 text-rose-800 border border-rose-300"}`}>
          {testStatus.text}
        </div>
      )}
    </div>
  );
}
