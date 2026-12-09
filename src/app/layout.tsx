import React from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import GlobalHorizontalScrollEnhancer from "@/components/global-ui/global-horizontal-scroll-enhancer";
import { SELF_HOSTED_ARABIC_FONTS_CLASS_NAME } from "./self-hosted-arabic-fonts-registry";

export const metadata = {
  title: "أكاديمية الرياضيات المتخصصة | منصة النخبة الرياضية",
  description:
    "المنصة التعليمية المتخصصة في فروع الرياضيات البحتة والتطبيقية والرسوم الهندسية الدقيقة",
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
    >
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=5"
        />
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_THEME_SCRIPT }} />
      </head>
      <body className="bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased selection:bg-[var(--brand-gold)]/20 selection:text-[var(--brand-primary)]">
        <GlobalHorizontalScrollEnhancer />
        {children}
      </body>
    </html>
  );
}
