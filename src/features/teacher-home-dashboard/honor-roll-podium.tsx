"use client";

/**
 * @file honor-roll-podium.tsx
 * @description منصة التتويج الموحدة ثلاثية الأبعاد لقاعة المتميزين بالهوية الكريمية والكحلية المخملية والذهبية.
 * تعرض المراكز الثلاثة بتدرج بصري أنيق (الأول بالمنتصف مرتفعاً بإطار ذهبي) متناغم مع الوضعين النهاري والليلي.
 */

import { useEffect, useState } from "react";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import type { HonorStudentEntry } from "./grade-honor-roll-ssot";

export interface HonorRollPodiumProps {
  readonly gradeNameAr: string;
  readonly entries: readonly HonorStudentEntry[];
  readonly hasActiveExam: boolean;
  readonly activeExamTitleAr: string;
  readonly finalizedExamTitleAr?: string;
  readonly minPercentage: number;
  readonly showStudentCodes?: boolean;
}

const PODIUM_SLOTS = [
  { index: 1, rankNum: "٢", rankLabel: "المركز الثاني", isFirst: false },
  { index: 0, rankNum: "١", rankLabel: "المركز الأول", isFirst: true },
  { index: 2, rankNum: "٣", rankLabel: "المركز الثالث", isFirst: false },
] as const;

export default function HonorRollPodium({
  gradeNameAr,
  entries,
  hasActiveExam,
  activeExamTitleAr,
  finalizedExamTitleAr,
  minPercentage,
  showStudentCodes = false,
}: HonorRollPodiumProps) {
  const [liveAvatars, setLiveAvatars] = useState<Readonly<Record<string, string>>>({});
  const [brokenCodes, setBrokenCodes] = useState<Readonly<Record<string, boolean>>>({});

  const codesKey = entries
    .map((e) => e.studentCode.toUpperCase())
    .sort()
    .join(",");

  useEffect(() => {
    if (!codesKey) return;
    let active = true;
    fetch(`/api/students/public-avatars?codes=${encodeURIComponent(codesKey)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; avatars?: Record<string, string> } | null) => {
        if (active && data?.success && data.avatars) {
          setLiveAvatars(data.avatars);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [codesKey]);

  const subtitle =
    entries.length > 0
      ? `${gradeNameAr} — أوائل آخر اختبار منتهٍ${finalizedExamTitleAr ? ` (${finalizedExamTitleAr})` : ""} (من ${minPercentage}٪ فأكثر)${hasActiveExam ? " • وتُعلَن نتائج الاختبار الجاري بعد انتهاء موعده" : ""}`
      : hasActiveExam
        ? `${gradeNameAr} — ${activeExamTitleAr} • تُعلَن المراكز الثلاثة الأولى بعد انتهاء موعد الاختبار لإتاحة الفرصة لجميع الطلاب`
        : `${gradeNameAr} — ستُعلَن قاعة المتميزين تلقائياً بعد انتهاء موعد أول اختبار`;

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold text-[var(--text-secondary)]">{subtitle}</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        {PODIUM_SLOTS.map(({ index, rankNum, rankLabel, isFirst }) => {
          const entry = entries[index];

          if (!entry) {
            return (
              <div
                key={index}
                className={`rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-muted)]/55 text-center space-y-1.5 ${
                  isFirst ? "px-4 py-7 order-1 sm:order-2" : index === 1 ? "px-4 py-5 order-2 sm:order-1" : "px-4 py-4 order-3 sm:order-3"
                }`}
              >
                <div className="w-8 h-8 mx-auto rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-xs font-black text-[var(--text-secondary)]">
                  {rankNum}
                </div>
                <div className="text-xs font-black text-[var(--text-secondary)]">{rankLabel}</div>
                <div className="text-[11px] font-bold text-[var(--text-secondary)]/75">
                  في انتظار طالب متأهل
                </div>
              </div>
            );
          }

          const codeKey = entry.studentCode.toUpperCase();
          const avatarSrc = brokenCodes[codeKey]
            ? ""
            : liveAvatars[codeKey] || entry.avatarUrl || "";

          return (
            <div
              key={index}
              style={{
                backgroundColor: isFirst ? "var(--podium-first-bg)" : "var(--podium-other-bg)",
                borderColor: isFirst ? "var(--podium-first-border)" : "var(--border-hairline)",
              }}
              className={`rounded-2xl border text-center space-y-2 transition-transform ${
                isFirst
                  ? "px-4 pt-6 pb-5 border-[1.5px] shadow-sm order-1 sm:order-2"
                  : index === 1
                    ? "px-4 pt-4 pb-4 order-2 sm:order-1"
                    : "px-4 pt-3.5 pb-3.5 order-3 sm:order-3"
              }`}
            >
              <div className="relative mx-auto w-fit">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={entry.studentNameAr}
                    onError={() =>
                      setBrokenCodes((prev) => ({ ...prev, [codeKey]: true }))
                    }
                    className={`rounded-full object-cover border-2 ${
                      isFirst
                        ? "w-16 h-16 border-[var(--brand-gold)] shadow-sm"
                        : "w-13 h-13 border-[var(--brand-primary)]/40"
                    }`}
                  />
                ) : (
                  <div
                    className={`mx-auto rounded-full flex items-center justify-center font-black ${
                      isFirst
                        ? "w-12 h-12 bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] shadow-xs"
                        : "w-10 h-10 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs"
                    }`}
                  >
                    {isFirst ? (
                      <PlatformVectorIcon name="crown" className="w-5 h-5" />
                    ) : (
                      rankNum
                    )}
                  </div>
                )}
                {avatarSrc && (
                  <span
                    className={`absolute -bottom-1 -left-1 rounded-full flex items-center justify-center font-black border border-[var(--bg-surface)] ${
                      isFirst
                        ? "w-6 h-6 bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]"
                        : "w-5 h-5 bg-[var(--bg-surface)] text-[var(--text-primary)] text-[10px]"
                    }`}
                  >
                    {isFirst ? (
                      <PlatformVectorIcon name="crown" className="w-3.5 h-3.5" />
                    ) : (
                      rankNum
                    )}
                  </span>
                )}
              </div>

              <div
                className={`text-[11px] font-black ${
                  isFirst ? "text-[var(--brand-gold)]" : "text-[var(--text-secondary)]"
                }`}
              >
                {rankLabel}
              </div>

              <div className="text-sm font-black text-[var(--text-primary)] leading-snug">
                {entry.studentNameAr}
              </div>

              {showStudentCodes && (
                <div className="text-[10px] font-mono font-bold text-[var(--text-secondary)] flex items-center justify-center gap-1.5 flex-wrap">
                  <span>كود: {entry.studentCode}</span>
                  {entry.isSibling && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--brand-primary)] font-sans font-extrabold">
                      إخوة
                    </span>
                  )}
                </div>
              )}

              <div>
                <span
                  className={`inline-block px-3 py-0.5 rounded-full text-xs font-black ${
                    isFirst
                      ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)]"
                      : "bg-[var(--brand-primary)]/12 text-[var(--brand-primary)]"
                  }`}
                >
                  {entry.averagePercentage}٪
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
