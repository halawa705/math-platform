/**
 * @file pdf-teacher-branding-contract.ts
 * @description العقد الصافي لبيانات وهوية المعلم المستخدمة في ترويسة وتذييل وعلامة الـ PDF المائية (بدون أي اعتماد على السحابة أو تسجيل الدخول).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 110 أسطر).
 */

export const IDENTITY_UPDATED_EVENT_NAME = "math-platform-identity-updated" as const;
export const TEACHER_SETTINGS_STORAGE_KEY = "math_platform_teacher_settings_ssot_v4" as const;

export type AcademicTermNumber = 1 | 2;

export interface OwnerTeacherIdentity {
  readonly teacherFullName: string;
  readonly teacherNickname: string;
  readonly teacherTitle: string;
  readonly teacherPhone: string;
  readonly platformBrandName: string;
  readonly platformLogoUrl: string;
  readonly platformLogoSymbol: string;
  readonly footerText: string;
  readonly watermarkText: string;
  readonly governorateName: string;
  readonly customSecretLoginCode: string;
  readonly stealthTriggerCodes: readonly string[];
  readonly stealthEmblemClicksRequired: number;
  readonly enabledGradeIds: readonly string[];
  readonly activeTermNumber: AcademicTermNumber;
  readonly notebookLmUrlsByGrade: Readonly<Record<string, string>>;
  readonly notebookLmUrlsByGradeTerm2: Readonly<Record<string, string>>;
  readonly googleDriveWebhookUrl?: string;
  readonly platformPalettePreset?: "velvet_navy" | "emerald_copper";
  readonly studentAnnouncementText?: string;
  readonly studentAnnouncementUpdatedAt?: string;
  readonly registrationInviteCode?: string;
  readonly requireApprovalWithoutInviteCode?: boolean;
  readonly autoAnnualStudentWipeEnabled?: boolean;
  readonly updatedAtMs?: number;
}

export const DEFAULT_OWNER_TEACHER_IDENTITY_SSOT: OwnerTeacherIdentity = {
  teacherFullName: "أ/ إسلام حلاوة",
  teacherNickname: "",
  teacherTitle: "معلم الرياضيات",
  teacherPhone: "",
  platformBrandName: "منصة الفارس",
  platformLogoUrl: "",
  platformLogoSymbol: "🛡️",
  footerText: "منصة الفارس — أ/ إسلام حلاوة • جميع الحقوق محفوظة",
  watermarkText: "منصة الفارس — أ/ إسلام حلاوة",
  governorateName: "جمهورية مصر العربية",
  customSecretLoginCode: "",
  stealthTriggerCodes: [],
  stealthEmblemClicksRequired: 5,
  enabledGradeIds: ["prim-3", "prim-4", "prim-5", "prim-6", "prep-1", "prep-2", "prep-3"],
  activeTermNumber: 1,
  notebookLmUrlsByGrade: {
    "prim-3": "https://notebooklm.google.com/",
    "prim-4": "https://notebooklm.google.com/",
    "prim-5": "https://notebooklm.google.com/",
    "prim-6": "https://notebooklm.google.com/",
    "prep-1": "https://notebooklm.google.com/",
    "prep-2": "https://notebooklm.google.com/",
    "prep-3": "https://notebooklm.google.com/",
  },
  notebookLmUrlsByGradeTerm2: {},
  platformPalettePreset: "velvet_navy",
  autoAnnualStudentWipeEnabled: true,
};

export function sanitizeTeacherIdentity(parsed: Partial<OwnerTeacherIdentity>): OwnerTeacherIdentity {
  const cleanBrand = (val: string | undefined, fallback: string) =>
    val && val.trim().length > 0 && !val.includes("الخوارزمي") ? val : fallback;

  return {
    ...DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
    ...parsed,
    teacherFullName: parsed.teacherFullName?.trim() || DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.teacherFullName,
    teacherNickname: parsed.teacherNickname ?? "",
    teacherPhone: parsed.teacherPhone ?? "",
    teacherTitle: parsed.teacherTitle?.trim() || DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.teacherTitle,
    platformBrandName: cleanBrand(parsed.platformBrandName, DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.platformBrandName),
    footerText: cleanBrand(parsed.footerText, DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.footerText),
    watermarkText: cleanBrand(parsed.watermarkText, DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.watermarkText),
    platformLogoUrl: parsed.platformLogoUrl ?? "",
    platformLogoSymbol: parsed.platformLogoSymbol || DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.platformLogoSymbol,
    enabledGradeIds:
      Array.isArray(parsed.enabledGradeIds) && parsed.enabledGradeIds.length > 0
        ? parsed.enabledGradeIds
        : DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.enabledGradeIds,
    activeTermNumber: parsed.activeTermNumber === 2 ? 2 : 1,
    notebookLmUrlsByGrade: {
      ...DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.notebookLmUrlsByGrade,
      ...(parsed.notebookLmUrlsByGrade || {}),
    },
    notebookLmUrlsByGradeTerm2: {
      ...(parsed.notebookLmUrlsByGradeTerm2 || {}),
    },
    googleDriveWebhookUrl: (parsed.googleDriveWebhookUrl ?? "").trim(),
    platformPalettePreset:
      parsed.platformPalettePreset === "emerald_copper" ? "emerald_copper" : "velvet_navy",
    studentAnnouncementText: (parsed.studentAnnouncementText ?? "").trim(),
    studentAnnouncementUpdatedAt: parsed.studentAnnouncementUpdatedAt || undefined,
    registrationInviteCode: (parsed.registrationInviteCode ?? "").trim(),
    requireApprovalWithoutInviteCode: parsed.requireApprovalWithoutInviteCode !== false,
    autoAnnualStudentWipeEnabled: parsed.autoAnnualStudentWipeEnabled !== false,
    updatedAtMs: typeof parsed.updatedAtMs === "number" ? parsed.updatedAtMs : undefined,
  };
}

export function resolveGradeNotebookLmUrlSSOT(
  identity: OwnerTeacherIdentity,
  gradeId: string,
  termNumber?: AcademicTermNumber
): string {
  const term = termNumber ?? identity.activeTermNumber ?? 1;
  const raw =
    term === 2
      ? identity.notebookLmUrlsByGradeTerm2?.[gradeId]
      : identity.notebookLmUrlsByGrade?.[gradeId];
  return raw?.trim() || "https://notebooklm.google.com/";
}

export function loadTeacherIdentitySSOT(): OwnerTeacherIdentity {
  if (typeof window === "undefined") return DEFAULT_OWNER_TEACHER_IDENTITY_SSOT;
  try {
    const raw = window.localStorage.getItem(TEACHER_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_OWNER_TEACHER_IDENTITY_SSOT;
    return sanitizeTeacherIdentity(JSON.parse(raw) as Partial<OwnerTeacherIdentity>);
  } catch {
    return DEFAULT_OWNER_TEACHER_IDENTITY_SSOT;
  }
}
