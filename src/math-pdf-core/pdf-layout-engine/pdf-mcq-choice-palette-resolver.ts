/**
 * @file pdf-mcq-choice-palette-resolver.ts
 * @description المحلل الذري الموحد لألوان كبسولات وحروف ونصوص اختيارات الأسئلة الموضوعية (MCQ) في الـ PDF:
 * يستبدل اللون الأحمر الفاقع والسماوي المتنافر بدرجات مطبعية هادئة رصينة واضحة في الطباعة الليزرية ومتناغمة مع كل سمة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";

export const MODULE_ID_PDF_MCQ_CHOICE_PALETTE_RESOLVER =
  "pdf_mcq_choice_palette_resolver" as const;

export interface McqChoiceVisualTokens {
  readonly capsuleBgHex: string;
  readonly capsuleBorderHex: string;
  readonly capsuleShadowCss: string;
  readonly letterBadgeBgHex: string;
  readonly letterBadgeBorderHex: string;
  readonly letterBadgeTextHex: string;
  readonly choiceTextHex: string;
  readonly dividerBorderHex: string;
  readonly correctBgHex: string;
  readonly correctBorderHex: string;
  readonly correctBadgeBgHex: string;
  readonly correctTextHex: string;
}

const STANDARD_CORRECT_TOKENS = {
  correctBgHex: "#F0FDF4",
  correctBorderHex: "#15803D",
  correctBadgeBgHex: "#15803D",
  correctTextHex: "#064E3B",
} as const;

const PHOTOCOPY_CORRECT_TOKENS = {
  correctBgHex: "#F8FAFC",
  correctBorderHex: "#0F172A",
  correctBadgeBgHex: "#000000",
  correctTextHex: "#000000",
} as const;

const THEME_MCQ_TOKENS_MAP: Record<PrintColorThemeId, Omit<McqChoiceVisualTokens, keyof typeof STANDARD_CORRECT_TOKENS | "capsuleBgHex" | "letterBadgeTextHex" | "choiceTextHex">> = {
  sky_editorial: {
    capsuleBorderHex: "#BAE6FD",
    dividerBorderHex: "#E0F2FE",
    capsuleShadowCss: "0 1px 0 rgba(2, 132, 199, 0.08)",
    letterBadgeBgHex: "#0284C7",
    letterBadgeBorderHex: "#0369A1",
  },
  math_teal: {
    capsuleBorderHex: "#F4C2D3",
    dividerBorderHex: "#FCEBF1",
    capsuleShadowCss: "0 1px 0 rgba(184, 29, 83, 0.08)",
    letterBadgeBgHex: "#B81D53",
    letterBadgeBorderHex: "#9B1644",
  },
  navy_gold: {
    capsuleBorderHex: "#CBD5E1",
    dividerBorderHex: "#E6E1D6",
    capsuleShadowCss: "0 1px 0 rgba(15, 30, 54, 0.07)",
    letterBadgeBgHex: "#162844",
    letterBadgeBorderHex: "#0F1E36",
  },
  emerald_moasser: {
    capsuleBorderHex: "#A7E3CE",
    dividerBorderHex: "#E6F6F0",
    capsuleShadowCss: "0 1px 0 rgba(4, 120, 87, 0.08)",
    letterBadgeBgHex: "#047857",
    letterBadgeBorderHex: "#065F46",
  },
  royal_indigo: {
    capsuleBorderHex: "#DDD6FE",
    dividerBorderHex: "#EFEAFE",
    capsuleShadowCss: "0 1px 0 rgba(109, 40, 217, 0.08)",
    letterBadgeBgHex: "#6D28D9",
    letterBadgeBorderHex: "#5B21B6",
  },
  amber_gold: {
    capsuleBorderHex: "#F4C7B8",
    dividerBorderHex: "#FDF2EC",
    capsuleShadowCss: "0 1px 0 rgba(198, 93, 59, 0.08)",
    letterBadgeBgHex: "#C65D3B",
    letterBadgeBorderHex: "#A6482A",
  },
  photocopy_black: {
    capsuleBorderHex: "#94A3B8",
    dividerBorderHex: "#CBD5E1",
    capsuleShadowCss: "none",
    letterBadgeBgHex: "#1E293B",
    letterBadgeBorderHex: "#0F172A",
  },
};

export function resolveMcqChoiceVisualTokens(
  themeId: PrintColorThemeId | undefined,
  _palette?: PrintThemePaletteTokens
): McqChoiceVisualTokens {
  const effectiveThemeId: PrintColorThemeId =
    themeId && themeId in THEME_MCQ_TOKENS_MAP ? themeId : "math_teal";
  const baseTokens = THEME_MCQ_TOKENS_MAP[effectiveThemeId];
  const correctTokens =
    effectiveThemeId === "photocopy_black"
      ? PHOTOCOPY_CORRECT_TOKENS
      : STANDARD_CORRECT_TOKENS;

  return {
    capsuleBgHex: "#FFFFFF",
    letterBadgeTextHex: "#FFFFFF",
    choiceTextHex: "#0F172A",
    ...baseTokens,
    ...correctTokens,
  };
}
