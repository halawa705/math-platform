import React from "react";
import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import GlobalHorizontalScrollEnhancer from "@/components/global-ui/global-horizontal-scroll-enhancer";
import {
  SELF_HOSTED_ARABIC_FONTS_CLASS_NAME,
  SELF_HOSTED_ARABIC_FONTS_STYLE,
} from "./self-hosted-arabic-fonts-registry";

function resolveSiteMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : "") ||
    "https://math-platform.vercel.app";
  try {
    return new URL(raw);
  } catch {
    return new URL("https://math-platform.vercel.app");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveSiteMetadataBase(),
  title: "منصة الفارس للرياضيات | أ/ إسلام حلاوة",
  description:
    "المنصة التعليمية المتخصصة في الرياضيات — اختبارات إلكترونية بالتصحيح الفوري، مذكرات دراسية، وقاعة المتميزين.",
  applicationName: "منصة الفارس للرياضيات",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "الفارس",
  },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    title: "منصة الفارس للرياضيات | أ/ إسلام حلاوة",
    description:
      "ادخل الآن بكود الطالب لأداء الاختبارات الإلكترونية التفاعلية ومتابعة درجاتك ومذكراتك.",
  },
  twitter: {
    card: "summary_large_image",
    title: "منصة الفارس للرياضيات | أ/ إسلام حلاوة",
    description:
      "المنصة التعليمية المتخصصة في الرياضيات والاختبارات التفاعلية.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F4EC" },
    { media: "(prefers-color-scheme: dark)", color: "#101218" },
  ],
};

const PRE_PAINT_THEME_SCRIPT = `(function(){try{var r=document.documentElement;var m=localStorage.getItem("math_platform_theme_mode_v1");var d=m==="dark"||(m==="system"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d){r.classList.add("dark");r.setAttribute("data-theme","dark");}else{r.classList.remove("dark");r.setAttribute("data-theme","light");}var p=localStorage.getItem("math_platform_palette_preset_v1");if(!p){var t=localStorage.getItem("math_platform_teacher_settings_ssot_v4");if(t){var o=JSON.parse(t);if(o&&o.platformPalettePreset)p=o.platformPalettePreset;}}if(p==="emerald_copper"){r.setAttribute("data-palette","emerald_copper");}else{r.removeAttribute("data-palette");}}catch(e){}})();`;

export default function RootPlatformLayout({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={SELF_HOSTED_ARABIC_FONTS_CLASS_NAME}
      style={SELF_HOSTED_ARABIC_FONTS_STYLE}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_THEME_SCRIPT }} />
      </head>
      <body className="bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased selection:bg-[var(--brand-gold)]/20 selection:text-[var(--brand-primary)]">
        <GlobalHorizontalScrollEnhancer />
        {children}
      </body>
    </html>
  );
}
