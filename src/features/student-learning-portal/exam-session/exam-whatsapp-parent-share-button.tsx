"use client";

/**
 * @file exam-whatsapp-parent-share-button.tsx
 * @description زر مشاركة نتيجة الاختبار الفورية مع ولي الأمر على واتساب برسالة منسقة باسم المنصة والمعلم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { Share2 } from "lucide-react";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_EXAM_WHATSAPP_PARENT_SHARE_BUTTON =
  "exam_whatsapp_parent_share_button" as const;

export function buildExamParentWhatsappShareUrl(params: {
  readonly studentNameAr: string;
  readonly examTitleAr: string;
  readonly percentageScore: number;
  readonly isHonor: boolean;
}): string {
  const identity = loadTeacherIdentitySSOT();
  const honorLine = params.isHonor
    ? "🏆 وحصل على شرف الانضمام لقاعة المتميزين!"
    : "💪 وجارٍ مراجعة الحلول النموذجية للاستعداد للاختبار القادم.";
  const msg = [
    `*${identity.platformBrandName}* — إشعار نتيجة اختبار`,
    `الطالب: *${params.studentNameAr || "بطل المنصة"}*`,
    `الاختبار: ${params.examTitleAr}`,
    `النتيجة: *${params.percentageScore}٪*`,
    honorLine,
    `إشراف: ${identity.teacherFullName}`,
  ].join("\n");
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export default function ExamWhatsappParentShareButton(props: {
  readonly studentNameAr: string;
  readonly examTitleAr: string;
  readonly percentageScore: number;
  readonly isHonor: boolean;
}) {
  const url = buildExamParentWhatsappShareUrl(props);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="w-full min-h-[44px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
    >
      <Share2 className="w-4 h-4" />
      <span>مشاركة نتيجتي مع ولي الأمر على واتساب</span>
    </a>
  );
}
