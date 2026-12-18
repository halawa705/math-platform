import Link from "next/link";

export default function PlatformNotFoundPage() {
  return (
    <main
      dir="rtl"
      className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <div className="max-w-md w-full p-7 rounded-3xl platform-card text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--hero-bg)] border border-[var(--brand-gold)]/50 text-[var(--brand-gold)] flex items-center justify-center text-xl font-black">
          404
        </div>
        <h1 className="text-lg font-black">هذه الصفحة غير موجودة</h1>
        <p className="text-xs font-bold text-[var(--text-secondary)] leading-relaxed">
          ربما تم نقل الرابط أو كتابته بشكل غير صحيح. يمكنك العودة لصفحة الدخول الرئيسية بضغطة واحدة.
        </p>
        <Link
          href="/"
          className="inline-flex w-full min-h-[44px] px-4 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-xs font-black items-center justify-center"
        >
          العودة للصفحة الرئيسية
        </Link>
      </div>
    </main>
  );
}
