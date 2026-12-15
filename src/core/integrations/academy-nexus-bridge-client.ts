/**
 * @file academy-nexus-bridge-client.ts
 * @description عميل جسر التواصل الحي بين موقع Math Platform وتطبيقات Academy Nexus (WebView Bridge):
 * - يكتشف ما إذا كانت الصفحة مفتوحة داخل تطبيق Academy Nexus.
 * - يقرأ معاملات الدخول السريع من رابط صفحة `/student` (`gradeId`, `tab`, `examId`, `studentCode`, `theme`).
 * - يرسل إشارة إتمام الامتحان (`exam_submitted`) لحظياً إلى التطبيق عند تسليم الاختبار.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 120 سطراً).
 */

export const MODULE_ID_ACADEMY_NEXUS_BRIDGE_CLIENT =
  "academy_nexus_bridge_client" as const;

export interface AcademyNexusNativeBridge {
  readonly postMessage?: (message: string) => void;
}

declare global {
  interface Window {
    AcademyNexusBridge?: AcademyNexusNativeBridge;
  }
}

export type NexusStudentThemeParam = "light" | "dark" | "";

export interface NexusStudentEntryParams {
  readonly gradeId: string;
  readonly tab: string;
  readonly examId: string;
  readonly homeworkId: string;
  readonly studentCode: string;
  readonly theme: NexusStudentThemeParam;
}

/**
 * يتحقق مما إذا كانت الصفحة تعمل حالياً داخل WebView الخاص بتطبيق Academy Nexus.
 */
export function isInsideAcademyNexusApp(): boolean {
  if (typeof window === "undefined") return false;
  const bridge = window.AcademyNexusBridge;
  return Boolean(bridge && typeof bridge.postMessage === "function");
}

/**
 * يرسل إشارة إتمام وتسليم الامتحان الرسمي فوراً إلى تطبيق Academy Nexus لسحب الدرجة وتحديث المجموع.
 */
export function notifyAcademyNexusExamSubmitted(): boolean {
  if (!isInsideAcademyNexusApp()) return false;
  try {
    window.AcademyNexusBridge?.postMessage?.("exam_submitted");
    return true;
  } catch {
    return false;
  }
}

/**
 * يستخرج معاملات الدخول السريع القادمة من تطبيق Academy Nexus في رابط `/student`.
 */
export function parseNexusStudentEntryParams(search: string): NexusStudentEntryParams {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const rawTheme = (params.get("theme") || "").trim().toLowerCase();
  const theme: NexusStudentThemeParam =
    rawTheme === "dark" ? "dark" : rawTheme === "light" ? "light" : "";

  return {
    gradeId: (params.get("gradeId") || "").trim(),
    tab: (params.get("tab") || "").trim(),
    examId: (params.get("examId") || "").trim(),
    homeworkId: (params.get("homeworkId") || "").trim(),
    studentCode: (params.get("studentCode") || "").trim(),
    theme,
  };
}
