"use client";

/**
 * @file student-digital-identity-card-modal.tsx
 * @description بطاقة هوية الطالب الرقمية التفاعلية مع رمز شريطي حتمي (Code 39 SVG) ونسخ الكود السريع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطراً).
 */

import { useMemo, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { loadTeacherIdentitySSOT } from "@/core/ssot/teacher-identity-ssot";

export const MODULE_ID_STUDENT_DIGITAL_IDENTITY_CARD_MODAL =
  "student_digital_identity_card_modal" as const;

const CODE39_PATTERNS: Readonly<Record<string, string>> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", "A": "wnnnnwnnw", "B": "nnwnnwnnw",
  "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn",
  "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
  "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww",
  "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn",
  "S": "nnwnnnwwn", "T": "nnnnwnwwn", "U": "wwnnnnnnw", "V": "nwwnnnnnw",
  "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn",
  "-": "nwnnnnwnw", "*": "nwnnwnwnn",
};

function buildCode39Bars(rawCode: string): { readonly totalWidth: number; readonly bars: ReadonlyArray<{ readonly x: number; readonly w: number }> } {
  const clean = `*${rawCode.toUpperCase().replace(/[^0-9A-Z-]/g, "")}*`;
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;
  for (const ch of clean) {
    const pattern = CODE39_PATTERNS[ch] || CODE39_PATTERNS["-"];
    for (let i = 0; i < pattern.length; i++) {
      const width = pattern[i] === "w" ? 3 : 1;
      if (i % 2 === 0) bars.push({ x: cursor, w: width });
      cursor += width;
    }
    cursor += 1;
  }
  return { totalWidth: cursor + 4, bars };
}

export default function StudentDigitalIdentityCardModal({
  studentNameAr,
  studentCode,
  gradeNameAr,
  onClose,
}: {
  readonly studentNameAr: string;
  readonly studentCode: string;
  readonly gradeNameAr: string;
  readonly onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const identity = loadTeacherIdentitySSOT();
  const quickCode = studentCode.replace(/^MATH-/i, "");
  const barcode = useMemo(() => buildCode39Bars(studentCode), [studentCode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quickCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-sm w-full rounded-3xl overflow-hidden shadow-2xl border border-[var(--brand-gold)]/55 bg-[var(--bg-surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 bg-[var(--hero-bg)] text-[var(--hero-fg)] flex items-center justify-between gap-2 border-b border-[var(--brand-gold)]/40">
          <div>
            <div className="text-[11px] font-bold text-[var(--brand-gold)]">
              بطاقة الطالب الرقمية الرسمية
            </div>
            <div className="text-sm font-black">{identity.platformBrandName}</div>
          </div>
          <button
            type="button"
            aria-label="إغلاق البطاقة"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="space-y-1">
            <div className="text-base font-black text-[var(--text-primary)]">{studentNameAr}</div>
            <div className="text-xs font-bold text-[var(--brand-gold)]">{gradeNameAr}</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)] font-bold">الكود السريع:</span>
              <span className="font-mono font-black text-lg text-[var(--brand-primary)]">{quickCode}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)] font-bold">الكود الرسمي:</span>
              <span className="font-mono font-black text-[var(--text-primary)]">{studentCode}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-slate-200 flex flex-col items-center gap-1.5">
            <svg
              viewBox={`0 0 ${barcode.totalWidth} 44`}
              className="w-full h-11 max-w-[260px]"
              aria-label={`باركود كود الطالب ${studentCode}`}
            >
              {barcode.bars.map((b, i) => (
                <rect key={i} x={b.x} y={2} width={b.w} height={40} fill="#182644" />
              ))}
            </svg>
            <span className="font-mono text-[10px] font-black text-slate-600 tracking-widest">
              {studentCode}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="w-full min-h-[44px] rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "تم نسخ كود الدخول ✓" : "نسخ كود الدخول السريع"}</span>
          </button>

          <p className="text-[11px] font-bold text-[var(--text-secondary)]">
            إشراف: {identity.teacherFullName} • احتفظ بلقطة شاشة للبطاقة
          </p>
        </div>
      </div>
    </div>
  );
}
