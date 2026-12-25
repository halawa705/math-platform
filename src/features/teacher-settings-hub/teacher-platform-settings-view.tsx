"use client";

/**
 * @file teacher-platform-settings-view.tsx
 * @description مركز إعدادات المعلم (`/settings`) بتصميم هادئ: أقسام قابلة للطي (الشعار، بيانات المعلم، الصفوف، روابط NotebookLM)
 * تُحفظ تلقائياً كمصدر وحيد للحقيقة (SSOT) مع زر حفظ واحد أسفل الصفحة.
 */

import { useEffect, useState } from "react";
import TopFourCentersNavigationBar from "@/components/global-ui/top-four-centers-navigation-bar";
import CalmPageTitleHeader from "@/components/global-ui/calm-page-title-header";
import StudioCollapsibleSectionCard from "@/features/generation-studio-hub/studio-collapsible-section-card";
import {
  DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
  loadTeacherIdentitySSOT,
  refreshTeacherIdentityFromSupabaseSSOT,
  saveTeacherIdentitySSOT,
  type OwnerTeacherIdentity,
} from "@/core/ssot/teacher-identity-ssot";
import SettingsPlatformLogoSection from "./settings-platform-logo-section";
import SettingsTeacherIdentitySection from "./settings-teacher-identity-section";
import SettingsEnabledGradesSection from "./settings-enabled-grades-section";
import SettingsNotebooklmLinksSection from "./settings-notebooklm-links-section";
import SettingsThemePaletteSection from "./settings-theme-palette-section";
import SettingsGoogleDriveBridgeCard from "./settings-google-drive-bridge-card";
import SettingsFcmNotificationsCard from "./settings-fcm-notifications-card";
import SettingsStudentAnnouncementSection from "./settings-student-announcement-section";
import SettingsRegistrationGateSection from "./settings-registration-gate-section";
import SettingsAnnualWipeAndKeepaliveCard from "./settings-annual-wipe-and-keepalive-card";
import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";
import {
  PALETTE_UPDATED_EVENT_NAME,
  PLATFORM_PALETTE_PRESETS_SSOT,
  resolveActivePalettePresetSSOT,
} from "@/core/design-system/platform-palette-preset-ssot";

export const MODULE_ID_TEACHER_PLATFORM_SETTINGS_VIEW =
  "teacher_platform_settings_view" as const;

export default function TeacherPlatformSettingsView() {
  const [identity, setIdentity] = useState<OwnerTeacherIdentity>(
    DEFAULT_OWNER_TEACHER_IDENTITY_SSOT
  );
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [activePaletteName, setActivePaletteName] = useState<string>(PLATFORM_PALETTE_PRESETS_SSOT[0].nameAr);

  useEffect(() => {
    setIdentity(loadTeacherIdentitySSOT());
    void refreshTeacherIdentityFromSupabaseSSOT().then((synced) => setIdentity(synced));
    const syncPaletteName = () => {
      const id = resolveActivePalettePresetSSOT();
      const found = PLATFORM_PALETTE_PRESETS_SSOT.find((p) => p.id === id);
      if (found) setActivePaletteName(found.nameAr);
    };
    syncPaletteName();
    window.addEventListener(PALETTE_UPDATED_EVENT_NAME, syncPaletteName);
    return () => window.removeEventListener(PALETTE_UPDATED_EVENT_NAME, syncPaletteName);
  }, []);

  const applyAndPersist = (next: OwnerTeacherIdentity) => {
    setIdentity(next);
    saveTeacherIdentitySSOT(next);
  };

  const handleSave = () => {
    if (saveTeacherIdentitySSOT(identity)) {
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    }
  };

  return (
    <div
      dir="rtl"
      className="platform-page-shell min-h-screen overflow-x-hidden pb-32 md:pb-16"
    >
      <TopFourCentersNavigationBar activeCenter="settings" />

      <main className="max-w-3xl mx-auto px-3 sm:px-5 pt-4 space-y-3">
        <CalmPageTitleHeader
          titleAr="الإعدادات والصفوف"
          hintAr="كل تعديل يُحفظ فوراً وينعكس في الشريط العلوي والتذييل والمطبوعات"
        />

        <StudioCollapsibleSectionCard
          icon="palette"
          titleAr="المظهر وألوان المنصة"
          summaryAr={activePaletteName}
          defaultOpen
        >
          <SettingsThemePaletteSection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="shield"
          titleAr="شعار المنصة"
          summaryAr={identity.platformBrandName}
          defaultOpen
        >
          <SettingsPlatformLogoSection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="sparkles"
          titleAr="رسالة المعلم اليومية (تزامن تطبيق Academy Nexus)"
          summaryAr={identity.studentAnnouncementText?.trim() ? "رسالة نشطة تُرسل للتطبيق" : "لا توجد رسالة نشطة"}
        >
          <SettingsStudentAnnouncementSection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="user"
          titleAr="بيانات المعلم والمطبوعات"
          summaryAr={identity.teacherFullName}
        >
          <SettingsTeacherIdentitySection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="student"
          titleAr="الصفوف الدراسية"
          summaryAr={`${identity.enabledGradeIds.length} صفوف مفعّلة هذا العام`}
        >
          <SettingsEnabledGradesSection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="book"
          titleAr="روابط دفاتر NotebookLM"
          summaryAr="رابط واحد لكل صف مفعّل"
        >
          <SettingsNotebooklmLinksSection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="archive"
          titleAr="النسخ التلقائي إلى Google Drive"
          summaryAr={identity.googleDriveWebhookUrl ? "متصل بحساب overmath.math@gmail.com" : "غير مربوط بعد"}
        >
          <SettingsGoogleDriveBridgeCard identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="shield"
          titleAr="بوابة تسجيل الطلاب وكود الدعوة السري"
          summaryAr={identity.registrationInviteCode ? "مفعّل: كود دعوة سري للتفعيل الفوري" : "مغلق: موافقة المعلم إلزامية"}
        >
          <SettingsRegistrationGateSection identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="sparkles"
          titleAr="إشعارات موبايل الطالب (Supabase الموحدة)"
          summaryAr="إشعارات الاختبارات والمذكرات والمراجعات بدون Firebase"
        >
          <SettingsFcmNotificationsCard />
        </StudioCollapsibleSectionCard>

        <StudioCollapsibleSectionCard
          icon="shield"
          titleAr="بوت تنشيط Supabase وتنظيف الطلاب السنوي (31 يوليو)"
          summaryAr={identity.autoAnnualStudentWipeEnabled !== false ? "مفعّل: مسح تلقائي للطلاب نهاية شهر 7" : "متوقف مؤقتاً"}
        >
          <SettingsAnnualWipeAndKeepaliveCard identity={identity} onChange={applyAndPersist} />
        </StudioCollapsibleSectionCard>

        <button
          type="button"
          onClick={handleSave}
          className={`${PLATFORM_UI_SSOT.primaryButton} w-full min-h-[48px]`}
        >
          {isSaved ? "✓ تم الحفظ" : "حفظ الإعدادات"}
        </button>
      </main>
    </div>
  );
}
