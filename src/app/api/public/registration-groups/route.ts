/**
 * @file route.ts
 * @description نقطة عامة آمنة لقراءة المجموعات الدراسية المتاحة أثناء تسجيل الطالب في الموقع (`/api/public/registration-groups`):
 * تُعيد فقط البيانات العامة غير الحساسة (اسم المجموعة، الصف، السعة، عدد المقيدين التقريبي، سعر الحصة) بدون أي بيانات طلاب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 100 سطر).
 */

import { NextResponse } from "next/server";
import { resolveOwnerMathAcademyId } from "@/core/integrations/nexus-owner-student-mirror-helper";
import { SUPABASE_URL } from "@/core/supabase/supabase-config-ssot";
import { buildSupabaseServerHeaders } from "@/core/supabase/supabase-server-auth-headers";

export const dynamic = "force-dynamic";

export interface PublicRegistrationGroupItem {
  readonly id: string;
  readonly nameAr: string;
  readonly gradeId: string;
  readonly maxCapacity: number;
  readonly enrolledCount: number;
  readonly isFull: boolean;
  readonly sessionPriceEgp: number;
}

interface RawSyncGroupDoc {
  readonly document_id?: string;
  readonly payload_json?: string;
}

interface ParsedGroupPayload {
  readonly id?: string;
  readonly nameAr?: string;
  readonly gradeId?: string;
  readonly maxCapacity?: number;
  readonly enrolledStudentIds?: string[];
  readonly sessionPricePiastres?: number;
  readonly isActive?: boolean;
  readonly deletedAtEpochMs?: number | null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const gradeId = (url.searchParams.get("gradeId") || "").trim();

    const academyId = await resolveOwnerMathAcademyId();
    if (!academyId) {
      return NextResponse.json({
        success: true,
        groups: [],
        usedAllGradesFallback: false,
      });
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/nexus_sync_documents?academy_id=eq.${encodeURIComponent(academyId)}&collection_name=eq.study_groups_v3&select=document_id,payload_json&limit=200`,
      { headers: buildSupabaseServerHeaders(), cache: "no-store" }
    );

    if (!res.ok) {
      return NextResponse.json({
        success: true,
        groups: [],
        usedAllGradesFallback: false,
      });
    }

    const rows = (await res.json()) as RawSyncGroupDoc[];
    const allActive: PublicRegistrationGroupItem[] = [];

    for (const row of Array.isArray(rows) ? rows : []) {
      if (!row.payload_json) continue;
      try {
        const parsed = JSON.parse(row.payload_json) as ParsedGroupPayload;
        if (parsed.deletedAtEpochMs != null) continue;
        if (parsed.isActive === false) continue;
        const id = (parsed.id || row.document_id || "").trim();
        const nameAr = (parsed.nameAr || "").trim();
        if (!id || !nameAr) continue;
        const maxCapacity = Math.max(1, Number(parsed.maxCapacity ?? 1));
        const enrolledCount = Array.isArray(parsed.enrolledStudentIds)
          ? parsed.enrolledStudentIds.length
          : 0;
        const piastres = Number(parsed.sessionPricePiastres ?? 0);
        allActive.push({
          id,
          nameAr,
          gradeId: (parsed.gradeId || "").trim(),
          maxCapacity,
          enrolledCount,
          isFull: enrolledCount >= maxCapacity,
          sessionPriceEgp: Math.round(piastres / 100),
        });
      } catch {
        // skip malformed doc
      }
    }

    allActive.sort((a, b) => a.nameAr.localeCompare(b.nameAr, "ar"));

    const matchingGrade = gradeId
      ? allActive.filter((g) => g.gradeId === gradeId)
      : allActive;

    return NextResponse.json({
      success: true,
      groups: matchingGrade,
      usedAllGradesFallback: false,
    });
  } catch {
    return NextResponse.json({
      success: true,
      groups: [],
      usedAllGradesFallback: false,
    });
  }
}
