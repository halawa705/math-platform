/**
 * @file self-hosted-arabic-fonts-registry.ts
 * @description السجل المدمج للخطوط العربية المستضافة ذاتياً (Self-Hosted Local `.woff2` via `next/font/google`):
 * يضمّن جميع خطوط الطباعة والواجهة والعلامة المائية داخل ملفات الموقع نفسها بدون الاعتماد على شبكة Google Fonts عند الطباعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import {
  Almarai,
  Amiri,
  Aref_Ruqaa,
  Cairo,
  IBM_Plex_Sans_Arabic,
  Readex_Pro,
  Reem_Kufi,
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

const arefRuqaa = Aref_Ruqaa({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-aref-ruqaa",
});

const reemKufi = Reem_Kufi({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-reem-kufi",
});

export const SELF_HOSTED_ARABIC_FONTS_CLASS_NAME = [
  almarai.variable,
  cairo.variable,
  ibmPlexSansArabic.variable,
  readexPro.variable,
  tajawal.variable,
  amiri.variable,
  arefRuqaa.variable,
  reemKufi.variable,
].join(" ");
