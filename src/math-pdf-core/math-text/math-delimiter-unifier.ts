/**
 * @file math-delimiter-unifier.ts
 * @description المرحلة 1 في خط الأنابيب: توحيد كل محددات الرياضيات القادمة من NotebookLM
 * (`\\( .. \\)` و`\( .. \)` و`\[ .. \]` و`$$ .. $$` و`\$`) إلى `$ .. $` أحادي السطر.
 */

export const MODULE_ID_MATH_DELIMITER_UNIFIER = "math_delimiter_unifier" as const;

import { splitAtTopLevelRelations } from "./math-relation-operator-splitter";

function collapseToSingleLine(inner: string): string {
  return inner.replace(/\s*\n\s*/g, " ").trim();
}

function asInlineMath(inner: string): string {
  const flat = collapseToSingleLine(inner);
  return flat ? `$${flat}$` : " ";
}

const ARABIC_ANGLE_LABEL_SRC =
  "(?:[أإابجدهوزحخيكلمنفقرشطتثغسصع]\\u0640?(?:\\s+[أإابجدهوزحخيكلمنفقرشطتثغسصع]\\u0640?){0,4}(?:\\s+(?:المنعكسة|المتممة|المكملة))?|المنعكسة|المتممة|المكملة|حول\\s+نقطة(?:\\s+واحدة)?)";

/** يلتئم أي كسر سابق في `ق(∠...)` أو `m(∠...)` أو المعادلات المقسومة عبر حدود `$` لتعود كتلة رياضية متزنة. */
export function healShatteredAnglesAndEquations(text: string): string {
  let out = text
    .replace(
      /(?:زاوية\s+)?(?:ق|m)\s*\$\s*\(\s*(?:\\angle|∠)/g,
      "$m(\\angle "
    )
    .replace(
      /(?:زاوية\s+)?(?:ق|m)\s*\(\s*\$\s*(?:\\angle|∠)\s*([^$\n]+?)\s*\$\s*(المنعكسة)?\s*\)/g,
      (_m, v: string, r: string | undefined) => `$m(\\angle ${v.trim()})$${r ? " المنعكسة" : ""}`
    )
    .replace(
      new RegExp(`(\\\\angle|∠)\\s*([A-Za-z0-9]*)\\s*\\$\\s*(${ARABIC_ANGLE_LABEL_SRC})\\s*\\$\\s*\\)`, "g"),
      (m, _sym: string, lat: string, ar: string) => {
        const trimmedAr = ar.trim();
        if (trimmedAr === "المنعكسة") return m;
        return `\\angle ${lat ? `${lat} ` : ""}\\text{${trimmedAr}})`;
      }
    )
    .replace(
      new RegExp(`\\+\\s*\\(\\s*\\$\\s*(${ARABIC_ANGLE_LABEL_SRC})\\s*\\$\\s*\\)`, "g"),
      (_m, ar: string) => `+ m(\\angle \\text{${ar.trim()}})`
    )
    .replace(
      /(\\angle|∠)\s*\$\s*((?:[أإابجدهوزحخيكلمنفقرشطتثغسصع]\u0640?\s+){2}[أإابجدهوزحخيكلمنفقرشطتثغسصع]\u0640?|[أإابجدهوزحخيكلمنفقرشطتثغسصع]\u0640?)(?=[\s،,.;:!?()\[\]{}]|$)/g,
      "\\angle \\text{$2}$"
    )
    .replace(
      /\$(m\(\\angle\s*[^$\n)]+?)\)?\$\s*المنعكسة(?:\s*\$\s*\)\s*(?:(\$)|(=[^$\n]+\$)))?/g,
      (_m, inner: string, _closeOnly: string | undefined, eqTail: string | undefined) =>
        eqTail
          ? `$${inner.trim()})$ المنعكسة $${eqTail.replace(/^\$/, "").trim()}`
          : `$${inner.trim()})$ المنعكسة`
    )
    .replace(
      /\$(m\(\\angle\s*[^$\n)]+?)\\text\{\s*المنعكسة\s*\}\)(\s*=\s*[^$\n]+)?\$/g,
      (_m, inner: string, eqTail: string | undefined) =>
        eqTail
          ? `$${inner.trim()})$ المنعكسة $${eqTail.trim()}$`
          : `$${inner.trim()})$ المنعكسة`
    );

  for (let pass = 0; pass < 4; pass++) {
    out = out.replace(
      /\$([^$\n]+)\$\s*([،,;؛]|و|حيث)\s*\$([^$\n]+)\$/g,
      (m, lhs: string, sep: string, rhs: string) => {
        const opens = (lhs.match(/\\\{/g) || []).length;
        const closes = (lhs.match(/\\\}/g) || []).length;
        if (opens <= closes) return m;
        const joiner =
          sep === "،" || sep === ","
            ? ",\\;"
            : sep === "؛" || sep === ";"
            ? ";\\;"
            : sep === "و"
            ? "\\text{ و }"
            : "\\text{ حيث }";
        return `$${lhs.trim()} ${joiner} ${rhs.trim()}$`;
      }
    );
  }

  for (let pass = 0; pass < 4; pass++) {
    out = out.replace(
      /\$([^$\n]+)\$\s*(=|⇒|⟹|⇐|⇔|\/\/|\|\||\\parallel)\s*\$([^$\n]+)\$/g,
      (m, lhs: string, rel: string, rhs: string, offset: number, fullStr: string) => {
        if (
          rel === "=" &&
          /^\([^()]+\)$/.test(lhs.trim()) &&
          /[\u0621-\u064A]\s+$/.test(fullStr.slice(Math.max(0, offset - 20), offset))
        ) {
          return m;
        }
        const op =
          rel === "⇒" || rel === "⟹" || rel === "⇐"
            ? "\\implies"
            : rel === "⇔"
            ? "\\iff"
            : rel === "//" || rel === "||" || rel === "\\parallel"
            ? "\\mathrel{/\\mkern-2.5mu/}"
            : "=";
        return `$${lhs.trim()} ${op} ${rhs.trim()}$`;
      }
    );
  }
  return out
    .replace(
      /([\u0621-\u0652\u06700-9)])\s*=\s*\$([^$\n]+)\$/g,
      (m, prevCh: string, inner: string) => {
        const relCount = splitAtTopLevelRelations(inner).filter(
          (p) => p.kind === "relation" && (p.symbol === "=" || p.symbol === "≈")
        ).length;
        return relCount >= 1 ? `${prevCh}: $${inner}$` : m;
      }
    )
    .replace(/([\u0621-\u0652\u0670)\]"»])\s*:\s*=\s*(?=\$)/g, "$1: ")
    .replace(/\$([^$\n]{1,14})\$\s+(?=\$(?:\\therefore|\\implies)\b)/g, "$$$1$، ");
}

export function unifyMathDelimiters(raw: string): string {
  if (!raw) return "";
  const unified = raw
    .replace(/\r\n?/g, "\n")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/`(\$\$?[^`\n]+?\$|\\\([^`\n]+?\\\)|\\\[[^`\n]+?\\\])`/g, "$1")
    .replace(/\\+\$/g, "$")
    .replace(/\$\$((?:(?!\s*\|\s*-\s*)[^$])+?)\$\$/g, (_m, inner: string) => asInlineMath(inner))
    .replace(/(?<!\$)\$\$(?!\$)/g, " ")
    .replace(/\\+\(([\s\S]*?)\\+\)/g, (_m, inner: string) => asInlineMath(inner))
    .replace(/\\+\[([\s\S]*?)\\+\]/g, (_m, inner: string) => asInlineMath(inner))
    .replace(/`(\$[^$\n`]+\$)`/g, "$1")
    .replace(/(سم|مم|كم|م)(\s*\})\s*\^\s*\{?2\}?/g, "$1²$2")
    .replace(/(سم|مم|كم|م)(\s*\})\s*\^\s*\{?3\}?/g, "$1³$2")
    .replace(/(سم|مم|كم|م)\s*(?:\$\s*\^\s*\{?2\}?\s*\$|\^\s*\{?2\}?)/g, "$1²")
    .replace(/(سم|مم|كم|م)\s*(?:\$\s*\^\s*\{?3\}?\s*\$|\^\s*\{?3\}?)/g, "$1³");
  return healShatteredAnglesAndEquations(unified);
}
