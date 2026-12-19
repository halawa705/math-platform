/**
 * @file math-katex-nobreak-group-protector.ts
 * @description حارس ذري يمنع انقسام الأقواس البسيطة مثل `(3u - 1)` و`x(x - 4)` والعبارات القصيرة
 * بين أسهم الاستنتاج (`\implies`, `\iff`, ...) عبر سطرين عند التفاف معادلات KaTeX الطويلة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

export const MODULE_ID_MATH_KATEX_NOBREAK_GROUP_PROTECTOR =
  "math_katex_nobreak_group_protector" as const;

const FORBIDDEN_PAREN_PREFIX_RE =
  /(?:\\left|\\right|\\big|\\Big|\\bigg|\\Bigg|\\operatorname|\\text)\s*$/;
const ARROW_COMMAND_INSIDE_RE =
  /\\(?:implies|iff|Rightarrow|Leftarrow|Longrightarrow|Longleftrightarrow|therefore|because)\b/;
const TOP_LEVEL_ARROW_AT_RE =
  /^\\(?:Longrightarrow|Longleftrightarrow|Rightarrow|implies|therefore|because|iff)(?![a-zA-Z])/;

function estimateCompactLatexVisualLength(s: string): number {
  return s
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2")
    .replace(/\\sqrt\{([^}]*)\}/g, "√$1")
    .replace(/\\[a-zA-Z]+/g, "X")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, "")
    .length;
}

function hasBalancedBracesAndDelims(s: string): boolean {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) return false;
    }
  }
  if (depth !== 0) return false;
  const leftCount = (s.match(/\\left(?![a-zA-Z])/g) ?? []).length;
  const rightCount = (s.match(/\\right(?![a-zA-Z])/g) ?? []).length;
  return leftCount === rightCount;
}

function isWrappedInOuterBraces(s: string): boolean {
  const trimmed = s.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return false;
  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0 && i < trimmed.length - 1) return false;
    }
  }
  return depth === 0;
}

function wrapSimpleParenthesizedFactors(latex: string): string {
  let out = "";
  let i = 0;
  while (i < latex.length) {
    const ch = latex[i];
    if (ch === "\\") {
      out += latex.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === "(") {
      let j = i + 1;
      let valid = true;
      while (j < latex.length && latex[j] !== ")") {
        if (latex[j] === "\\") {
          j += 2;
          continue;
        }
        if (latex[j] === "(") {
          valid = false;
          break;
        }
        j++;
      }
      if (valid && j < latex.length && latex[j] === ")") {
        const inner = latex.slice(i + 1, j);
        const full = latex.slice(i, j + 1);
        const before = out;
        const alreadyBraced = before.endsWith("{") && latex[j + 1] === "}";
        if (
          !alreadyBraced &&
          full.length <= 30 &&
          !FORBIDDEN_PAREN_PREFIX_RE.test(before) &&
          !ARROW_COMMAND_INSIDE_RE.test(inner) &&
          hasBalancedBracesAndDelims(inner)
        ) {
          out += `{${full}}`;
          i = j + 1;
          continue;
        }
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function wrapCompactArrowClauses(latex: string): string {
  const tokens: Array<{ readonly kind: "clause" | "arrow"; readonly text: string }> = [];
  let braceDepth = 0;
  let leftDepth = 0;
  let start = 0;
  let i = 0;

  while (i < latex.length) {
    const ch = latex[i];
    if (ch === "\\") {
      if (braceDepth === 0 && leftDepth === 0) {
        const m = latex.slice(i).match(TOP_LEVEL_ARROW_AT_RE);
        if (m) {
          if (i > start) tokens.push({ kind: "clause", text: latex.slice(start, i) });
          tokens.push({ kind: "arrow", text: m[0] });
          i += m[0].length;
          start = i;
          continue;
        }
      }
      if (/^\\left(?![a-zA-Z])/.test(latex.slice(i))) leftDepth++;
      else if (/^\\right(?![a-zA-Z])/.test(latex.slice(i))) leftDepth = Math.max(0, leftDepth - 1);
      i += 2;
      continue;
    }
    if (ch === "{") braceDepth++;
    else if (ch === "}") braceDepth = Math.max(0, braceDepth - 1);
    i++;
  }
  if (start < latex.length) tokens.push({ kind: "clause", text: latex.slice(start) });
  if (!tokens.some((t) => t.kind === "arrow")) return latex;

  return tokens
    .map((t) => {
      if (t.kind === "arrow") return t.text;
      const trimmed = t.text.trim();
      if (
        trimmed.length === 0 ||
        isWrappedInOuterBraces(trimmed) ||
        !hasBalancedBracesAndDelims(trimmed) ||
        estimateCompactLatexVisualLength(trimmed) > 26
      ) {
        return t.text;
      }
      const lead = t.text.slice(0, t.text.indexOf(trimmed));
      const trail = t.text.slice(t.text.indexOf(trimmed) + trimmed.length);
      return `${lead}{${trimmed}}${trail}`;
    })
    .join("");
}

export function protectCompactKatexGroupsFromMidBreak(latex: string): string {
  if (!latex || latex.length <= 26 || /\\begin\{|\\\\/.test(latex)) return latex;
  return wrapCompactArrowClauses(wrapSimpleParenthesizedFactors(latex));
}
