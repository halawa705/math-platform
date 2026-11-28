"use client";

/**
 * @file editorial-citation-idea-pill.tsx
 * @description شارة رقم الفكرة أو المصدر لبطاقات القالب المدرسي الحديث.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 40 سطراً).
 */

import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import { formatNumeralsByModeSSOT, type NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { PdfPinIcon } from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_EDITORIAL_CITATION_IDEA_PILL =
  "editorial_citation_idea_pill" as const;

export function EditorialCitationIdeaPill({
  badgeAr,
  numeralMode,
  palette,
}: {
  readonly badgeAr?: string;
  readonly numeralMode: NumeralDisplayMode;
  readonly palette: PrintThemePaletteTokens;
}) {
  if (!badgeAr) return null;
  return (
    <span
      style={{
        border: `1px solid ${palette.borderHex}88`,
        color: palette.secondaryHex,
        borderRadius: "5px",
        padding: "0 5px",
      }}
      className="shrink-0 text-[0.70em] font-black whitespace-nowrap inline-flex items-center gap-1"
    >
      <PdfPinIcon />
      <span>{formatNumeralsByModeSSOT(badgeAr, numeralMode)}</span>
    </span>
  );
}
