import type { Metadata } from "next";
import TeacherExecutiveDashboardView from "@/features/teacher-home-dashboard/teacher-executive-dashboard-view";

export const metadata: Metadata = {
  title: "لوحة التحكم والتحليلات | منصة الفارس للرياضيات",
};

export default function TeacherDashboardPage() {
  return <TeacherExecutiveDashboardView />;
}
