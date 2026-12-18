"use client";

import Link from "next/link";

export default function PlatformSegmentErrorPage({
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <main
      dir="rtl"
      className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <div className="max-w-md w-full p-7 rounded-3xl platform-card text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--hero-bg)] border border-[var(--brand-gold)]/50 text-[var(--hero-fg)] flex items-center justify-center text-2xl font-black">
          ∑
        </div>
        <h1 className="text-lg font-black">حدث عطل مؤقت أثناء تحميل الصفحة</h1>
        <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
          لا تقلق، بياناتك ودرجاتك محفوظة بأمان. اضغط على «إعادة المحاولة» أو ارجع للصفحة الرئيسية.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-xs font-black cursor-pointer"
          >
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="flex-1 min-h-[44px] px-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)] text-xs font-black flex items-center justify-center"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
