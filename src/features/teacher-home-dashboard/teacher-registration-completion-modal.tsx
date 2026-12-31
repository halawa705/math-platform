"use client";

/**
 * @file teacher-registration-completion-modal.tsx
 * @description نافذة استكمال البيانات المالية والمجموعة للطالب الجديد عند موافقة المعلم من الموقع:
 * المجموعة، نظام الدفع (بالحصة / شهري 4 / شهري 8 / منحة / خصم خاص)، عدد الحصص التي فاتت من بداية الشهر، والملاحظات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 260 سطراً).
 */

import { useEffect, useState } from "react";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import type { PublicGroupOption } from "@/features/unified-auth/student-unified-registration-fields";

export interface PendingRegForCompletion {
  readonly studentCode: string;
  readonly altNumericCode: string;
  readonly fullNameAr: string;
  readonly gradeId: string;
  readonly gradeNameAr: string;
  readonly phone: string;
  readonly studentPhone?: string;
  readonly parentPhone?: string;
  readonly secondaryParentPhone?: string;
  readonly isFemale?: boolean;
  readonly preferredGroupId?: string;
  readonly preferredGroupNameAr?: string;
  readonly notesAr?: string;
}

export interface CompletedRegistrationPayload {
  readonly enrolledGroupIds: string[];
  readonly pricingModeName: string;
  readonly customDiscountPiastres: number;
  readonly discountBearerName: string;
  readonly missedSessionsAtJoin: number;
  readonly monthlyPackageCapacity: number;
  readonly monthlyPackageRemainingSessions: number;
  readonly notesAr: string;
}

export default function TeacherRegistrationCompletionModal({
  item,
  busy,
  onCancel,
  onConfirm,
}: {
  readonly item: PendingRegForCompletion;
  readonly busy: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (payload: CompletedRegistrationPayload) => void;
}) {
  const [groups, setGroups] = useState<readonly PublicGroupOption[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(
    item.preferredGroupId ? [item.preferredGroupId] : []
  );
  const [pricingMode, setPricingMode] = useState("perSession");
  const [discountEgp, setDiscountEgp] = useState("0");
  const [discountBearer, setDiscountBearer] = useState("proportionalBoth");
  const [missedSessions, setMissedSessions] = useState(0);
  const [paidThisMonthNow, setPaidThisMonthNow] = useState(false);
  const [notesAr, setNotesAr] = useState(item.notesAr || "");

  useEffect(() => {
    let active = true;
    fetch(
      `/api/public/registration-groups?gradeId=${encodeURIComponent(item.gradeId)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { groups?: PublicGroupOption[] } | null) => {
        if (!active) return;
        const list = Array.isArray(data?.groups) ? data.groups : [];
        setGroups(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [item.gradeId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const isMonthly = pricingMode === "monthly4" || pricingMode === "monthly8";
  const capacity = pricingMode === "monthly4" ? 4 : pricingMode === "monthly8" ? 8 : 8;
  const clampedMissed = Math.min(Math.max(0, missedSessions), capacity - 1);
  const remainingThisMonth = capacity - clampedMissed;
  const selectedGroup = groups.find((g) => selectedGroupIds.includes(g.id));
  const estAmountEgp =
    selectedGroup && isMonthly ? selectedGroup.sessionPriceEgp * remainingThisMonth : 0;

  const toggleGroup = (gid: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]
    );
  };

  const handleConfirm = () => {
    const discVal = Math.max(0, Math.round(Number(discountEgp || "0") * 100));
    onConfirm({
      enrolledGroupIds: selectedGroupIds,
      pricingModeName: pricingMode,
      customDiscountPiastres: pricingMode === "customDiscount" ? discVal : 0,
      discountBearerName: discountBearer,
      missedSessionsAtJoin: isMonthly ? clampedMissed : 0,
      monthlyPackageCapacity: capacity,
      monthlyPackageRemainingSessions:
        isMonthly && paidThisMonthNow ? remainingThisMonth : 0,
      notesAr: notesAr.trim(),
    });
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="تكميل تسجيل وتفعيل الطالب"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[var(--text-primary)]">
              تكميل تسجيل وتفعيل الطالب
            </h3>
            <p className="text-xs font-bold text-[var(--text-secondary)] mt-0.5">
              {item.fullNameAr} • {item.gradeNameAr} • {item.isFemale ? "طالبة" : "طالب"}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-black text-[var(--text-secondary)] px-2 py-1 cursor-pointer"
          >
            إلغاء
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-xs font-bold space-y-1">
          <div>هاتف ولي الأمر: <span className="font-mono">{item.parentPhone || item.phone}</span></div>
          {item.studentPhone && item.studentPhone !== item.parentPhone && (
            <div>هاتف الطالب: <span className="font-mono">{item.studentPhone}</span></div>
          )}
          {item.preferredGroupNameAr && (
            <div>المجموعة المطلوبة من الطالب: <span className="text-[var(--brand-gold)]">{item.preferredGroupNameAr}</span></div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-black text-[var(--text-secondary)]">
            التسكين في المجموعة:
          </label>
          {groups.length === 0 ? (
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">
              لا توجد مجموعات مسجلة لهذا الصف حالياً — يمكنك تسكينه لاحقاً من تطبيق الإدارة.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => {
                const sel = selectedGroupIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGroup(g.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-black border cursor-pointer ${
                      sel
                        ? "bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] border-[var(--brand-primary)]"
                        : "bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-hairline)]"
                    }`}
                  >
                    {g.nameAr} ({g.enrolledCount}/{g.maxCapacity})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-black text-[var(--text-secondary)] mb-1">
            نظام الدفع والمحاسبة:
          </label>
          <select
            value={pricingMode}
            onChange={(e) => {
              setPricingMode(e.target.value);
              setMissedSessions(0);
            }}
            className={PLATFORM_UI_SSOT.input}
          >
            <option value="perSession">بالحصة</option>
            <option value="monthly4">باقة شهرية (4 حصص)</option>
            <option value="monthly8">باقة شهرية (8 حصص)</option>
            <option value="scholarship">منحة مجانية</option>
            <option value="customDiscount">سعر مخفض خاص</option>
          </select>
        </div>

        {pricingMode === "customDiscount" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                قيمة الخصم في الحصة (ج.م):
              </label>
              <input
                type="number"
                min="0"
                value={discountEgp}
                onChange={(e) => setDiscountEgp(e.target.value)}
                className={PLATFORM_UI_SSOT.input}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                تحمّل الخصم:
              </label>
              <select
                value={discountBearer}
                onChange={(e) => setDiscountBearer(e.target.value)}
                className={PLATFORM_UI_SSOT.input}
              >
                <option value="proportionalBoth">توزيع مشترك</option>
                <option value="teacher">على المعلم</option>
                <option value="center">على السنتر</option>
              </select>
            </div>
          </div>
        )}

        {isMonthly && (
          <div className="p-3.5 rounded-2xl bg-[var(--podium-first-bg)] border border-[var(--brand-gold)]/55 space-y-2.5">
            <div className="text-xs font-black text-[var(--text-primary)]">
              فات على بداية الشهر كام حصة؟
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: capacity }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setMissedSessions(i)}
                  className={`min-w-[38px] min-h-[36px] px-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                    clampedMissed === i
                      ? "bg-[var(--brand-gold)] text-[var(--brand-gold-fg)] border-[var(--brand-gold)]"
                      : "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]"
                  }`}
                >
                  {i}
                </button>
              ))}
            </div>
            <div className="text-xs font-bold text-[var(--text-secondary)]">
              المتبقي للطالب في هذا الشهر:{" "}
              <span className="font-black text-[var(--brand-primary)]">
                {remainingThisMonth} حصة
              </span>{" "}
              من أصل {capacity}
              {estAmountEgp > 0 && ` • المطلوب تقريباً: ${estAmountEgp} ج.م`}
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={paidThisMonthNow}
                onChange={(e) => setPaidThisMonthNow(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--brand-primary)]"
              />
              <span>تم دفع باقي الشهر الآن (إضافة {remainingThisMonth} حصة لرصيده)</span>
            </label>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
            ملاحظات (اختياري):
          </label>
          <input
            type="text"
            value={notesAr}
            onChange={(e) => setNotesAr(e.target.value)}
            placeholder="أي ملاحظة مالية أو تعليمية..."
            className={PLATFORM_UI_SSOT.input}
          />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleConfirm}
          className={`${PLATFORM_UI_SSOT.goldButton} w-full disabled:opacity-50`}
        >
          <span>{busy ? "جارٍ التفعيل والمزامنة..." : "اعتماد وتفعيل الطالب (الموقع + التطبيق)"}</span>
        </button>
      </div>
    </div>
  );
}
