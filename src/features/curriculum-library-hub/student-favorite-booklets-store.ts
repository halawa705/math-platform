/**
 * @file student-favorite-booklets-store.ts
 * @description مخزن قائمة المفضلة للمذكرات والملفات الدراسية للطالب في المتصفح (باسم فريد عالمياً).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

export const MODULE_ID_STUDENT_FAVORITE_BOOKLETS_STORE =
  "student_favorite_booklets_store" as const;

const FAVORITES_STORAGE_KEY = "math_platform_student_favorite_booklets_v1" as const;
export const STUDENT_FAVORITE_BOOKLETS_UPDATED_EVENT =
  "math-platform-favorite-booklets-updated" as const;

function resolveBucketKey(studentCode?: string): string {
  const clean = (studentCode || "").trim().toUpperCase();
  return clean || "default";
}

function readAllMap(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function loadFavoriteBookletIdsSSOT(studentCode?: string): readonly string[] {
  const map = readAllMap();
  const list = map[resolveBucketKey(studentCode)];
  return Array.isArray(list) ? list : [];
}

export function toggleFavoriteBookletIdSSOT(
  bookletId: string,
  studentCode?: string
): readonly string[] {
  if (typeof window === "undefined" || !bookletId) return [];
  const key = resolveBucketKey(studentCode);
  const map = readAllMap();
  const current = Array.isArray(map[key]) ? map[key] : [];
  const exists = current.includes(bookletId);
  const next = exists ? current.filter((id) => id !== bookletId) : [bookletId, ...current];
  map[key] = next;
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(STUDENT_FAVORITE_BOOKLETS_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
  return next;
}
