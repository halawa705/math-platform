import type { Metadata } from "next";
import TeacherCurriculumLibraryView from "@/features/curriculum-library-hub/teacher-curriculum-library-view";

export const metadata: Metadata = {
  title: "مستكشف المنهج والأرشيف | منصة الفارس للرياضيات",
};

export default function LibraryCenterPage() {
  return <TeacherCurriculumLibraryView />;
}
