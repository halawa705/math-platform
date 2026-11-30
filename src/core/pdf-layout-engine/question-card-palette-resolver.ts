/**
 * @file question-card-palette-resolver.ts
 * @description محلل ألوان وحواف وتدرجات بطاقة المسألة والإجابة في الـ PDF:
 * يولد لوحة ألوان وتدرجات جراديانت راقية لشارات الإجابة تتناغم بعناية من روح كل سمة لونية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 160 سطراً).
 */

import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import type { PrintColorThemeId } from "../ssot/pdf-print-settings-ssot";

export interface QuestionCardColorScheme {
  readonly cardSurfaceBgHex: string;
  readonly cardBorderColorHex: string;
  readonly badgeBgColorHex: string;
  readonly badgeGradientCss: string;
  readonly exampleRoleLabel: string;
}

export interface AnswerThemeTokens {
  readonly badgeBgColorHex: string;
  readonly badgeGradientCss: string;
  readonly cardBorderColorHex: string;
  readonly accentStepBorderHex: string;
}

/**
 * يولد حزمة ألوان وتدرجات الجراديانت الفاخرة المخصصة للإجابات بناءً على السمة اللونية.
 * تعتمد فلسفة التناغم الرصين المشتق من عائلة السمة نفسها لتجنب أي نشاز بصري.
 */
export function resolveAnswerThemeTokens(
  themeId: PrintColorThemeId | undefined,
  isOddQuestion: boolean
): AnswerThemeTokens {
  switch (themeId) {
    case "sky_editorial": // سماوي المذكرات -> سماوي مع بنفسجي أنديجو رصين
      return isOddQuestion
        ? {
            badgeBgColorHex: "#0284C7",
            badgeGradientCss: "linear-gradient(135deg, #0369A1 0%, #0284C7 100%)",
            cardBorderColorHex: "#2998D0",
            accentStepBorderHex: "#0284C7",
          }
        : {
            badgeBgColorHex: "#5B3E96",
            badgeGradientCss: "linear-gradient(135deg, #4C227E 0%, #5B3E96 100%)",
            cardBorderColorHex: "#7C58B0",
            accentStepBorderHex: "#5B3E96",
          };

    case "emerald_moasser": // أخضر زمردي متوازن -> زمردي مع فيروزي غابي
      return isOddQuestion
        ? {
            badgeBgColorHex: "#047857",
            badgeGradientCss: "linear-gradient(135deg, #065F46 0%, #059669 100%)",
            cardBorderColorHex: "#2F9E7E",
            accentStepBorderHex: "#047857",
          }
        : {
            badgeBgColorHex: "#0F5257",
            badgeGradientCss: "linear-gradient(135deg, #0B3F43 0%, #146B70 100%)",
            cardBorderColorHex: "#3B8B90",
            accentStepBorderHex: "#0F5257",
          };

    case "amber_gold": // برتقالي كلود كود -> تيراكوتا دافئ مع فحمي دافئ
      return isOddQuestion
        ? {
            badgeBgColorHex: "#C65D3B",
            badgeGradientCss: "linear-gradient(135deg, #B34F2E 0%, #D97757 100%)",
            cardBorderColorHex: "#D97757",
            accentStepBorderHex: "#C65D3B",
          }
        : {
            badgeBgColorHex: "#3D3929",
            badgeGradientCss: "linear-gradient(135deg, #2C291D 0%, #524D38 100%)",
            cardBorderColorHex: "#9C7B65",
            accentStepBorderHex: "#3D3929",
          };

    case "navy_gold": // كحلي وذهبي -> كحلي أكسفورد عميق مع برونزي ذهبي عتيق مطفأ
      return isOddQuestion
        ? {
            badgeBgColorHex: "#0F1E36",
            badgeGradientCss: "linear-gradient(135deg, #0A1526 0%, #1C3358 100%)",
            cardBorderColorHex: "#344D73",
            accentStepBorderHex: "#1C3358",
          }
        : {
            badgeBgColorHex: "#594312",
            badgeGradientCss: "linear-gradient(135deg, #47350D 0%, #7C5F1C 100%)",
            cardBorderColorHex: "#B08D3A",
            accentStepBorderHex: "#9A7828",
          };

    case "royal_indigo": // بنفسجي ملكي متوازن
      return isOddQuestion
        ? {
            badgeBgColorHex: "#6D28D9",
            badgeGradientCss: "linear-gradient(135deg, #5B21B6 0%, #7C3AED 100%)",
            cardBorderColorHex: "#8B5CF6",
            accentStepBorderHex: "#6D28D9",
          }
        : {
            badgeBgColorHex: "#4C1D95",
            badgeGradientCss: "linear-gradient(135deg, #3B1575 0%, #6D28D9 100%)",
            cardBorderColorHex: "#7C3AED",
            accentStepBorderHex: "#4C1D95",
          };

    case "photocopy_black": // تصوير ليزري -> فحمي وأسود عالي التباين
      return isOddQuestion
        ? {
            badgeBgColorHex: "#0F172A",
            badgeGradientCss: "linear-gradient(135deg, #000000 0%, #1E293B 100%)",
            cardBorderColorHex: "#334155",
            accentStepBorderHex: "#0F172A",
          }
        : {
            badgeBgColorHex: "#1E293B",
            badgeGradientCss: "linear-gradient(135deg, #0F172A 0%, #334155 100%)",
            cardBorderColorHex: "#475569",
            accentStepBorderHex: "#1E293B",
          };

    case "math_teal": // عنابي ياقوتي متباين
    default:
      return isOddQuestion
        ? {
            badgeBgColorHex: "#B81D53",
            badgeGradientCss: "linear-gradient(135deg, #9B1644 0%, #D6336C 100%)",
            cardBorderColorHex: "#D65A84",
            accentStepBorderHex: "#B81D53",
          }
        : {
            badgeBgColorHex: "#6B2146",
            badgeGradientCss: "linear-gradient(135deg, #541836 0%, #8C2B5B 100%)",
            cardBorderColorHex: "#B05B82",
            accentStepBorderHex: "#6B2146",
          };
  }
}

export function resolveQuestionCardColorScheme(params: {
  readonly isBookletSolvedExample: boolean;
  readonly isBookletDrill: boolean;
  readonly isBookletHomework: boolean;
  readonly isOddQuestion: boolean;
  readonly palette: PrintThemePaletteTokens;
  readonly isAnswerCard?: boolean;
  readonly themeId?: PrintColorThemeId;
}): QuestionCardColorScheme {
  const { isBookletSolvedExample, isBookletDrill, isBookletHomework, isOddQuestion, palette, isAnswerCard, themeId } = params;

  if (isAnswerCard) {
    const answerTokens = resolveAnswerThemeTokens(themeId, isOddQuestion);
    return {
      cardSurfaceBgHex: "#FFFFFF",
      cardBorderColorHex: answerTokens.cardBorderColorHex,
      badgeBgColorHex: answerTokens.badgeBgColorHex,
      badgeGradientCss: answerTokens.badgeGradientCss,
      exampleRoleLabel: "إجابة معتمدة",
    };
  }

  const isPhotocopy = themeId === "photocopy_black";
  const cardSurfaceBgHex = isPhotocopy
    ? "#FFFFFF"
    : isBookletSolvedExample
      ? palette.softSurfaceHex
      : "#FFFFFF";

  const cardBorderColorHex = isPhotocopy
    ? "#334155"
    : isBookletSolvedExample
      ? isOddQuestion
        ? palette.borderHex
        : palette.ruleBorderHex
      : isBookletDrill
        ? palette.secondaryHex
        : isBookletHomework
          ? palette.accentHex
          : palette.borderHex;

  const badgeBgColorHex = isPhotocopy
    ? "#0F172A"
    : isBookletSolvedExample
      ? isOddQuestion
        ? palette.primaryHex
        : palette.secondaryHex
      : isBookletDrill
        ? palette.secondaryHex
        : isBookletHomework
          ? palette.accentHex
          : palette.primaryHex;

  const badgeGradientCss = isPhotocopy
    ? "linear-gradient(135deg, #0F172A 0%, #334155 100%)"
    : isBookletSolvedExample
      ? isOddQuestion
        ? palette.headerGradientCss
        : `linear-gradient(135deg, ${palette.secondaryHex} 0%, ${palette.accentHex} 100%)`
      : isBookletDrill
        ? `linear-gradient(135deg, ${palette.primaryHex} 0%, ${palette.secondaryHex} 100%)`
        : isBookletHomework
          ? `linear-gradient(135deg, ${palette.secondaryHex} 0%, ${palette.accentHex} 100%)`
          : palette.headerGradientCss;

  const exampleRoleLabel = isOddQuestion ? "تطبيقي" : "متقدم";

  return {
    cardSurfaceBgHex,
    cardBorderColorHex,
    badgeBgColorHex,
    badgeGradientCss,
    exampleRoleLabel,
  };
}
