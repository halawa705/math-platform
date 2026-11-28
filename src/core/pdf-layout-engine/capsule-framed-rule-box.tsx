"use client";

/**
 * @file capsule-framed-rule-box.tsx
 * @description مكون ذري مستقل لتصيير صندوق القاعدة والقانون المؤطر داخل كبسولة الفكرة (بما يشمل جدول الزوايا الخاصة وشبكة البطاقات).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطراً).
 */

import SafeKaTeXBiDiMathRenderer from "@/components/global-ui/safe-katex-bidi-math-renderer";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import {
  TrigSpecialAnglesPedagogicalTable,
  isSpecialAnglesTrigRule,
} from "./trig-special-angles-pedagogical-table";
import { PdfRuleRulerIcon } from "./pdf-inline-vector-badge-icons";

export const MODULE_ID_CAPSULE_FRAMED_RULE_BOX =
  "capsule_framed_rule_box" as const;

export interface CapsuleFramedRuleBoxProps {
  readonly framedRuleAr: string;
  readonly isWorksheetSection: boolean;
  readonly isPhotocopy: boolean;
  readonly palette: PrintThemePaletteTokens;
  readonly numeralMode: NumeralDisplayMode;
  readonly notationLanguage: MathNotationLanguage;
  readonly boldProseText?: boolean;
}

export function CapsuleFramedRuleBox({
  framedRuleAr,
  isWorksheetSection,
  isPhotocopy,
  palette,
  numeralMode,
  notationLanguage,
  boldProseText = false,
}: CapsuleFramedRuleBoxProps) {
  if (isWorksheetSection && framedRuleAr.includes("---")) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-1 w-full min-w-0">
        {framedRuleAr
          .split(/\s*---\s*/)
          .map((c) => c.trim())
          .filter(Boolean)
          .map((cardContent, cIdx) => (
            <div
              key={cIdx}
              style={{
                backgroundColor: isPhotocopy ? "#FFFFFF" : palette.ruleBgHex,
                borderColor: palette.ruleBorderHex,
                boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
              }}
              className="p-1.5 rounded-lg border border-r-4 text-[0.80em] font-medium text-slate-900 min-w-0 flex flex-col justify-between leading-[1.55]"
            >
              <SafeKaTeXBiDiMathRenderer
                text={cardContent}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
              />
            </div>
          ))}
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: isPhotocopy ? "#FFFFFF" : palette.ruleBgHex,
        borderColor: isWorksheetSection ? "#2563EB" : palette.ruleBorderHex,
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
      }}
      className="px-2 py-1 rounded-lg border border-r-4 text-[0.82em] font-bold text-slate-900 leading-[1.55] min-w-0 overflow-hidden"
    >
      <span
        style={{
          backgroundColor: isPhotocopy ? "#FFFFFF" : palette.badgeBgHex,
          color: palette.primaryHex,
          borderColor: palette.ruleBorderHex,
        }}
        className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded border font-black text-[0.82em] ml-1.5 align-middle"
      >
        <PdfRuleRulerIcon />
        <span>{isWorksheetSection ? "مفاتيح الحل:" : "القاعدة والقانون:"}</span>
      </span>
      <div
        className={`text-slate-900 max-w-full overflow-hidden break-words leading-[1.55] ${
          boldProseText ? "font-extrabold" : "font-normal"
        }`}
      >
        {isSpecialAnglesTrigRule(framedRuleAr) ? (
          <div className="w-full min-w-0">
            <TrigSpecialAnglesPedagogicalTable
              palette={palette}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          </div>
        ) : (
          <SafeKaTeXBiDiMathRenderer
            text={framedRuleAr}
            numeralMode={numeralMode}
            notationLanguage={notationLanguage}
          />
        )}
      </div>
    </div>
  );
}
