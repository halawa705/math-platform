/**
 * @file owner-telegram-registration-alert-sender.ts
 * @description مرسل تنبيه تليجرام فوري للمعلم المالك عند تسجيل طالب جديد ينتظر الموافقة في موقع الرياضيات.
 * يعمل بصمت وأمان تام (لا يعطّل التسجيل إذا لم يُضف توكن البوت بعد).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 85 سطراً).
 */

import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const MODULE_ID_OWNER_TELEGRAM_REGISTRATION_ALERT_SENDER =
  "owner_telegram_registration_alert_sender" as const;

export interface PendingRegistrationAlertPayload {
  readonly fullNameAr: string;
  readonly gradeNameAr: string;
  readonly phone: string;
  readonly studentPhone?: string;
  readonly isFemale?: boolean;
  readonly preferredGroupNameAr?: string;
  readonly altNumericCode: string;
  readonly isSibling?: boolean;
}

async function resolveOwnerChatIdFromEnvOrState(): Promise<string> {
  const fromEnv = (process.env.OWNER_TELEGRAM_CHAT_ID || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_ssot_state?id=eq.owner_ssot&select=identity_json&limit=1`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );
    if (!res.ok) return "";
    const rows = (await res.json()) as Array<{
      identity_json?: { ownerTelegramChatId?: string };
    }>;
    return (rows[0]?.identity_json?.ownerTelegramChatId || "").trim();
  } catch {
    return "";
  }
}

export async function sendOwnerTelegramPendingRegistrationAlert(
  payload: PendingRegistrationAlertPayload
): Promise<boolean> {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!botToken) return false;

  const chatId = await resolveOwnerChatIdFromEnvOrState();
  if (!chatId) return false;

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://math-eslam.vercel.app"
  ).replace(/\/$/, "");
  const siblingLine = payload.isSibling ? "\n🏷️ حساب أخ/أخت على نفس رقم ولي الأمر" : "";
  const groupLine = payload.preferredGroupNameAr
    ? `\n👥 المجموعة المطلوبة: ${payload.preferredGroupNameAr}`
    : "";
  const stuPhoneLine =
    payload.studentPhone && payload.studentPhone !== payload.phone
      ? `\n📞 هاتف الطالب: ${payload.studentPhone}`
      : "";
  const text = [
    "🔔 *طلب تسجيل طالب جديد في منصة الرياضيات*",
    `👤 الاسم: ${payload.fullNameAr} (${payload.isFemale ? "طالبة" : "طالب"})`,
    `🎓 الصف: ${payload.gradeNameAr}${groupLine}`,
    `📱 هاتف ولي الأمر: ${payload.phone}${stuPhoneLine}`,
    `🔑 الكود السريع: ${payload.altNumericCode}${siblingLine}`,
    "",
    `يمكنك القبول وتكميل بيانات التسجيل المالية فوراً من لوحة التحكم أو تطبيق الإدارة:`,
    `${siteUrl}/dashboard`,
  ].join("\n");

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "Markdown",
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
