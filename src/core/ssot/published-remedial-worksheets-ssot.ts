/**
 * @file published-remedial-worksheets-ssot.ts
 * @description المصدر الوحيد للحقيقة لأوراق المراجعة العلاجية المنشورة للطلاب (مع المزامنة السحابية عبر Supabase)
 * ومصدّر طباعة A4 أبيض جاهز للحل بدون تسريب مفاتيح الإجابة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { printStandaloneHtmlViaIframe } from "@/core/print/isolated-iframe-html-printer";
import { renderKatexHtmlCached } from "@math-pdf-core/math-renderer/math-katex-cached-html-renderer";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_PUBLISHED_REMEDIAL_WORKSHEETS_SSOT =
  "published_remedial_worksheets_ssot" as const;

const STORAGE_KEY = "math_platform_published_remedial_worksheets_v1" as const;
const CLOUD_RECORD_ID = "published_remedial_worksheets_v1" as const;
export const PUBLISHED_REMEDIAL_WORKSHEETS_UPDATED_EVENT =
  "math-platform-remedial-worksheets-updated" as const;

export interface PublishedRemedialWorksheetQuestion {
  readonly displayOrder: number;
  readonly promptAr: string;
  readonly choicesAr?: readonly string[];
}

export interface PublishedRemedialWorksheetRecord {
  readonly id: string;
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly titleAr: string;
  readonly lessonsScopeAr: string;
  readonly branchNameAr: string;
  readonly publishedAtIso: string;
  readonly questionsCount: number;
  readonly questions: readonly PublishedRemedialWorksheetQuestion[];
}

interface StorePayload {
  readonly updatedAtMs: number;
  readonly items: readonly PublishedRemedialWorksheetRecord[];
}

function readStore(): StorePayload {
  if (typeof window === "undefined") return { updatedAtMs: 0, items: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { updatedAtMs: 0, items: [] };
    const parsed = JSON.parse(raw) as Partial<StorePayload>;
    return {
      updatedAtMs: typeof parsed.updatedAtMs === "number" ? parsed.updatedAtMs : 0,
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  } catch {
    return { updatedAtMs: 0, items: [] };
  }
}

function sbHeaders(prefer?: string): HeadersInit {
  return {
    apikey: SUPABASE_PUBLIC_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

async function syncStoreToSupabase(payload: StorePayload): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch("/api/teacher/ssot-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: CLOUD_RECORD_ID, payload }),
    });
  } catch {
    // ignore offline errors; localStorage retains state
  }
}

function writeStore(items: readonly PublishedRemedialWorksheetRecord[]): void {
  if (typeof window === "undefined") return;
  const payload: StorePayload = { updatedAtMs: Date.now(), items };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(PUBLISHED_REMEDIAL_WORKSHEETS_UPDATED_EVENT));
  } catch {
    // ignore quota errors
  }
  void syncStoreToSupabase(payload);
}

export function loadPublishedRemedialWorksheetsForGradeSSOT(
  gradeId?: string
): readonly PublishedRemedialWorksheetRecord[] {
  const { items } = readStore();
  const filtered = gradeId ? items.filter((it) => it.gradeId === gradeId) : items;
  return [...filtered].sort((a, b) => b.publishedAtIso.localeCompare(a.publishedAtIso));
}

export function publishRemedialWorksheetToStudentsSSOT(
  input: Omit<PublishedRemedialWorksheetRecord, "id" | "publishedAtIso">
): PublishedRemedialWorksheetRecord {
  const record: PublishedRemedialWorksheetRecord = {
    ...input,
    id: `rw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    publishedAtIso: new Date().toISOString(),
  };
  const current = readStore().items;
  writeStore([record, ...current].slice(0, 40));
  return record;
}

export function unpublishRemedialWorksheetSSOT(id: string): void {
  const current = readStore().items;
  const next = current.filter((it) => it.id !== id);
  if (next.length !== current.length) writeStore(next);
}

export async function refreshPublishedRemedialWorksheetsFromSupabaseSSOT(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch(
      `/api/platform/public-state?key=${encodeURIComponent(CLOUD_RECORD_ID)}`,
      { method: "GET", cache: "no-store" }
    );
    if (!res.ok) return;
    const json = (await res.json()) as { success?: boolean; data?: Partial<StorePayload> | null };
    const cloud = json.data;
    if (!cloud || !Array.isArray(cloud.items)) return;
    const local = readStore();
    const cloudTime = typeof cloud.updatedAtMs === "number" ? cloud.updatedAtMs : 0;
    if (local.updatedAtMs > 0 && local.updatedAtMs >= cloudTime) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ updatedAtMs: cloudTime, items: cloud.items })
    );
    window.dispatchEvent(new CustomEvent(PUBLISHED_REMEDIAL_WORKSHEETS_UPDATED_EVENT));
  } catch {
    // ignore offline errors
  }
}

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderInlineMathForPrint(text: string): string {
  if (!text) return "";
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\$[^$]+\$)/g);
  return parts
    .map((part) => {
      if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
        return `<bdi dir="ltr">${renderKatexHtmlCached(part.slice(2, -2).trim())}</bdi>`;
      }
      if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
        return `<bdi dir="ltr">${renderKatexHtmlCached(part.slice(1, -1).trim())}</bdi>`;
      }
      return esc(part);
    })
    .join("");
}

export function printStudentRemedialWorksheetA4(record: PublishedRemedialWorksheetRecord): boolean {
  if (typeof window === "undefined") return false;
  const identity = loadTeacherIdentitySSOT();
  const letters = ["أ", "ب", "جـ", "د"];
  const questionsHtml = record.questions
    .map((q) => {
      const choicesHtml = q.choicesAr?.length
        ? `<div class="choices">${q.choicesAr
            .map((c, idx) => `<span>(${letters[idx] ?? idx + 1}) ${renderInlineMathForPrint(c)}</span>`)
            .join("")}</div>`
        : `<div class="lines"><div class="line"></div><div class="line"></div><div class="line"></div></div>`;
      return `<div class="q-item"><div class="q-title">س${q.displayOrder}: ${renderInlineMathForPrint(q.promptAr)}</div>${choicesHtml}</div>`;
    })
    .join("");

  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /><title>${esc(record.titleAr)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #ffffff !important; color: #191B22; font-family: "Cairo", "Almarai", Tahoma, sans-serif; font-size: 12pt; line-height: 1.75; }
  .head { border-bottom: 2px solid #182644; padding-bottom: 8px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
  .brand { font-size: 15pt; font-weight: 900; color: #182644; }
  .sub { font-size: 10pt; font-weight: 700; color: #9A6B1C; }
  .q-item { padding: 10px 12px; border: 1px solid #D9D2C5; border-radius: 10px; margin-bottom: 10px; page-break-inside: avoid; }
  .q-title { font-weight: 800; margin-bottom: 6px; }
  .choices { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; font-size: 12pt; }
  .lines { margin-top: 8px; }
  .line { border-bottom: 1px dotted #9A958C; height: 22px; }
  .footer { margin-top: 16px; border-top: 1px solid #E5DFD3; padding-top: 8px; text-align: center; font-size: 9.5pt; color: #66635B; }
</style></head><body>
  <div class="head">
    <div><div class="brand">${esc(record.titleAr)}</div><div class="sub">${esc(record.gradeNameAr)} • ${esc(record.lessonsScopeAr)}</div></div>
    <div style="font-size:10pt;font-weight:800;color:#182644">${esc(identity.teacherFullName)}</div>
  </div>
  ${questionsHtml}
  <div class="footer">${esc(identity.footerText)}</div>
</body></html>`;

  return printStandaloneHtmlViaIframe(html);
}
