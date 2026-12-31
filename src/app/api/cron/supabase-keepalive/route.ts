import { NextResponse } from "next/server";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { dispatchExpiringExamsAlertsServer } from "@/core/notifications/exam-expiry-24h-alert-runner";
import {
  executeFullStudentDataWipeServer,
  executeSupabaseRealKeepaliveHeartbeatServer,
  getCairoDateParts,
  isAutoAnnualStudentWipeEnabledServer,
  readLastAnnualWipeLogServer,
  shouldRunScheduledAnnualStudentWipe,
} from "@/core/supabase/annual-student-wipe-and-keepalive-server";

export const dynamic = "force-dynamic";

/**
 * @file route.ts
 * @description البوت اليومي المجدول (`0 8 * * *` = 10 صباحاً بتوقيت القاهرة):
 * 1) ينفذ قراءة وكتابة فعلية خفيفة في قاعدة بيانات Supabase لضمان عدم إيقاف المشروع أبداً.
 * 2) يرسل تنبيهات الاختبارات القريبة من الانتهاء (24 ساعة).
 * 3) في يوم 31 يوليو من كل عام (مرة واحدة تلقائياً إن كان الخيار مفعلاً) يمسح بيانات الطلاب بالكامل فقط
 *    مع الإبقاء التام على كل مذكرات ونماذج واختبارات وإعدادات المعلم.
 */
export async function GET(req: Request) {
  if (!SUPABASE_URL || !SUPABASE_PUBLIC_KEY || SUPABASE_URL.includes("your-project-id")) {
    return NextResponse.json({
      ok: true,
      mode: "LOCAL_SSOT_STANDBY",
      message: "منصة الرياضيات جاهزة؛ سيتم تفعيل نبضة Supabase فور إضافة مفاتيح الربط في Vercel.",
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const [heartbeat, expiryAlerts, autoEnabled, lastWipeLog] = await Promise.all([
      executeSupabaseRealKeepaliveHeartbeatServer(),
      dispatchExpiringExamsAlertsServer().catch(() => ({ checked: 0, alertedCount: 0 })),
      isAutoAnnualStudentWipeEnabledServer(),
      readLastAnnualWipeLogServer(),
    ]);

    const cairo = getCairoDateParts();
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = req.headers.get("authorization") ?? "";
    const isCronAuthorized = Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

    let annualStudentWipe: {
      readonly executed: boolean;
      readonly reason: string;
      readonly cairoToday: string;
      readonly lastWipedYear: number | null;
    } = {
      executed: false,
      reason: "NOT_JULY_31_OR_ALREADY_DONE",
      cairoToday: cairo.dateKey,
      lastWipedYear: lastWipeLog?.lastWipedYear ?? null,
    };

    if (
      isCronAuthorized &&
      shouldRunScheduledAnnualStudentWipe({
        dateParts: cairo,
        enabled: autoEnabled,
        lastWipedYear: lastWipeLog?.lastWipedYear ?? null,
      })
    ) {
      const wiped = await executeFullStudentDataWipeServer({
        trigger: "scheduled_july_31",
        year: cairo.year,
      });
      annualStudentWipe = {
        executed: true,
        reason: "SCHEDULED_JULY_31_COMPLETED",
        cairoToday: cairo.dateKey,
        lastWipedYear: wiped.lastWipedYear,
      };
    } else if (!autoEnabled) {
      annualStudentWipe = {
        ...annualStudentWipe,
        reason: "DISABLED_BY_TEACHER",
      };
    }

    return NextResponse.json({
      ok: heartbeat.ok,
      status: "SUPABASE_HEARTBEAT_ALIVE",
      heartbeat,
      expiryAlerts,
      annualStudentWipe,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Heartbeat ping failed";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
