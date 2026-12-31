"use client";

/**
 * @file student-virtual-math-keypad.tsx
 * @description لوحة المفاتيح الرياضية الذكية للهاتف المحمول (٣ تبويبات + معاينة رياضية حية + حذف حرف).
 * تدعم الكسور، الجذور التربيعية والتكعيبية، المجموعات، الفترات، اللانهاية، والرموز الهندسية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 165 سطر).
 */

import { useState } from "react";
import SafeKaTeXBiDiMathRenderer from "@math-pdf-core/math-renderer/safe-katex-bidi-math-renderer";
import type {
  MathNotationLanguage,
  NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";

export const MODULE_ID_STUDENT_VIRTUAL_MATH_KEYPAD =
  "student_virtual_math_keypad" as const;

export interface StudentVirtualMathKeypadProps {
  readonly onInsertSymbol: (symbol: string) => void;
  readonly onBackspace?: () => void;
  readonly onClear?: () => void;
  readonly currentValue?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
}

type KeypadTabId = "basic" | "intervals" | "geometry";

interface TouchKey {
  readonly label: string;
  readonly insert: string;
}

const KEYPAD_TABS: readonly {
  readonly id: KeypadTabId;
  readonly labelAr: string;
  readonly keys: readonly TouchKey[];
}[] = [
  {
    id: "basic",
    labelAr: "أساسي وجذور",
    keys: [
      { label: "a/b", insert: "/" },
      { label: "√(", insert: "√(" },
      { label: "∛(", insert: "∛(" },
      { label: "²", insert: "^2" },
      { label: "³", insert: "^3" },
      { label: "^", insert: "^" },
      { label: "±", insert: "±" },
      { label: "÷", insert: " ÷ " },
      { label: "×", insert: " × " },
      { label: "+", insert: " + " },
      { label: "-", insert: "-" },
      { label: "=", insert: " = " },
      { label: "π", insert: "π" },
      { label: "°", insert: "°" },
      { label: ".", insert: "." },
      { label: ",", insert: ", " },
    ],
  },
  {
    id: "intervals",
    labelAr: "فترات ومجموعات",
    keys: [
      { label: "{ }", insert: "{}" },
      { label: "[ ]", insert: "[]" },
      { label: "( )", insert: "()" },
      { label: "] [", insert: "][" },
      { label: ",", insert: ", " },
      { label: "∞", insert: "∞" },
      { label: "-∞", insert: "-∞" },
      { label: "∅", insert: "∅" },
      { label: "∪", insert: " ∪ " },
      { label: "∩", insert: " ∩ " },
      { label: "∈", insert: " ∈ " },
      { label: "∉", insert: " ∉ " },
      { label: "ح", insert: "ح" },
      { label: "≥", insert: " ≥ " },
      { label: "≤", insert: " ≤ " },
      { label: "≠", insert: " ≠ " },
    ],
  },
  {
    id: "geometry",
    labelAr: "هندسة وزوايا",
    keys: [
      { label: "س", insert: "س" },
      { label: "ص", insert: "ص" },
      { label: "∠", insert: "∠" },
      { label: "△", insert: "△" },
      { label: "∥", insert: " ∥ " },
      { label: "⊥", insert: " ⊥ " },
      { label: "≡", insert: " ≡ " },
      { label: "∼", insert: " ∼ " },
      { label: "θ", insert: "θ" },
      { label: "سم", insert: " سم" },
      { label: "سم²", insert: " سم²" },
      { label: "سم³", insert: " سم³" },
    ],
  },
];

function toLiveMathPreviewLatex(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  let s = trimmed
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/∛\(([^()]+)\)/g, "\\sqrt[3]{$1}")
    .replace(/√\(([^()]+)\)/g, "\\sqrt{$1}")
    .replace(/(\d+)\s+(\d+)\/(\d+)/g, "$1\\frac{$2}{$3}")
    .replace(/(-?\d+)\/(\d+)/g, "\\frac{$1}{$2}")
    .replace(/±/g, "\\pm ")
    .replace(/∞/g, "\\infty ")
    .replace(/∅/g, "\\emptyset ")
    .replace(/π/g, "\\pi ")
    .replace(/≤/g, "\\le ")
    .replace(/≥/g, "\\ge ")
    .replace(/≠/g, "\\ne ")
    .replace(/∪/g, "\\cup ")
    .replace(/∩/g, "\\cap ")
    .replace(/×/g, "\\times ")
    .replace(/÷/g, "\\div ");
  return `$${s}$`;
}

export default function StudentVirtualMathKeypad({
  onInsertSymbol,
  onBackspace,
  onClear,
  currentValue = "",
  notationLanguage = "english",
  numeralMode = "western",
}: StudentVirtualMathKeypadProps) {
  const [activeTab, setActiveTab] = useState<KeypadTabId>("basic");
  const currentTab = KEYPAD_TABS.find((t) => t.id === activeTab) || KEYPAD_TABS[0];
  const previewText = toLiveMathPreviewLatex(currentValue);

  return (
    <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] space-y-2.5">
      {previewText && (
        <div className="px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
          <span className="text-[10px] font-black text-[var(--text-secondary)] shrink-0">
            معاينة رياضية:
          </span>
          <div className="font-bold text-[var(--brand-primary)] overflow-x-auto no-scrollbar">
            <SafeKaTeXBiDiMathRenderer
              text={previewText}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 bg-[var(--bg-surface)] p-0.5 rounded-xl border border-[var(--border-hairline)]">
          {KEYPAD_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-black cursor-pointer transition ${
                activeTab === t.id
                  ? "bg-[var(--hero-bg)] text-[var(--hero-fg)] shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.labelAr}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {onBackspace && (
            <button
              type="button"
              onClick={onBackspace}
              className="min-h-[34px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-black text-[var(--text-primary)] cursor-pointer hover:border-[var(--brand-gold)]"
              title="حذف آخر حرف"
            >
              ⌫
            </button>
          )}
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-[34px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-black text-rose-600 dark:text-rose-400 cursor-pointer"
            >
              مسح
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {currentTab.keys.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onInsertSymbol(k.insert)}
            className="min-h-[42px] rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--podium-first-bg)] border border-[var(--border-hairline)] hover:border-[var(--brand-gold)]/55 text-xs font-black text-[var(--brand-primary)] shadow-2xs active:scale-95 transition cursor-pointer"
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}
