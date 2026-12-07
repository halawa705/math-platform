"use client";

/**
 * @file student-honor-certificate-generator.tsx
 * @description مولد شهادات التقدير والتفوق الرياضي للطلاب بعد اجتياز الاختبار الإلكتروني بالهوية الموحدة والأيقونات الخطية.
 */

import { useEffect, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  loadTeacherIdentitySSOT,
} from "@/core/ssot/teacher-identity-ssot";
import { toEasternNumeralsSSOT } from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_STUDENT_HONOR_CERTIFICATE_GENERATOR =
  "student_honor_certificate_generator" as const;

export interface StudentHonorCertificateGeneratorProps {
  readonly studentNameArabic: string;
  readonly examTitleArabic: string;
  readonly percentageScore: number;
}

export default function StudentHonorCertificateGenerator({
  studentNameArabic,
  examTitleArabic,
  percentageScore,
}: StudentHonorCertificateGeneratorProps) {
  const [identity, setIdentity] = useState(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT);
  useEffect(() => setIdentity(loadTeacherIdentitySSOT()), []);

  return (
    <div className="p-6 rounded-3xl bg-gradient-to-br from-[var(--bg-surface-muted)] via-[var(--bg-surface)] to-[var(--podium-first-bg)] border-2 border-[var(--brand-gold)]/70 shadow-lg text-center space-y-2.5">
      <div className="w-12 h-12 mx-auto rounded-full bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] flex items-center justify-center shadow-sm">
        <PlatformVectorIcon name="award" className="w-6 h-6" />
      </div>
      <div className="text-xs font-black text-[var(--brand-gold)]">
        شهادة تفوق وإتقان في الرياضيات — {identity.platformBrandName}
      </div>
      <h4 className="text-base sm:text-lg font-black text-[var(--text-primary)]">
        الطالب المتفوق: {studentNameArabic}
      </h4>
      <p className="text-xs font-bold text-[var(--text-secondary)]">
        اجتاز بنجاح ({examTitleArabic}) بنسبة إتقان{" "}
        <span className="font-black text-[var(--brand-primary)]">
          {toEasternNumeralsSSOT(percentageScore)}٪
        </span>
      </p>
      <div className="pt-1 text-[11px] font-extrabold text-[var(--text-secondary)]">
        إشراف: {identity.teacherFullName}
      </div>
    </div>
  );
}
