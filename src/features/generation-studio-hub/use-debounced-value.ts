"use client";

/**
 * @file use-debounced-value.ts
 * @description خطاف ذري لتأخير تحديث القيم الثقيلة (مثل نصوص الردود الكبيرة قبل فحص الجودة أو الحفظ في التخزين المحلي)
 * لمنع تجمّد واجهة المعلم أثناء الكتابة أو اللصق.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 30 سطراً).
 */

import { useEffect, useState } from "react";

export const MODULE_ID_USE_DEBOUNCED_VALUE = "use_debounced_value" as const;

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
