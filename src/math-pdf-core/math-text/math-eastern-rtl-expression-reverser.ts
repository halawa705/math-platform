/**
 * @file math-eastern-rtl-expression-reverser.ts
 * @description عاكس اتجاه التعبيرات الحسابية والرياضية عند اختيار الأرقام المشرقية (٠-٩):
 * لأن KaTeX يرصّ الرموز من اليسار لليمين داخل <bdi dir="ltr">، فإن `738 - 218 = \dots`
 * كانت تظهر بصرياً من اليمين لليسار مقلوبة (`... = ٢١٨ - ٧٣٨`). يقوم هذا المحرك بعكس ترتيب
 * الحدود والعمليات الثنائية والعلاقات (مع قلب اتجاه المتباينات والأسهم) لتُقرأ من اليمين لليسار
 * (`٧٣٨ - ٢١٨ = ...`) بدقة رياضية تامة في الطرح والقسمة والمعادلات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 160 سطراً).
 */

import { extractBalancedBraces, isEscapedAt } from "./math-balanced-brace-scanner";

export const MODULE_ID_MATH_EASTERN_RTL_EXPRESSION_REVERSER =
  "math_eastern_rtl_expression_reverser" as const;

const RELATION_COMMANDS_LONGEST_FIRST: readonly string[] = [
  "\\Longleftrightarrow", "\\Leftrightarrow", "\\longrightarrow", "\\longleftarrow",
  "\\Rightarrow", "\\Leftarrow", "\\leftrightarrow", "\\rightarrow", "\\leftarrow",
  "\\implies", "\\iff", "\\approx", "\\equiv", "\\neq", "\\leq", "\\geq",
  "\\sim", "\\cong", "\\ne", "\\le", "\\ge", "\\lt", "\\gt", "\\to",
];

const RELATION_SYMBOLS_LONGEST_FIRST: readonly string[] = [
  "<=", ">=", "!=", "=", "<", ">", "≠", "≤", "≥", "≈", "→", "←", ",", "،",
];

const BLANK_SEPARATOR_TOKENS: readonly string[] = [
  "\\ldots", "\\cdots", "\\bigcirc", "\\square", "\\Box", "\\dots", "...", "…", "□", "○",
];

const ARITHMETIC_COMMANDS_LONGEST_FIRST: readonly string[] = [
  "\\times", "\\div", "\\cdot", "\\pm", "\\mp",
];

const ARITHMETIC_SYMBOLS_LONGEST_FIRST: readonly string[] = [
  "+", "-", "−", "×", "÷", "±", "*", "/",
];

const COMMAND_OPERATORS_LONGEST_FIRST: readonly string[] = [
  ...RELATION_COMMANDS_LONGEST_FIRST,
  ...ARITHMETIC_COMMANDS_LONGEST_FIRST,
];

const SYMBOL_OPERATORS_LONGEST_FIRST: readonly string[] = [
  ...RELATION_SYMBOLS_LONGEST_FIRST,
  ...ARITHMETIC_SYMBOLS_LONGEST_FIRST,
];

const UNARY_CAPABLE_OPERATORS: ReadonlySet<string> = new Set(["+", "-", "−", "\\pm", "\\mp", "±"]);

const DIRECTIONAL_OPERATOR_MIRROR: Readonly<Record<string, string>> = {
  "<": ">", ">": "<", "<=": ">=", ">=": "<=", "≤": "≥", "≥": "≤",
  "\\le": "\\ge", "\\leq": "\\geq", "\\ge": "\\le", "\\geq": "\\leq",
  "\\rightarrow": "\\leftarrow", "\\to": "\\leftarrow", "\\leftarrow": "\\rightarrow",
  "\\longrightarrow": "\\longleftarrow", "\\longleftarrow": "\\longrightarrow",
  "\\Rightarrow": "\\Leftarrow", "\\implies": "\\Leftarrow", "\\Leftarrow": "\\Rightarrow",
  "→": "←", "←": "→",
};

interface DelimiterDepths { brace: number; bracket: number; paren: number; }

function stepDelimiterDepth(src: string, i: number, depths: DelimiterDepths): boolean {
  if (isEscapedAt(src, i)) return false;
  const ch = src[i];
  if (ch === "{" || ch === "}") { depths.brace = Math.max(0, depths.brace + (ch === "{" ? 1 : -1)); return true; }
  if (ch === "[" || ch === "]") { depths.bracket = Math.max(0, depths.bracket + (ch === "[" ? 1 : -1)); return true; }
  if (ch === "(" || ch === ")") { depths.paren = Math.max(0, depths.paren + (ch === "(" ? 1 : -1)); return true; }
  return false;
}

/** يتحقق من أن التعبير حسابي عددي أو بمعامل مجهول بسيط (بلا رموز هندسية أو كلمات أو دوال جبرية) ليعكس اتجاهه في وضع الأرقام المشرقية. */
export function shouldReverseForEasternRtl(latex: string): boolean {
  if (!latex) return false;
  if (
    /\\(?:angle|overline|overrightarrow|overleftrightarrow|widehat|vec)\b|∠|[\^_]/.test(latex) ||
    /(?:\\triangle|△)\s*(?:[A-Z]{2,3}\b|[\u0621-\u064A]\s*[\u0621-\u064A]|\\text\{\s*[أ-ي]+\s+[أ-ي]+)/.test(latex) ||
    /\d\s*[A-Za-z]/.test(latex)
  ) {
    return false;
  }
  const stripped = latex
    .replace(/\\text\{\s*(?:س|ص|ع|ك|أ|ب|جـ|د)\s*\}/g, " ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/(?<![a-zA-Z])[xyzABCDabcd](?![a-zA-Z])/g, " ");
  return !/[\u0621-\u064A]/.test(stripped) && !/[a-zA-Z]/.test(stripped);
}

function matchFromListAt(src: string, index: number, cmds: readonly string[], syms: readonly string[]): string | null {
  const slice = src.slice(index);
  for (const cmd of cmds) {
    if (slice.startsWith(cmd) && !/[a-zA-Z]/.test(slice[cmd.length] ?? "")) {
      return cmd;
    }
  }
  for (const sym of syms) {
    if (slice.startsWith(sym)) return sym;
  }
  return null;
}

function matchOperatorAt(src: string, index: number): string | null {
  return matchFromListAt(src, index, COMMAND_OPERATORS_LONGEST_FIRST, SYMBOL_OPERATORS_LONGEST_FIRST);
}

function endsWithBinaryOperator(leftSegment: string): boolean {
  const trimmed = leftSegment.replace(/(?:\\qquad|\\quad|\\;|\\:|\\,|\s)+$/g, "");
  if (!trimmed) return true;
  if (ARITHMETIC_COMMANDS_LONGEST_FIRST.some((cmd) => trimmed.endsWith(cmd))) return true;
  if ([...ARITHMETIC_SYMBOLS_LONGEST_FIRST, ...RELATION_SYMBOLS_LONGEST_FIRST].some((sym) => trimmed.endsWith(sym))) return true;
  return RELATION_COMMANDS_LONGEST_FIRST.some((cmd) => trimmed.endsWith(cmd));
}

function startsWithBinaryOperator(rightSegment: string): boolean {
  const trimmed = rightSegment.replace(/^(?:\\qquad|\\quad|\\;|\\:|\\,|\s)+/g, "");
  if (!trimmed) return true;
  return Boolean(
    matchFromListAt(trimmed, 0, ARITHMETIC_COMMANDS_LONGEST_FIRST, ARITHMETIC_SYMBOLS_LONGEST_FIRST) ||
      matchFromListAt(trimmed, 0, RELATION_COMMANDS_LONGEST_FIRST, RELATION_SYMBOLS_LONGEST_FIRST)
  );
}

function splitTopLevelRelationsAndBlanks(src: string): {
  readonly segments: readonly string[];
  readonly separators: readonly string[];
} | null {
  const segments: string[] = [];
  const separators: string[] = [];
  let current = "";
  const depths: DelimiterDepths = { brace: 0, bracket: 0, paren: 0 };

  let i = 0;
  while (i < src.length) {
    if (stepDelimiterDepth(src, i, depths)) {
      current += src[i++];
      continue;
    }

    if (depths.brace === 0 && depths.bracket === 0 && depths.paren === 0) {
      const rel = matchFromListAt(src, i, RELATION_COMMANDS_LONGEST_FIRST, RELATION_SYMBOLS_LONGEST_FIRST);
      if (rel) {
        segments.push(current.trim());
        separators.push(rel);
        current = "";
        i += rel.length;
        continue;
      }

      const slice = src.slice(i);
      const blankMatch = slice.match(/^((?:\\qquad|\\quad|\\;|\\:|\\,|\s)*)(\\(?:ldots|cdots|bigcirc|square|Box|dots)|\.{3}|…|□|○)(?![a-zA-Z])((?:\\qquad|\\quad|\\;|\\:|\\,|\s)*)/);
      if (blankMatch && BLANK_SEPARATOR_TOKENS.includes(blankMatch[2])) {
        const restAfter = src.slice(i + blankMatch[0].length);
        if (!endsWithBinaryOperator(current) && !startsWithBinaryOperator(restAfter)) {
          segments.push(current.replace(/(?:\\qquad|\\quad|\\;|\\:|\\,|\s)+$/g, "").trim());
          const padLeft = blankMatch[1].includes("\\quad") || blankMatch[1].includes("\\qquad") ? "\\quad " : "";
          const padRight = blankMatch[3].includes("\\quad") || blankMatch[3].includes("\\qquad") ? " \\quad" : "";
          separators.push(`${padLeft}${blankMatch[2]}${padRight}`);
          current = "";
          i += blankMatch[0].length;
          continue;
        }
      }
    }

    current += src[i++];
  }

  if (separators.length === 0) return null;
  segments.push(current.trim());
  return { segments, separators };
}

function reverseInnerGroups(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const fracMatch = src.slice(i).match(/^\\(d?frac|tfrac)\s*(?=\{)/);
    if (fracMatch) {
      const cmd = fracMatch[0];
      const numGroup = extractBalancedBraces(src, i + cmd.length);
      if (numGroup) {
        let nextIdx = numGroup.endIndex + 1;
        while (nextIdx < src.length && /\s/.test(src[nextIdx])) nextIdx++;
        const denGroup = extractBalancedBraces(src, nextIdx);
        if (denGroup) {
          out += `\\${fracMatch[1]}{${reverseSegment(numGroup.content)}}{${reverseSegment(denGroup.content)}}`;
          i = denGroup.endIndex + 1;
          continue;
        }
      }
    }

    const sqrtMatch = src.slice(i).match(/^\\sqrt(\s*\[[^\]]*\])?\s*(?=\{)/);
    if (sqrtMatch) {
      const grp = extractBalancedBraces(src, i + sqrtMatch[0].length);
      if (grp) {
        out += `\\sqrt${sqrtMatch[1] ?? ""}{${reverseSegment(grp.content)}}`;
        i = grp.endIndex + 1;
        continue;
      }
    }

    if (src.slice(i).startsWith("\\{")) {
      const closeIdx = src.indexOf("\\}", i + 2);
      if (closeIdx > i + 2) {
        out += `\\{${reverseSegment(src.slice(i + 2, closeIdx))}\\}`;
        i = closeIdx + 2;
        continue;
      }
    }

    if (src[i] === "(" && !isEscapedAt(src, i)) {
      let depth = 1;
      let j = i + 1;
      while (j < src.length && depth > 0) {
        if (src[j] === "(" && !isEscapedAt(src, j)) depth++;
        else if (src[j] === ")" && !isEscapedAt(src, j)) depth--;
        j++;
      }
      if (depth === 0) {
        out += `(${reverseSegment(src.slice(i + 1, j - 1))})`;
        i = j;
        continue;
      }
    }

    out += src[i];
    i++;
  }
  return out;
}

function reverseSegment(raw: string): string {
  const topSplit = splitTopLevelRelationsAndBlanks(raw.trim());
  if (topSplit) {
    const outParts: string[] = [];
    for (let k = topSplit.segments.length - 1; k >= 0; k--) {
      const seg = topSplit.segments[k];
      if (seg) outParts.push(reverseSegment(seg));
      if (k > 0) {
        const rawSep = topSplit.separators[k - 1];
        const mirrored = DIRECTIONAL_OPERATOR_MIRROR[rawSep] ?? rawSep;
        outParts.push(mirrored);
      }
    }
    return outParts.join(" ");
  }

  const src = reverseInnerGroups(raw.trim());
  const operands: string[] = [];
  const operators: string[] = [];
  let current = "";
  const depths: DelimiterDepths = { brace: 0, bracket: 0, paren: 0 };

  let i = 0;
  while (i < src.length) {
    if (stepDelimiterDepth(src, i, depths)) {
      current += src[i++];
      continue;
    }

    if (depths.brace === 0 && depths.bracket === 0 && depths.paren === 0) {
      const op = matchOperatorAt(src, i);
      if (op) {
        const isUnary = UNARY_CAPABLE_OPERATORS.has(op) && current.trim() === "";
        if (!isUnary) {
          operands.push(current.trim());
          operators.push(op);
          current = "";
          i += op.length;
          continue;
        }
      }
    }

    current += src[i++];
  }
  operands.push(current.trim());

  if (operators.length === 0) return src;

  const resultParts: string[] = [];
  for (let k = operands.length - 1; k >= 0; k--) {
    if (operands[k]) resultParts.push(operands[k]);
    if (k > 0) {
      const rawOp = operators[k - 1];
      const mirrored = DIRECTIONAL_OPERATOR_MIRROR[rawOp] ?? rawOp;
      resultParts.push(mirrored);
    }
  }
  return resultParts.join(" ");
}

export function reverseLatexForEasternRtl(latex: string): string {
  if (!shouldReverseForEasternRtl(latex)) return latex;
  const hasDisplay = /^\s*\\displaystyle\b/.test(latex);
  const core = latex.replace(/^\s*\\displaystyle\s*/, "");
  const reversed = reverseSegment(core);
  return hasDisplay ? `\\displaystyle ${reversed}` : reversed;
}
