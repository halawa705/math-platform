import type { Metadata } from "next";
import TeacherPlatformSettingsView from "@/features/teacher-settings-hub/teacher-platform-settings-view";

export const metadata: Metadata = {
  title: "الإعدادات والصفوف | منصة الفارس للرياضيات",
};

export default function TeacherSettingsPage() {
  return <TeacherPlatformSettingsView />;
}
