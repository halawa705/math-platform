import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "منصة الفارس للرياضيات",
    short_name: "الفارس",
    description:
      "المنصة التعليمية المتخصصة في الرياضيات والاختبارات التفاعلية والرسوم الهندسية الدقيقة",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F5EE",
    theme_color: "#182644",
    dir: "rtl",
    lang: "ar",
    icons: [
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
