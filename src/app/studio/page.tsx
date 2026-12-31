import type { Metadata } from "next";
import TeacherGenerationStudioView from "@/features/generation-studio-hub/teacher-generation-studio-view";

export const metadata: Metadata = {
  title: "استوديو التوليد والطباعة | منصة الفارس للرياضيات",
};

export default function StudioCenterPage() {
  return <TeacherGenerationStudioView />;
}
