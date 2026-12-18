import { NextResponse } from "next/server";
import {
  SUPABASE_PUBLIC_KEY,
  SUPABASE_URL,
} from "@/core/supabase/supabase-config-ssot";
import { dispatchExpiringExamsAlertsServer } from "@/core/notifications/exam-expiry-24h-alert-runner";

export const dynamic = "force-dynamic";

/**
 * @file route.ts
 * @description أداة إبقاء قاعدة بيانات Supabase نشطة دائماً (Keep-Alive Heartbeat) لمنصة الرياضيات،
 * مع تشغيل فحص التنبيهات التلقائية للاختبارات المتبقي عليها أقل من ٢٤ ساعة قبل الأرشفة.
 */
export async function GET() {
  const supabaseUrl = SUPABASE_URL;
  const supabaseAnonKey = SUPABASE_PUBLIC_KEY;

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("your-project-id")) {
    return NextResponse.json({
      ok: true,
      mode: "LOCAL_SSOT_STANDBY",
      message: "منصة الرياضيات جاهزة؛ سيتم تفعيل نبضة Supabase فور إضافة مفاتيح الربط في Vercel.",
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const [res, expiryAlerts] = await Promise.all([
      fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/`, {
        method: "GET",
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
        cache: "no-store",
      }),
      dispatchExpiringExamsAlertsServer().catch(() => ({ checked: 0, alertedCount: 0 })),
    ]);

    return NextResponse.json({
      ok: res.ok,
      status: "SUPABASE_HEARTBEAT_ALIVE",
      httpStatus: res.status,
      expiryAlerts,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Heartbeat ping failed";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
