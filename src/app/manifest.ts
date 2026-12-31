import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "منصة الفارس للرياضيات",
    short_name: "الفارس",
    description:
      "المنصة التعليمية المتخصصة في الرياضيات والاختبارات التفاعلية والرسوم الهندسية الدقيقة",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F4EC",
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
        src: "/icon-512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
