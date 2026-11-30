"use client";

/**
 * @file editorial-highlighted-prompt-renderer.tsx
 * @description مصيّر نص السؤال في القالب المدرسي الحديث: يطبع النص رياضياً عبر `canonicalizeMathText` أولاً،
 * ثم يدمج جداول Markdown المنسقة مع الإبراز اللوني المكمّل للكلمات المحورية الرياضية
 * (فإن، أيهما، أوجد، ما قيمة، فما، أي مما يلي، هل، اذكر، أثبت أن، برهن أن، حلل...).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import React from "react";
import SafeKaTeXBiDiMathRenderer from "@/components/global-ui/safe-katex-bidi-math-renderer";
import {
  MathMarkdownTableBlockRenderer,
  splitTextIntoProseAndTableSegments,
} from "@/components/global-ui/math-markdown-table-block-renderer";
import { cleanStudentFacingMathPromptSSOT } from "../ingestion/notebooklm-citation-latex-sanitizer";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import type { PrintThemePaletteTokens } from "./a4-vector-html-sheet-renderer";
import {
  normalizeEditorialBlankDots,
  splitProseByEditorialQuestionKeywords,
} from "./editorial-question-red-keywords-ssot";

export const MODULE_ID_EDITORIAL_HIGHLIGHTED_PROMPT_RENDERER =
  "editorial_highlighted_prompt_renderer" as const;

function renderHighlightedTextSegment(
  segmentText: string,
  numeralMode: NumeralDisplayMode,
  notationLanguage: MathNotationLanguage,
  kwColor: string,
  isPhotocopy: boolean,
  keyPrefix: string
): React.ReactNode {
  const canonicalSegment = canonicalizeMathText(segmentText);
  const mathAndTextTokens = canonicalSegment.split(/(\$[^$]+\$)/g);
  const nodes: React.ReactNode[] = [];
  let keySeq = 0;

  for (const token of mathAndTextTokens) {
    if (!token) continue;
    if (token.startsWith("$") && token.endsWith("$")) {
      nodes.push(
        <SafeKaTeXBiDiMathRenderer
          key={`${keyPrefix}-em-${keySeq++}`}
          text={token}
          numeralMode={numeralMode}
          notationLanguage={notationLanguage}
          className="!leading-[1.32]"
        />
      );
      continue;
    }

    const dottedToken = normalizeEditorialBlankDots(token);
    const parts = splitProseByEditorialQuestionKeywords(dottedToken);
    for (const part of parts) {
      if (!part.text) continue;
      if (part.isKeyword) {
        nodes.push(
          <span
            key={`${keyPrefix}-kw-${keySeq++}`}
            style={{
              color: kwColor,
              textDecoration: isPhotocopy ? "underline" : undefined,
            }}
            className="editorial-kw-highlight font-black"
          >
            {part.text}
          </span>
        );
      } else {
        const hasLeadSpace = /^\s/.test(part.text);
        const hasTrailSpace = /\s$/.test(part.text) && part.text.trim().length > 0;
        nodes.push(
          <React.Fragment key={`${keyPrefix}-et-${keySeq++}`}>
            {hasLeadSpace ? " " : null}
            <SafeKaTeXBiDiMathRenderer
              text={part.text}
              numeralMode={numeralMode}
              notationLanguage={notationLanguage}
              className="!leading-[1.32]"
            />
            {hasTrailSpace ? " " : null}
          </React.Fragment>
        );
      }
    }
  }
  return nodes;
}

export function renderEditorialHighlightedPrompt(
  rawPrompt: string,
  numeralMode: NumeralDisplayMode,
  notationLanguage: MathNotationLanguage,
  palette: PrintThemePaletteTokens,
  isPhotocopy: boolean
): React.ReactNode {
  const rawCleaned = cleanStudentFacingMathPromptSSOT(rawPrompt);
  const cleaned =
    notationLanguage === "arabic"
      ? rawCleaned.replace(/=\s*(?:\.{2,}|\\dots|\\ldots)\s*\$/g, "= $ ...")
      : rawCleaned;
  const kwColor = isPhotocopy ? "#000000" : palette.questionKeywordHex;
  const segments = splitTextIntoProseAndTableSegments(cleaned);

  if (segments.length === 1 && segments[0].kind === "prose") {
    return renderHighlightedTextSegment(
      segments[0].text,
      numeralMode,
      notationLanguage,
      kwColor,
      isPhotocopy,
      "p0"
    );
  }

  return (
    <div className="w-full space-y-1">
      {segments.map((seg, sIdx) =>
        seg.kind === "table" ? (
          <MathMarkdownTableBlockRenderer
            key={`tbl-${sIdx}`}
            rows={seg.rows}
            renderCell={(cellText) => (
              <SafeKaTeXBiDiMathRenderer
                text={cellText}
                numeralMode={numeralMode}
                notationLanguage={notationLanguage}
                className="!leading-[1.25]"
              />
            )}
          />
        ) : (
          <div key={`pr-${sIdx}`}>
            {renderHighlightedTextSegment(
              seg.text,
              numeralMode,
              notationLanguage,
              kwColor,
              isPhotocopy,
              `p${sIdx}`
            )}
          </div>
        )
      )}
    </div>
  );
}
