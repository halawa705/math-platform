"use client";

/**
 * @file safe-katex-bidi-math-renderer.tsx
 * @description عارض النص الرياضي الآمن: يستقبل نصاً (قانونياً أو قديماً مخزناً) ← يمرّره على `canonicalizeMathText`
 * (idempotent، مع ذاكرة LRU) ← يرسم العقد فقط: نص عادي RTL، كتل KaTeX معزولة LTR داخل `MathFormulaFitBox`،
 * وكميات (عدد + وحدة) غير قابلة للكسر. لا توجد أي regex تطبيعي هنا؛ فقط تطبيق إعدادات المستند.
 */

import React, { useMemo } from "react";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import { canonicalizeMathText } from "@math-pdf-core/math-text/math-text-canonicalizer";
import { parseCanonicalTextToNodes } from "@math-pdf-core/math-text/math-canonical-text-node-parser";
import { localizeCanonicalLatex } from "@math-pdf-core/math-text/math-latex-notation-and-numeral-localizer";
import { localizeGeometricEntitiesInPlainText } from "@math-pdf-core/math-text/math-geometric-entity-localizer";
import { renderKatexHtmlCached } from "./math-katex-cached-html-renderer";
import MathFormulaFitBox from "./math-formula-fit-box";
import {
  MathMarkdownTableBlockRenderer,
  splitTextIntoProseAndTableSegments,
} from "./math-markdown-table-block-renderer";

export const MODULE_ID_SAFE_KATEX_BIDI_MATH_RENDERER =
  "safe_katex_bidi_math_renderer" as const;

export interface SafeKaTeXBiDiMathRendererProps {
  readonly text: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly className?: string;
  readonly preferVerticalTwoRowTable?: boolean;
}

const MAX_CANONICAL_CACHE_SIZE = 1500;
const canonicalCache = new Map<string, string>();

function canonicalizeCached(text: string): string {
  const hit = canonicalCache.get(text);
  if (hit !== undefined) return hit;
  const value = canonicalizeMathText(text);
  if (canonicalCache.size >= MAX_CANONICAL_CACHE_SIZE) {
    const oldest = canonicalCache.keys().next().value;
    if (oldest !== undefined) canonicalCache.delete(oldest);
  }
  canonicalCache.set(text, value);
  return value;
}

const STANDALONE_RTL_ARROW_MIRROR: Readonly<Record<string, string>> = {
  "\\implies": "\\Longleftarrow",
  "\\Rightarrow": "\\Leftarrow",
  "\\Longrightarrow": "\\Longleftarrow",
  "\\longrightarrow": "\\longleftarrow",
  "\\rightarrow": "\\leftarrow",
  "\\to": "\\leftarrow",
};

const STANDALONE_RTL_COMPARISON_MIRROR: Readonly<Record<string, string>> = {
  "<": ">",
  ">": "<",
  "\\lt": "\\gt",
  "\\gt": "\\lt",
  "\\le": "\\ge",
  "\\leq": "\\geq",
  "\\ge": "\\le",
  "\\geq": "\\leq",
};

function hasArabicTextOnBothSides(
  nodes: readonly ReturnType<typeof parseCanonicalTextToNodes>[number][],
  idx: number
): boolean {
  let leftHasAr = false;
  for (let i = idx - 1; i >= 0; i--) {
    const n = nodes[i];
    if (n.kind === "newline") break;
    if (n.kind === "text" && /[\u0621-\u064A]/.test(n.value)) {
      leftHasAr = true;
      break;
    }
  }
  if (!leftHasAr) return false;
  for (let i = idx + 1; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.kind === "newline") break;
    if (n.kind === "text" && /[\u0621-\u064A]/.test(n.value)) {
      return true;
    }
  }
  return false;
}

function hasArabicAdjacentProse(
  nodes: readonly ReturnType<typeof parseCanonicalTextToNodes>[number][],
  idx: number
): boolean {
  const prev = idx > 0 ? nodes[idx - 1] : undefined;
  const next = idx + 1 < nodes.length ? nodes[idx + 1] : undefined;
  return Boolean(
    (prev?.kind === "text" && /[\u0621-\u064A]/.test(prev.value)) ||
      (next?.kind === "text" && /[\u0621-\u064A]/.test(next.value))
  );
}

function SafeKaTeXBiDiMathRenderer({
  text,
  numeralMode = "western",
  notationLanguage = "english",
  className = "",
  preferVerticalTwoRowTable = false,
}: SafeKaTeXBiDiMathRendererProps) {
  const segments = useMemo(() => splitTextIntoProseAndTableSegments(text ?? ""), [text]);
  if (!text) return null;

  const renderFormula = (latex: string) => (
    <MathFormulaFitBox
      html={renderKatexHtmlCached(localizeCanonicalLatex(latex, numeralMode, notationLanguage))}
      rawLatexLength={latex.length}
    />
  );

  const renderProseNodes = (proseText: string) => {
    const nodes = parseCanonicalTextToNodes(canonicalizeCached(proseText));
    const rendered: React.ReactNode[] = [];
    for (let idx = 0; idx < nodes.length; idx++) {
      const node = nodes[idx];
      if (node.kind === "newline") {
        rendered.push(<br key={idx} />);
        continue;
      }
      if (node.kind === "math" && hasArabicAdjacentProse(nodes, idx)) {
        const mirroredArrow = STANDALONE_RTL_ARROW_MIRROR[node.latex.trim()];
        if (mirroredArrow) {
          rendered.push(<React.Fragment key={idx}>{renderFormula(mirroredArrow)}</React.Fragment>);
          continue;
        }
      }
      if (node.kind === "math" && hasArabicTextOnBothSides(nodes, idx)) {
        const mirroredCmp = STANDALONE_RTL_COMPARISON_MIRROR[node.latex.trim()];
        if (mirroredCmp) {
          rendered.push(<React.Fragment key={idx}>{renderFormula(mirroredCmp)}</React.Fragment>);
          continue;
        }
      }
      if (
        node.kind === "text" &&
        /\(\s*$/.test(node.value) &&
        nodes[idx + 1]?.kind === "math" &&
        nodes[idx + 2]?.kind === "text" &&
        /^\s*(?:-[A-Za-z][A-Za-z0-9\s-]*)?\)/.test((nodes[idx + 2] as { kind: "text"; value: string }).value)
      ) {
        const prefix = node.value.replace(/\(\s*$/, "");
        const mathNode = nodes[idx + 1] as { kind: "math"; latex: string };
        const suffixNode = nodes[idx + 2] as { kind: "text"; value: string };
        const suffixInnerMatch = suffixNode.value.match(/^\s*(-[A-Za-z][A-Za-z0-9\s-]*)?\)(\s*[:：])?/);
        const parenEnglishTail = suffixInnerMatch?.[1] ?? "";
        const trailingColon = suffixInnerMatch?.[2] ? ":" : "";
        const suffixRest = suffixNode.value.replace(/^\s*(?:-[A-Za-z][A-Za-z0-9\s-]*)?\)(?:\s*[:：])?/, "");
        if (prefix) {
          const localizedPre = localizeGeometricEntitiesInPlainText(prefix, notationLanguage);
          rendered.push(
            <span key={`${idx}-pre`} className="math-prose-segment">
              {formatNumeralsByModeSSOT(localizedPre, numeralMode)}
            </span>
          );
        }
        rendered.push(
          <span key={`${idx}-grp`} className="inline-flex items-center whitespace-nowrap">
            <bdi dir="ltr" style={{ unicodeBidi: "isolate" }} className="inline-flex items-center whitespace-nowrap mx-[0.12em]">
              ({renderFormula(mathNode.latex)}{parenEnglishTail})
            </bdi>
            {trailingColon}
          </span>
        );
        if (suffixRest) {
          const localizedPost = localizeGeometricEntitiesInPlainText(suffixRest, notationLanguage);
          rendered.push(
            <span key={`${idx}-post`} className="math-prose-segment">
              {formatNumeralsByModeSSOT(localizedPost, numeralMode)}
            </span>
          );
        }
        idx += 2;
        continue;
      }
      if (node.kind === "text") {
        const gluedOpMatch = node.value.match(/^([\s\S]*?)([=≈])\s*$/);
        const nextNode = nodes[idx + 1];
        if (gluedOpMatch && (nextNode?.kind === "math" || nextNode?.kind === "quantity")) {
          const [, prefix, op] = gluedOpMatch;
          if (idx === 0 && !prefix.trim() && (op === "≈" || op === "=") && notationLanguage === "english") {
            const opLatex = op === "≈" ? "\\approx" : "=";
            if (nextNode.kind === "math") {
              rendered.push(
                <React.Fragment key={`${idx}-op-ltr`}>
                  {renderFormula(`${opLatex} ${nextNode.latex}`)}
                </React.Fragment>
              );
            } else {
              rendered.push(
                <span key={`${idx}-op-qty-ltr`} className="whitespace-nowrap">
                  {renderFormula(`${opLatex} ${nextNode.latex}`)}
                  {"\u00A0"}
                  <span className="math-prose-segment">{nextNode.unit}</span>
                </span>
              );
            }
            idx += 1;
            continue;
          }
          const tailWordMatch = prefix.match(/^([\s\S]*?\s+)([^\s،؛.:()]+)\s*$/);
          const headPrefix = tailWordMatch
            ? tailWordMatch[1]
            : prefix.trim() && !/\s/.test(prefix.trim())
              ? ""
              : prefix;
          const gluedWord = tailWordMatch
            ? `${tailWordMatch[2]}\u00A0`
            : prefix.trim() && !/\s/.test(prefix.trim())
              ? `${prefix.trim()}\u00A0`
              : "";
          if (headPrefix) {
            const localizedPre = localizeGeometricEntitiesInPlainText(headPrefix, notationLanguage);
            rendered.push(
              <span key={`${idx}-op-pre`} className="math-prose-segment">
                {formatNumeralsByModeSSOT(localizedPre, numeralMode)}
              </span>
            );
          }
          rendered.push(
            <span key={`${idx}-op-glue`} className="inline-block whitespace-nowrap">
              {gluedWord && (
                <span className="math-prose-segment">
                  {formatNumeralsByModeSSOT(
                    localizeGeometricEntitiesInPlainText(gluedWord, notationLanguage),
                    numeralMode
                  )}
                </span>
              )}
              <span className="math-prose-segment">{op}{"\u00A0"}</span>
              {renderFormula(nextNode.latex)}
              {nextNode.kind === "quantity" && (
                <>
                  {"\u00A0"}
                  <span className="math-prose-segment">{nextNode.unit}</span>
                </>
              )}
            </span>
          );
          idx += 1;
          continue;
        }
        const localized = localizeGeometricEntitiesInPlainText(node.value, notationLanguage);
        const enParenParts = localized.split(/(\([A-Za-z][A-Za-z0-9\s\-+*=^/]*-[A-Za-z][A-Za-z0-9\s\-+*=^/]*\))/g);
        if (enParenParts.length > 1) {
          rendered.push(
            <React.Fragment key={idx}>
              {enParenParts.map((part, pIdx) =>
                pIdx % 2 === 1 ? (
                  <bdi key={pIdx} dir="ltr" style={{ unicodeBidi: "isolate" }} className="inline-block whitespace-nowrap mx-0.5">
                    {formatNumeralsByModeSSOT(part, numeralMode)}
                  </bdi>
                ) : (
                  <span key={pIdx} className="math-prose-segment">
                    {formatNumeralsByModeSSOT(part, numeralMode)}
                  </span>
                )
              )}
            </React.Fragment>
          );
          continue;
        }
        rendered.push(
          <span key={idx} className="math-prose-segment">
            {formatNumeralsByModeSSOT(localized, numeralMode)}
          </span>
        );
        continue;
      }
      if (node.kind === "math") {
        const nextNode = nodes[idx + 1];
        const punctMatch =
          nextNode?.kind === "text"
            ? nextNode.value.match(/^\s*([.؟!،؛:]+)(.*)$/s)
            : null;
        if (punctMatch && nextNode?.kind === "text") {
          const [, gluedPunct, restText] = punctMatch;
          rendered.push(
            <span key={`${idx}-mp`} className="whitespace-nowrap">
              {renderFormula(node.latex)}
              <span className="math-prose-segment">{gluedPunct}</span>
            </span>
          );
          if (restText) {
            const localizedRest = localizeGeometricEntitiesInPlainText(restText, notationLanguage);
            rendered.push(
              <span key={`${idx}-mpr`} className="math-prose-segment">
                {formatNumeralsByModeSSOT(localizedRest, numeralMode)}
              </span>
            );
          }
          idx += 1;
          continue;
        }
        rendered.push(<React.Fragment key={idx}>{renderFormula(node.latex)}</React.Fragment>);
        continue;
      }
      const nextAfterQty = nodes[idx + 1];
      const qtyPunctMatch =
        nextAfterQty?.kind === "text"
          ? nextAfterQty.value.match(/^\s*([.؟!،؛:]+)(.*)$/s)
          : null;
      if (qtyPunctMatch && nextAfterQty?.kind === "text") {
        const [, gluedPunct, restText] = qtyPunctMatch;
        rendered.push(
          <span key={idx} className="whitespace-nowrap">
            {renderFormula(node.latex)}
            {"\u00A0"}
            <span className="math-prose-segment">{node.unit}{gluedPunct}</span>
          </span>
        );
        if (restText) {
          const localizedRest = localizeGeometricEntitiesInPlainText(restText, notationLanguage);
          rendered.push(
            <span key={`${idx}-qpr`} className="math-prose-segment">
              {formatNumeralsByModeSSOT(localizedRest, numeralMode)}
            </span>
          );
        }
        idx += 1;
        continue;
      }
      rendered.push(
        <span key={idx} className="whitespace-nowrap">
          {renderFormula(node.latex)}
          {"\u00A0"}
          <span className="math-prose-segment">{node.unit}</span>
        </span>
      );
    }
    return rendered;
  };

  if (segments.length === 1 && segments[0].kind === "prose") {
    return (
      <span className={`inline break-words leading-[1.9] ${className}`}>
        {renderProseNodes(segments[0].text)}
      </span>
    );
  }

  return (
    <span className={`inline break-words leading-[1.9] ${className}`}>
      {segments.map((seg, sIdx) =>
        seg.kind === "table" ? (
          <MathMarkdownTableBlockRenderer
            key={sIdx}
            rows={seg.rows}
            preferVerticalTwoRowTable={preferVerticalTwoRowTable}
            renderCell={(cellText) => renderProseNodes(cellText)}
          />
        ) : (
          <React.Fragment key={sIdx}>{renderProseNodes(seg.text)}</React.Fragment>
        )
      )}
    </span>
  );
}

export default React.memo(SafeKaTeXBiDiMathRenderer);
