import type { Metadata } from "next";
import ElectronicExamsManagerView from "@/features/electronic-exams-hub/electronic-exams-manager-view";

export const metadata: Metadata = {
  title: "الاختبارات والواجبات | منصة الفارس للرياضيات",
};

export default function AssessmentsCenterPage() {
  return <ElectronicExamsManagerView />;
}
