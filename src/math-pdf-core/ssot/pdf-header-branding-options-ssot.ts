/**
 * @file pdf-header-branding-options-ssot.ts
 * @description المصدر الذري الموحد لخيارات الترويسة والتذييل الموسعة في ورقة الـ A4 PDF
 * (السطر الفرعي، تخصيص سريع لاسم المنصة/المعلم/الهاتف، شريط بيانات الطالب، شارة الصف، الزمن، والتذييل).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 95 سطراً).
 */

import type { OwnerTeacherIdentity } from "./pdf-teacher-branding-contract";

export const MODULE_ID_PDF_HEADER_BRANDING_OPTIONS_SSOT =
  "pdf_header_branding_options_ssot" as const;

export interface PDFHeaderBrandingOptionsSSOT {
  readonly headerCustomSubtitle?: string;
  readonly headerCustomBrandName?: string;
  readonly headerCustomTeacherName?: string;
  readonly headerCustomPhone?: string;
  readonly headerShowStudentInfoBar?: boolean;
  readonly headerShowGradeBadge?: boolean;
  readonly headerShowPhone?: boolean;
  readonly headerShowDuration?: boolean;
  readonly headerShowFooter?: boolean;
}

export const DEFAULT_PDF_HEADER_BRANDING_OPTIONS_SSOT: PDFHeaderBrandingOptionsSSOT = {
  headerCustomSubtitle: "",
  headerCustomBrandName: "",
  headerCustomTeacherName: "",
  headerCustomPhone: "",
  headerShowGradeBadge: true,
  headerShowPhone: true,
  headerShowDuration: false,
  headerShowFooter: true,
};

const optBool = (v: unknown, fallback: boolean): boolean =>
  typeof v === "boolean" ? v : fallback;

const optStr = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v : fallback;

export function sanitizeHeaderBrandingOptionsSSOT(
  raw: Partial<PDFHeaderBrandingOptionsSSOT>
): PDFHeaderBrandingOptionsSSOT {
  return {
    headerCustomSubtitle: optStr(raw.headerCustomSubtitle),
    headerCustomBrandName: optStr(raw.headerCustomBrandName),
    headerCustomTeacherName: optStr(raw.headerCustomTeacherName),
    headerCustomPhone: optStr(raw.headerCustomPhone),
    headerShowStudentInfoBar:
      typeof raw.headerShowStudentInfoBar === "boolean"
        ? raw.headerShowStudentInfoBar
        : undefined,
    headerShowGradeBadge: optBool(raw.headerShowGradeBadge, true),
    headerShowPhone: optBool(raw.headerShowPhone, true),
    headerShowDuration: optBool(raw.headerShowDuration, false),
    headerShowFooter: optBool(raw.headerShowFooter, true),
  };
}

export function resolveEffectiveHeaderIdentitySSOT(
  identity: OwnerTeacherIdentity,
  settings: PDFHeaderBrandingOptionsSSOT
): OwnerTeacherIdentity {
  const customBrand = settings.headerCustomBrandName?.trim();
  const customTeacher = settings.headerCustomTeacherName?.trim();
  const customPhone = settings.headerCustomPhone?.trim();
  const showPhone = settings.headerShowPhone !== false;

  return {
    ...identity,
    platformBrandName: customBrand || identity.platformBrandName,
    teacherFullName: customTeacher || identity.teacherFullName,
    teacherPhone: showPhone ? customPhone || identity.teacherPhone : "",
  };
}

export interface DocumentSpecificHeaderOverride {
  readonly customDocumentTitle?: string;
  readonly headerCustomSubtitle?: string;
  readonly customDurationText?: string;
}

const DOC_HEADER_OVERRIDES_STORAGE_KEY = "math_platform_pdf_doc_header_overrides_v1" as const;

export function loadDocHeaderOverrideSSOT(
  baseTitleKey: string | undefined
): DocumentSpecificHeaderOverride | null {
  if (typeof window === "undefined") return null;
  const key = (baseTitleKey || "").trim();
  if (!key) return null;
  try {
    const raw = window.localStorage.getItem(DOC_HEADER_OVERRIDES_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, DocumentSpecificHeaderOverride>;
    return map[key] ?? null;
  } catch {
    return null;
  }
}

export function saveDocHeaderOverrideSSOT(
  baseTitleKey: string | undefined,
  override: DocumentSpecificHeaderOverride
): void {
  if (typeof window === "undefined") return;
  const key = (baseTitleKey || "").trim();
  if (!key) return;
  try {
    const raw = window.localStorage.getItem(DOC_HEADER_OVERRIDES_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, DocumentSpecificHeaderOverride>) : {};
    map[key] = {
      customDocumentTitle: override.customDocumentTitle ?? "",
      headerCustomSubtitle: override.headerCustomSubtitle ?? "",
      customDurationText: override.customDurationText ?? "",
    };
    const keys = Object.keys(map);
    if (keys.length > 40) delete map[keys[0]];
    window.localStorage.setItem(DOC_HEADER_OVERRIDES_STORAGE_KEY, JSON.stringify(map));
  } catch { /* ignore storage quota errors */ }
}

export function buildMultiFormHeaderTitle(
  settingsTitle: string | undefined,
  defaultFormFullTitle: string,
  formLetterAr: string,
  firstFormDefaultTitle?: string
): string {
  const custom = (settingsTitle || "").trim();
  if (!custom || custom === "مستند رياضيات" || (firstFormDefaultTitle && custom === firstFormDefaultTitle.trim())) {
    return defaultFormFullTitle;
  }
  const stripped = custom.replace(/\s*[—–\-]\s*النموذج\s*\([^)]+\)\s*$/, "").trim();
  return `${stripped || custom} — النموذج (${formLetterAr})`;
}
