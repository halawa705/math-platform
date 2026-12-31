"use client";

/**
 * @file stealth-teacher-unlock-trigger.tsx
 * @description خاصية ذرية مستقلة: البوابة الخفية للمعلم المالك الوحيد للمنصة بالهوية الكحلية المخملية والذهبية.
 * لا يظهر أي زر "دخول المعلم" للطلاب؛ يتم التفعيل عبر نقر شعار (∑) 5 مرات متتالية
 * أو كتابة البادئة السرية في حقل كود الطالب، مع التحقق المباشر عبر `/api/auth/teacher-login`.
 */

import { useEffect, useState } from "react";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  IDENTITY_UPDATED_EVENT_NAME,
  loadTeacherIdentitySSOT,
} from "@/core/ssot/teacher-identity-ssot";
import PlatformVectorIcon from "@/core/design-system/platform-vector-icon-registry";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export interface StealthTeacherUnlockTriggerProps {
  readonly isUnlocked: boolean;
  readonly onUnlockSuccess: () => void;
  readonly onTeacherAuthenticated: () => void;
}

export default function StealthTeacherUnlockTrigger({
  isUnlocked,
  onUnlockSuccess,
  onTeacherAuthenticated,
}: StealthTeacherUnlockTriggerProps) {
  const [clickCount, setClickCount] = useState(0);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [identity, setIdentity] = useState(DEFAULT_OWNER_TEACHER_IDENTITY_SSOT);

  useEffect(() => {
    setIdentity(loadTeacherIdentitySSOT());
    const sync = () => setIdentity(loadTeacherIdentitySSOT());
    window.addEventListener(IDENTITY_UPDATED_EVENT_NAME, sync);
    return () => window.removeEventListener(IDENTITY_UPDATED_EVENT_NAME, sync);
  }, []);

  const handleEmblemClick = () => {
    const next = clickCount + 1;
    if (next >= DEFAULT_OWNER_TEACHER_IDENTITY_SSOT.stealthEmblemClicksRequired) {
      setClickCount(0);
      onUnlockSuccess();
    } else {
      setClickCount(next);
    }
  };

  const handleTeacherSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError(null);
    if (!password.trim()) {
      setAuthError("يرجى إدخال كلمة المرور");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/teacher-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });

      const data = (await res.json()) as { success: boolean; error?: string };
      if (res.ok && data.success) {
        onTeacherAuthenticated();
      } else {
        setAuthError(data.error || "بيانات الدخول غير صحيحة");
      }
    } catch {
      setAuthError("تعذر التحقق من الخادم، يرجى المحاولة لاحقاً");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      {/* الشعار الرياضي ∑ الذي يعمل كبوابة سرية عند النقر الخماسي */}
      <div
        onClick={handleEmblemClick}
        className="w-16 h-16 rounded-3xl bg-[var(--hero-bg)] border-2 border-[var(--brand-gold)]/55 text-[var(--hero-fg)] flex items-center justify-center text-3xl font-black shadow-md select-none mb-3 overflow-hidden cursor-pointer hover:scale-105 active:scale-95 transition-transform"
      >
        {identity.platformLogoUrl ? (
          <img
            src={identity.platformLogoUrl}
            alt={identity.platformBrandName}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-serif leading-none">
            {identity.platformLogoSymbol && identity.platformLogoSymbol !== "🛡️"
              ? identity.platformLogoSymbol
              : "∑"}
          </span>
        )}
      </div>

      {isUnlocked && (
        <form
          onSubmit={handleTeacherSubmit}
          className="w-full mt-3 p-4 rounded-2xl border border-[var(--brand-gold)]/50 bg-[var(--bg-surface-muted)] space-y-2.5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-[var(--text-primary)] flex items-center gap-1.5">
              <PlatformVectorIcon name="shield" className="w-4 h-4 text-[var(--brand-gold)]" />
              <span>بوابة المعلم المالك الحصري</span>
            </p>
            <span className="text-[10px] font-bold text-[var(--brand-gold)]">
              {identity.teacherFullName}
            </span>
          </div>

          <div className="space-y-2">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="اسم المستخدم..."
              autoComplete="username"
              className={PLATFORM_UI_SSOT.input}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور..."
              autoComplete="current-password"
              autoFocus
              className={PLATFORM_UI_SSOT.input}
            />
          </div>

          {authError && (
            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-50`}
          >
            <span>{isSubmitting ? "جاري التحقق الآمن..." : "فتح استوديو المعلم المالك"}</span>
            <PlatformVectorIcon name="chevron-left" className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
}
