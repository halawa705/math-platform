/**
 * @file supabase-server-auth-headers.ts
 * @description بناء ترويسات المصادقة الآمنة للخادم مع Supabase، مع دعم كامل للمفاتيح الحديثة (`sb_secret_...`)
 * والمفاتيح التقليدية (JWT `service_role`) دون تمرير `Authorization: Bearer` عند استخدام `sb_secret_`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 40 سطراً).
 */

import { SUPABASE_PUBLIC_KEY } from "./supabase-config-ssot";

export const MODULE_ID_SUPABASE_SERVER_AUTH_HEADERS =
  "supabase_server_auth_headers" as const;

export function resolveSupabaseServerKey(overrideKey?: string): string {
  const candidate =
    overrideKey ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SECRET_KEY ??
    SUPABASE_PUBLIC_KEY;
  return candidate.trim() || SUPABASE_PUBLIC_KEY;
}

export function buildSupabaseServerHeaders(
  prefer?: string,
  overrideKey?: string
): Record<string, string> {
  const key = resolveSupabaseServerKey(overrideKey);
  const isNewSecretKey = key.startsWith("sb_secret_");
  return {
    apikey: key,
    ...(isNewSecretKey ? {} : { Authorization: `Bearer ${key}` }),
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}
