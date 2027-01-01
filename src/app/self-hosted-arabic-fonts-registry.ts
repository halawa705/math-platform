/**
 * @file self-hosted-arabic-fonts-registry.ts
 * @description السجل المدمج للخطوط العربية المستضافة ذاتياً (Self-Hosted Local `.woff2` via `next/font/google`):
 * يضمّن جميع خطوط الطباعة والواجهة والعلامة المائية داخل ملفات الموقع نفسها بدون الاعتماد على شبكة Google Fonts عند الطباعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import {
  Almarai,
  Amiri,
  Cairo,
  IBM_Plex_Sans_Arabic,
  Rakkas,
  Readex_Pro,
  Scheherazade_New,
  Tajawal,
} from "next/font/google";

const almarai = Almarai({
  subsets: ["arabic"],
  weight: ["400", "700", "800"],
  display: "swap",
  variable: "--font-almarai",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-cairo",
});

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-ibm-plex",
});

const readexPro = Readex_Pro({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-readex-pro",
});

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
  display: "swap",
  variable: "--font-tajawal",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

const scheherazadeNew = Scheherazade_New({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-scheherazade-new",
});

const rakkas = Rakkas({
  subsets: ["arabic", "latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-rakkas",
});

import type { CSSProperties } from "react";

export const SELF_HOSTED_ARABIC_FONTS_CLASS_NAME = [
  almarai.variable,
  cairo.variable,
  ibmPlexSansArabic.variable,
  readexPro.variable,
  tajawal.variable,
  amiri.variable,
  scheherazadeNew.variable,
  rakkas.variable,
].join(" ");

export const SELF_HOSTED_ARABIC_FONTS_STYLE: CSSProperties = {
  "--font-almarai": almarai.style.fontFamily,
  "--font-cairo": cairo.style.fontFamily,
  "--font-ibm-plex": ibmPlexSansArabic.style.fontFamily,
  "--font-readex-pro": readexPro.style.fontFamily,
  "--font-tajawal": tajawal.style.fontFamily,
  "--font-amiri": amiri.style.fontFamily,
  "--font-scheherazade-new": scheherazadeNew.style.fontFamily,
  "--font-rakkas": rakkas.style.fontFamily,
} as CSSProperties;
