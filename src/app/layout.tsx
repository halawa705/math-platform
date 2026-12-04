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

export default function RootPlatformLayout({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={SELF_HOSTED_ARABIC_FONTS_CLASS_NAME}>
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=5"
        />
      </head>
      <body className="bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100 antialiased selection:bg-teal-500/20 selection:text-teal-700 dark:selection:text-teal-300">
        <GlobalHorizontalScrollEnhancer />
        {children}
      </body>
    </html>
  );
}
