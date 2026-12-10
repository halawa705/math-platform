/**
 * @file cloud-storage-health-calculator.ts
 * @description حاسبة تقدير استهلاك مساحة قاعدة البيانات السحابية المجانية (Supabase 500 MB) مع هامش الفهارس والتحذير المبكر.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 110 سطراً).
 */

export const MODULE_ID_CLOUD_STORAGE_HEALTH_CALCULATOR =
  "cloud_storage_health_calculator" as const;

export const SUPABASE_FREE_TIER_LIMIT_BYTES = 500 * 1024 * 1024;
export const SUPABASE_FREE_TIER_LIMIT_MB = 500;
export const POSTGRES_OVERHEAD_MULTIPLIER = 1.35;
export const STORAGE_WARNING_THRESHOLD_PCT = 65;
export const STORAGE_CRITICAL_THRESHOLD_PCT = 80;

export type CloudStorageHealthStatus = "safe" | "warning" | "critical";

export interface CloudStorageCategoryBreakdown {
  readonly id: "vault" | "exams" | "submissions" | "curriculum_and_users";
  readonly labelAr: string;
  readonly bytes: number;
  readonly mb: number;
}

export interface CloudStorageHealthReport {
  readonly rawBytes: number;
  readonly estimatedDbBytes: number;
  readonly estimatedDbMb: number;
  readonly limitMb: number;
  readonly usagePct: number;
  readonly status: CloudStorageHealthStatus;
  readonly categories: readonly CloudStorageCategoryBreakdown[];
  readonly topConsumerAr: string;
  readonly checkedAtIso: string;
}

function bytesToMbRounded(bytes: number): number {
  if (bytes <= 0) return 0;
  return Math.round((bytes / (1024 * 1024)) * 100) / 100;
}

export function buildCloudStorageHealthReport(input: {
  readonly vaultBytes: number;
  readonly examsBytes: number;
  readonly submissionsBytes: number;
  readonly curriculumAndUsersBytes: number;
  readonly checkedAtIso?: string;
}): CloudStorageHealthReport {
  const vaultBytes = Math.max(0, input.vaultBytes);
  const examsBytes = Math.max(0, input.examsBytes);
  const submissionsBytes = Math.max(0, input.submissionsBytes);
  const curriculumAndUsersBytes = Math.max(0, input.curriculumAndUsersBytes);

  const rawBytes = vaultBytes + examsBytes + submissionsBytes + curriculumAndUsersBytes;
  const estimatedDbBytes = Math.round(rawBytes * POSTGRES_OVERHEAD_MULTIPLIER);
  const estimatedDbMb = bytesToMbRounded(estimatedDbBytes);
  const usagePct =
    Math.round((estimatedDbBytes / SUPABASE_FREE_TIER_LIMIT_BYTES) * 1000) / 10;

  const status: CloudStorageHealthStatus =
    usagePct >= STORAGE_CRITICAL_THRESHOLD_PCT
      ? "critical"
      : usagePct >= STORAGE_WARNING_THRESHOLD_PCT
      ? "warning"
      : "safe";

  const categories: CloudStorageCategoryBreakdown[] = [
    { id: "vault", labelAr: "المذكرات والمراجعات", bytes: vaultBytes, mb: bytesToMbRounded(vaultBytes) },
    { id: "submissions", labelAr: "تسليمات الطلاب وصور الحل", bytes: submissionsBytes, mb: bytesToMbRounded(submissionsBytes) },
    { id: "exams", labelAr: "الاختبارات ومفاتيحها", bytes: examsBytes, mb: bytesToMbRounded(examsBytes) },
    { id: "curriculum_and_users", labelAr: "المنهج وحسابات الطلاب", bytes: curriculumAndUsersBytes, mb: bytesToMbRounded(curriculumAndUsersBytes) },
  ];

  const topCategory = categories.reduce(
    (best, cur) => (cur.bytes > best.bytes ? cur : best),
    categories[0]
  );

  return {
    rawBytes,
    estimatedDbBytes,
    estimatedDbMb,
    limitMb: SUPABASE_FREE_TIER_LIMIT_MB,
    usagePct,
    status,
    categories,
    topConsumerAr: rawBytes > 0 ? topCategory.labelAr : "لا توجد بيانات ثقيلة بعد",
    checkedAtIso: input.checkedAtIso || new Date().toISOString(),
  };
}
