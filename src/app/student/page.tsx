import type { Metadata } from "next";
import StudentLearningPortalView from "@/features/student-learning-portal/student-learning-portal-view";

export const metadata: Metadata = {
  title: "بوابة الطالب | منصة الفارس للرياضيات",
};

export default function StudentPortalPage() {
  return <StudentLearningPortalView />;
}
