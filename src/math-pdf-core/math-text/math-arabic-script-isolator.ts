/**
 * @file math-arabic-script-isolator.ts
 * @description المرحلة 4: يفصل العربي من داخل المقطع الرياضي.
 * - العبارة العربية النثرية في المستوى الأعلى تخرج نصاً عادياً بسياق RTL، وتُقسم المعادلة عند علامات العلاقة
 *   إلى ذرات (نص / رياضيات) لتُقرأ من اليمين لليسار بشكل طبيعي.
 * - العربي داخل البسط والمقام يُغلَّف بـ `\text{}`، ووحدات القياس تبقى داخل `\text{ }`.
 */

import { isArabicMeasurementUnit } from "../ssot/arabic-measurement-units-ssot";
import { extractBalancedBraces, isEscapedAt } from "./math-balanced-brace-scanner";
import { wrapMath } from "./math-dollar-segment-utils";
import {
  RELATION_LATEX_TO_UNICODE,
  peelDanglingEdgeOperators,
  peelEdgeGeometricRelations,
  splitAtTopLevelRelations,
  splitAtTopLevelThereforeBecause,
} from "./math-relation-operator-splitter";

export const MODULE_ID_MATH_ARABIC_SCRIPT_ISOLATOR =
  "math_arabic_script_isolator" as const;

const ARABIC_LETTER = /[\u0621-\u0652\u0670\u0671]/;
const TEXT_COMMAND_OPEN = /^\\(?:text|mathrm|textbf|mathbf)\{/;
const ARABIC_PUNCTUATION_TO_ASCII: Readonly<Record<string, string>> = { "،": ",", "؛": ";", "؟": "?" };

const SHORT_ARABIC_MATH_SYMBOLS: ReadonlySet<string> = new Set([
  "س", "ص", "ع", "ح", "ط", "ن", "ك", "م", "ل", "ف", "د", "ر", "نق", "أ", "ا", "إ", "ب", "ج", "جـ",
  "ه", "هـ", "ز", "خ", "ي", "ق", "ش", "ت", "ث", "غ", "جا", "جتا", "ظا", "ظتا", "قا", "قتا",
  "لو", "نها", "أب", "بج", "جد", "أج", "دهـ",
]);

const ANGLE_MODIFIER_WORDS: ReadonlySet<string> = new Set([
  "المنعكسة", "المتممة", "المكملة", "الصغرى", "الكبرى", "الداخلة", "الخارجة",
]);

const SINGLE_VERTEX_TOKEN_RE = /^[أإابجدهوزحخيكلمنفقرشطتثغسصع]ـ?$/;

function isProsePhrase(phrase: string, insideMathParens = false, afterAngleOrTriangle = false): boolean {
  const clean = phrase.replace(/^[()\s]+|[()\s]+$/g, "").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  if (clean === "حول نقطة" || clean === "حول نقطة واحدة") return false;
  if (words.length === 1) {
    if (words[0] === "و" && (insideMathParens || afterAngleOrTriangle)) return false;
    if (ANGLE_MODIFIER_WORDS.has(words[0])) return false;
    return !SHORT_ARABIC_MATH_SYMBOLS.has(words[0]);
  }
  if (words.length <= 5 && words.every((w) => SINGLE_VERTEX_TOKEN_RE.test(w))) return false;
  if (
    words.length <= 4 &&
    ANGLE_MODIFIER_WORDS.has(words[words.length - 1]) &&
    words.slice(0, -1).every((w) => SINGLE_VERTEX_TOKEN_RE.test(w))
  ) {
    return false;
  }
  return true;
}

type ScanPiece =
  | { readonly kind: "math"; readonly latex: string }
  | { readonly kind: "prose"; readonly text: string };

function readArabicPhrase(src: string, start: number): { phrase: string; end: number } {
  let j = start;
  let phrase = "";
  while (j < src.length) {
    if (ARABIC_LETTER.test(src[j])) { phrase += src[j++]; continue; }
    if ((src[j] === " " || src[j] === ".") && phrase && ARABIC_LETTER.test(src[j + 1] ?? "")) {
      phrase += src[j++];
      continue;
    }
    break;
  }
  return { phrase, end: j };
}

function normalizeStandaloneProseParentheticals(inner: string): string {
  return inner
    .replace(/(?:\\text\{\s*ق\s*\}|(?<![\u0621-\u064A])ق)\s*\(/g, "m(")
    .replace(
      /(?<![A-Za-z0-9\\∠mق])\s*\(\s*(?:\\text\{\s*)?([\u0621-\u0652\s]{4,})(?:\s*\})?\s*\)(?!\s*[\^_])/g,
      (m, p: string) => (isProsePhrase(p) ? ` \\text{(${p.trim()})} ` : m)
    );
}

function scanTopLevelPieces(rawInner: string, hasSymbolicMathContext: boolean): ScanPiece[] {
  let inner = normalizeStandaloneProseParentheticals(rawInner);
  if (!hasSymbolicMathContext) {
    inner = inner.replace(
      /(\\(?:sum|prod)(?:\s*[_^]\{?[^{}\s]*\}?)*)\s*\(\s*(?:\\text\{\s*)?([\u0621-\u0652\s]{2,})(?:\s*\})?\s*\)/g,
      (m, op: string, p: string) => (isProsePhrase(p) ? `${op} \\text{(${p.trim()})}` : m)
    );
  }
  const pieces: ScanPiece[] = [];
  let buffer = "";
  let depth = 0;
  let parenDepth = 0;
  let setBraceDepth = 0;
  const hasAnyArabic = ARABIC_LETTER.test(inner);
  const flush = () => { if (buffer.trim()) pieces.push({ kind: "math", latex: buffer }); buffer = ""; };
  const handlePhrase = (phrase: string) => {
    const afterGeoSym = /(?:\\angle|∠|\\triangle|△|\\overline)\s*$/.test(buffer);
    const afterPrefixMathOp =
      hasSymbolicMathContext &&
      /(?:\\sum|\\prod|\\int|\\lim|\\max|\\min|\\overline|\\widehat|\\vec)(?:\s*[_^]\{?[^{}\s]*\}?)*\s*$/.test(buffer);
    const trimmedPhrase = phrase.trim();
    const afterQuantityOrDots = /(?:[0-9٠-٩}\)]|\\dots|\\ldots|\.\.\.)\s*$/.test(buffer);
    const afterDegreeCirc = /(?:\^\s*\{\s*\\circ\s*\}|\^\s*\\circ|\\degree)\s*$/.test(buffer);
    const inNestedGroup = depth > 0 || parenDepth > 0 || setBraceDepth > 0;
    if (inNestedGroup || afterPrefixMathOp || (trimmedPhrase === "م" && afterDegreeCirc)) {
      buffer += `\\text{${phrase}}`;
    } else if (isArabicMeasurementUnit(trimmedPhrase) && (trimmedPhrase !== "م" || afterQuantityOrDots)) {
      flush();
      pieces.push({ kind: "prose", text: trimmedPhrase });
    } else if (isProsePhrase(phrase, parenDepth > 0, afterGeoSym)) {
      flush();
      pieces.push({ kind: "prose", text: phrase });
    } else buffer += `\\text{${phrase}}`;
  };

  let i = 0;
  while (i < inner.length) {
    const ch = inner[i];
    const textOpen = inner.slice(i).match(TEXT_COMMAND_OPEN);
    if (textOpen) {
      const group = extractBalancedBraces(inner, i + textOpen[0].length - 1);
      if (!group) { buffer += inner.slice(i); break; }
      const content = group.content.trim();
      const nextAfterGroup = inner.slice(group.endIndex + 1).trimStart()[0];
      const hasScriptAttachment = nextAfterGroup === "^" || nextAfterGroup === "_";
      if (setBraceDepth > 0) {
        if (/^[،؛,\s]+$/.test(content)) {
          buffer += ",\\;";
        } else {
          buffer += inner.slice(i, group.endIndex + 1);
        }
      } else if (depth === 0 && !hasScriptAttachment && ARABIC_LETTER.test(content)) {
        handlePhrase(content);
      } else if (depth === 0 && parenDepth === 0 && /^[،؛:()\s]+$/.test(content)) {
        flush();
        pieces.push({ kind: "prose", text: content });
      } else {
        buffer += inner.slice(i, group.endIndex + 1);
      }
      i = group.endIndex + 1;
      continue;
    }
    if (ch === "\\" && inner[i + 1] === "{") {
      setBraceDepth += 1;
      buffer += "\\{";
      i += 2;
      continue;
    }
    if (ch === "\\" && inner[i + 1] === "}") {
      setBraceDepth = Math.max(0, setBraceDepth - 1);
      buffer += "\\}";
      i += 2;
      continue;
    }
    if ((ch === "{" || ch === "}") && !isEscapedAt(inner, i)) depth = Math.max(0, depth + (ch === "{" ? 1 : -1));
    if ((ch === "(" || ch === ")") && !isEscapedAt(inner, i)) parenDepth = Math.max(0, parenDepth + (ch === "(" ? 1 : -1));
    const inNestedGroup = depth > 0 || parenDepth > 0 || setBraceDepth > 0;
    if (!inNestedGroup && (ch === "،" || ch === "؛")) {
      flush();
      pieces.push({ kind: "prose", text: ch });
      i++;
      continue;
    }
    if (setBraceDepth > 0 && ch === "،") {
      buffer += ",\\;";
      i++;
      continue;
    }
    if (!inNestedGroup && ch === "," && hasAnyArabic) {
      const rest = inner.slice(i + 1);
      const quadMatch = rest.match(/^\s*(?:\\qquad|\\quad)(?![A-Za-z])\s*/);
      const arabicNext = /^\s*(?:\\text\{[\u0621-\u0652]|[\u0621-\u0652])/.test(rest);
      if (quadMatch || arabicNext) {
        flush();
        pieces.push({ kind: "prose", text: "،" });
        i += 1 + (quadMatch ? quadMatch[0].length : 0);
        continue;
      }
    }
    if (ARABIC_LETTER.test(ch)) {
      const { phrase, end } = readArabicPhrase(inner, i);
      const nextAfterPhrase = inner.slice(end).trimStart()[0];
      if (depth === 0 && parenDepth === 0 && (nextAfterPhrase === "^" || nextAfterPhrase === "_")) {
        buffer += `\\text{${phrase}}`;
      } else {
        handlePhrase(phrase);
      }
      i = end;
      continue;
    }
    buffer += ARABIC_PUNCTUATION_TO_ASCII[ch] ?? ch;
    i++;
  }
  flush();
  return pieces;
}

const SYMMETRIC_LEADING_RELATIONS: ReadonlyArray<readonly [string, string]> = [
  ["\\approx", "≈"],
  ["=", "="],
];

/** إن بدأ التعبير بعلامة مساواة (`= 2`) تُخرج العلامة نصاً قبل الكتلة، مع إبقاء المتباينات الاتجاهية (`> 1`) داخل LTR. */
function splitLeadingRelation(latex: string): string {
  const trimmed = latex.trim();
  const hit = SYMMETRIC_LEADING_RELATIONS.find(
    ([token]) => trimmed.startsWith(token) && !(token.startsWith("\\") && /[A-Za-z]/.test(trimmed[token.length] ?? ""))
  );
  if (!hit || trimmed.length === hit[0].length) return wrapMath(trimmed);
  return ` ${hit[1]} ${wrapMath(trimmed.slice(hit[0].length))} `;
}

function unwrapArabicAlternativeParens(inner: string): string {
  const m1 = inner.match(/\\text\{\s*\(\s*(أو|و|أي|حيث)\s*\}\s*([\s\S]+?)\s*(?:\\text\{\s*\)\s*\}|\))/);
  const m2 = !m1
    ? inner.match(/(?:\\left)?\(\s*(?:\\text\{\s*(أو|و|أي|حيث)\s*\}|(أو|و|أي|حيث))\s+([^()]+?)(?:\\right)?\)/)
    : null;
  const hit = m1 ?? m2;
  if (!hit || hit.index === undefined) return inner;
  const before = inner.slice(0, hit.index).trim();
  const after = inner.slice(hit.index + hit[0].length).trim();
  const word = (m1 ? m1[1] : (m2![1] ?? m2![2] ?? "")).trim();
  const rest = (m1 ? m1[2] : m2![3]).trim();
  return [before ? isolateArabicInMath(before) : "", `(${word} ${isolateArabicInMath(rest)})`, after ? isolateArabicInMath(after) : ""]
    .filter(Boolean)
    .join(" ");
}

/** يعيد نصاً قانونياً: إما `$latex$` واحدة، أو تسلسل ذرات (نص ورياضيات) إن وُجد عربي نثري. */
export function isolateArabicInMath(inner: string): string {
  const altUnwrapped = unwrapArabicAlternativeParens(inner);
  if (altUnwrapped !== inner) {
    return altUnwrapped.replace(/\$([^$]+)\$/g, (_m, sub: string) => isolateArabicInMath(sub));
  }
  const fixedSubscriptText = inner
    .replace(
      /_\{([^{}]*\\text\{[^{}]+\}[^{}]*)\}/g,
      (_m, subBody: string) => {
        const merged = subBody.replace(/\\text\{([^{}]*)\}\s*([A-Za-z0-9])\s*\\text\{([^{}]*)\}/g, "\\text{$1 $2 $3}");
        return `_{${merged}}`;
      }
    )
    .replace(/\\text\{([^{}]*?لـ)\s*\}/g, "\\text{$1}\\,");
  const mathSkeleton = fixedSubscriptText.replace(/\\text\{[^{}]*\}/g, "");
  const hasSymbolicMathContext =
    /\\(?:frac|dfrac|tfrac|implies|Rightarrow|iff|Leftrightarrow|overline|sqrt)\b|(?<![\\A-Za-z])[a-zA-Z](?![A-Za-z])/.test(
      mathSkeleton
    );
  const pieces = scanTopLevelPieces(fixedSubscriptText, hasSymbolicMathContext);
  const hasProse = pieces.some((p) => p.kind === "prose");
  if (!hasProse) {
    const joined = pieces.map((p) => (p.kind === "math" ? p.latex : "")).join("").trim();
    const trailingImplies = joined.match(/^(.*?)\s*(\\Longrightarrow|\\Rightarrow|\\implies)\s*$/);
    if (trailingImplies && trailingImplies[1].trim()) {
      const innerCore = splitLeadingRelation(trailingImplies[1].trim()).trim();
      return `${innerCore} ⇐ `;
    }
    const geoPeeled = peelEdgeGeometricRelations(joined);
    if (geoPeeled.leading.length > 0 || geoPeeled.trailing.length > 0) {
      const mid = geoPeeled.core ? [splitLeadingRelation(geoPeeled.core).trim()] : [];
      return ` ${[...geoPeeled.leading, ...mid, ...geoPeeled.trailing].join(" ")} `;
    }
    return splitLeadingRelation(joined);
  }
  if (/\\begin\{/.test(fixedSubscriptText)) {
    return wrapMath(pieces.map((p) => (p.kind === "math" ? p.latex : `\\text{${p.text}}`)).join(""));
  }

  const atoms: string[] = [];
  for (const piece of pieces) {
    if (piece.kind === "prose") { atoms.push(piece.text); continue; }
    for (const sub of splitAtTopLevelThereforeBecause(piece.latex)) {
      const { leading, core, trailing } = peelDanglingEdgeOperators(sub);
      const prevIsArabicProse =
        atoms.length > 0 && /[\u0621-\u064A]/.test(atoms[atoms.length - 1]);

      if (!hasSymbolicMathContext && core && trailing.length === 0) {
        const tailSumSplit = core.match(/^(.+?)\s*([+\-])\s*(\\(?:sum|prod)(?:\s*[_^]\{?[^{}\s]*\}?)*)$/);
        if (tailSumSplit) {
          atoms.push(
            ...leading,
            wrapMath(tailSumSplit[1].trim()),
            tailSumSplit[2] === "-" ? "−" : "+",
            wrapMath(tailSumSplit[3].trim())
          );
          continue;
        }
      }

      if (prevIsArabicProse && leading.length === 0 && core) {
        const tupleEq = core.match(/^\(([^()]+)\)\s*=\s*(.+)$/);
        if (tupleEq) {
          atoms.push(wrapMath(`(${tupleEq[1].trim()})`), "=", wrapMath(tupleEq[2].trim()));
          atoms.push(...trailing);
          continue;
        }
      }

      if (prevIsArabicProse && leading.length === 1 && /^[×÷+−-]$/.test(leading[0]) && core) {
        const relParts = splitAtTopLevelRelations(core);
        if (
          relParts.length >= 3 &&
          relParts[0].kind === "expr" &&
          relParts[0].latex.trim().length > 0 &&
          relParts[1].kind === "relation" &&
          (relParts[1].symbol === "=" || relParts[1].symbol === "≈")
        ) {
          const restLatex = relParts
            .slice(2)
            .map((p) => (p.kind === "expr" ? p.latex : ` ${p.symbol} `))
            .join("")
            .replace(/\s{2,}/g, " ")
            .trim();
          atoms.push(leading[0], wrapMath(relParts[0].latex.trim()), ":", wrapMath(restLatex), ...trailing);
          continue;
        }
      }

      if (
        prevIsArabicProse &&
        leading.length === 1 &&
        leading[0] === "=" &&
        core &&
        splitAtTopLevelRelations(core).some((p) => p.kind === "relation" && p.symbol === "=")
      ) {
        atoms.push(":", wrapMath(core), ...trailing);
        continue;
      }

      const DEFINITIONAL_UNARY_CUE_RE =
        /(?:تعني|يعني|تُكتب|تكتب|يكتب|تساوي|يساوي|هو|هي|يمثل|تمثل|صورته|صورتها|بمقدار|[:：«])\s*$/;
      if (
        prevIsArabicProse &&
        leading.length === 1 &&
        /^(?:\+|−|-)$/.test(leading[0]) &&
        core &&
        DEFINITIONAL_UNARY_CUE_RE.test(atoms[atoms.length - 1] ?? "")
      ) {
        const unaryOp = leading[0] === "−" ? "-" : leading[0];
        atoms.push(wrapMath(`${unaryOp} ${core}`), ...trailing);
        continue;
      }

      atoms.push(...leading);
      if (core) atoms.push(wrapMath(core));
      atoms.push(...trailing);
    }
  }
  return ` ${atoms.join(" ")} `;
}
