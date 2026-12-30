/**
 * @file human-readable-math-latex-bridge.ts
 * @description جسر ثنائي الاتجاه يحوّل صيغ LaTeX المخزنة إلى صيغة بصرية مفهومة للمعلم غير المبرمج
 * ثم يعيد تحويل تعديلات المعلم إلى LaTeX منضبط تلقائياً دون الحاجة لكتابة أي أوامر برمجية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

export const MODULE_ID_HUMAN_READABLE_MATH_LATEX_BRIDGE =
  "human_readable_math_latex_bridge" as const;

export interface TeacherQuickMathSymbol {
  readonly label: string;
  readonly insert: string;
  readonly hintAr: string;
}

export const TEACHER_MATH_QUICK_SYMBOLS: readonly TeacherQuickMathSymbol[] = [
  { label: "أ/ب", insert: "( )/( )", hintAr: "كسر" },
  { label: "√", insert: "√()", hintAr: "جذر" },
  { label: "²", insert: "²", hintAr: "تربيع" },
  { label: "³", insert: "³", hintAr: "تكعيب" },
  { label: "°", insert: "°", hintAr: "درجة" },
  { label: "∠", insert: "∠", hintAr: "زاوية" },
  { label: "△", insert: "△", hintAr: "مثلث" },
  { label: "~", insert: " ~ ", hintAr: "تشابه" },
  { label: "∥", insert: " ∥ ", hintAr: "توازي" },
  { label: "⊥", insert: " ⊥ ", hintAr: "تعامد" },
  { label: "×", insert: " × ", hintAr: "ضرب" },
  { label: "÷", insert: " ÷ ", hintAr: "قسمة" },
  { label: "±", insert: " ± ", hintAr: "موجب أو سالب" },
  { label: "≤", insert: " ≤ ", hintAr: "أصغر أو يساوي" },
  { label: "≥", insert: " ≥ ", hintAr: "أكبر أو يساوي" },
  { label: "≠", insert: " ≠ ", hintAr: "لا يساوي" },
  { label: "≈", insert: " ≈ ", hintAr: "تقريباً" },
  { label: "∈", insert: " ∈ ", hintAr: "ينتمي" },
  { label: "∩", insert: " ∩ ", hintAr: "تقاطع" },
  { label: "π", insert: "π", hintAr: "باي" },
  { label: "θ", insert: "θ", hintAr: "ثيتا" },
  { label: "∅", insert: "∅", hintAr: "فاي" },
];

function unwrapBalancedCommand(src: string, cmdRegex: RegExp, transform: (inner: string) => string): string {
  let out = src;
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    out = out.replace(cmdRegex, (_m, inner: string) => {
      changed = true;
      return transform(inner);
    });
    if (!changed) break;
  }
  return out;
}

/** يحوّل نص سؤال/حل يحتوي على LaTeX إلى صيغة عربية بسيطة خالية من الرموز البرمجية. */
export function latexTextToHumanReadableMath(raw: string): string {
  if (!raw) return "";
  let s = raw
    .replace(/\$\$/g, "")
    .replace(/\$/g, "")
    .replace(/\\\[|\\\]|\\\(|\\\)/g, "")
    .replace(/\\(?:left|right|displaystyle|limits)\b/g, "");

  s = unwrapBalancedCommand(s, /\\text\s*\{([^{}]*)\}/g, (inner) => ` ${inner} `);
  s = unwrapBalancedCommand(s, /\\(?:overline|overrightarrow|overleftarrow|overleftrightarrow|underline|vec|bar)\s*\{([^{}]*)\}/g, (inner) => inner.trim());
  s = unwrapBalancedCommand(s, /\\(?:widehat|hat)\s*\{([^{}]*)\}/g, (inner) => `∠${inner.trim()}`);

  for (let pass = 0; pass < 3; pass++) {
    const next = s.replace(/\\(?:dfrac|tfrac|frac)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_m, n: string, d: string) => {
      const nc = n.trim();
      const dc = d.trim();
      const simpleN = /^[A-Za-z0-9]+$/.test(nc);
      const simpleD = /^[A-Za-z0-9]+$/.test(dc);
      return `${simpleN ? nc : `(${nc})`}/${simpleD ? dc : `(${dc})`}`;
    });
    if (next === s) break;
    s = next;
  }

  s = s
    .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_m, body: string) => {
      const b = body.trim();
      return /^[A-Za-z0-9]+$/.test(b) ? `√${b}` : `√(${b})`;
    })
    .replace(/\^\s*\{\s*\\circ\s*\}|\^\s*\\circ/g, "°")
    .replace(/\^\s*\{\s*2\s*\}|\^2\b/g, "²")
    .replace(/\^\s*\{\s*3\s*\}|\^3\b/g, "³")
    .replace(/\\mathbb\s*\{\s*R\s*\}/g, "ℝ")
    .replace(/\\mathbb\s*\{\s*Z\s*\}/g, "ℤ")
    .replace(/\\mathbb\s*\{\s*N\s*\}/g, "ℕ")
    .replace(/\\mathbb\s*\{\s*Q\s*\}/g, "ℚ")
    .replace(/\\(?:measuredangle|angle)\s*/g, "∠")
    .replace(/\\(?:bigtriangleup|triangle|Delta)\s*/g, "△")
    .replace(/\\sim\b/g, "~")
    .replace(/\\cong\b/g, "≅")
    .replace(/\\parallel\b/g, "∥")
    .replace(/\\perp\b/g, "⊥")
    .replace(/\\times\b/g, "×")
    .replace(/\\div\b/g, "÷")
    .replace(/\\pm\b/g, "±")
    .replace(/\\(?:leq|le)\b/g, "≤")
    .replace(/\\(?:geq|ge)\b/g, "≥")
    .replace(/\\neq\b/g, "≠")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\(?:implies|Rightarrow)\b/g, "⇐")
    .replace(/\\therefore\b/g, "∴")
    .replace(/\\because\b/g, "∵")
    .replace(/\\notin\b/g, "∉")
    .replace(/\\in\b/g, "∈")
    .replace(/\\cap\b/g, "∩")
    .replace(/\\cup\b/g, "∪")
    .replace(/\\pi\b/g, "π")
    .replace(/\\theta\b/g, "θ")
    .replace(/\\alpha\b/g, "α")
    .replace(/\\beta\b/g, "β")
    .replace(/\\emptyset\b/g, "∅")
    .replace(/\\(sin|cos|tan|cot)\b/g, "$1")
    .replace(/\\(?:l|c|v|d)?dots\b/g, "...")
    .replace(/\\[,;:!]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return s;
}

const MATH_CORE_SPAN_RE =
  /(?:[A-Za-z∠△√πθαβ∅ℝℤℕℚ∴∵][A-Za-z0-9²³°√×÷±≤≥≠≈⇐∴∵∠△~≅∥⊥∈∉∩∪πθαβ∅ℝℤℕℚ+\-−*=<>^_{}()[\],.'/: ]{0,80}[A-Za-z0-9²³°')\]πθαβ∅ℝℤℕℚ]|[A-Za-z](?=\s|$|[،؟.!؟:)])|\d+(?:\.\d+)?\s*(?:°|²|³)|\d+\s*\/\s*\d+)/g;

function convertHumanMathRunToLatex(run: string): string {
  let expr = run.trim();
  expr = expr
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/°/g, "^\\circ")
    .replace(/√\(([^()]+)\)/g, "\\sqrt{$1}")
    .replace(/√([A-Za-z0-9]+)/g, "\\sqrt{$1}")
    .replace(/\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g, "\\frac{$1}{$2}")
    .replace(/\(([^()]+)\)\s*\/\s*([A-Za-z0-9^{}]+)/g, "\\frac{$1}{$2}")
    .replace(/([A-Za-z0-9^{}]+)\s*\/\s*\(([^()]+)\)/g, "\\frac{$1}{$2}")
    .replace(/\b(\d+|[A-Za-z])\s*\/\s*(\d+|[A-Za-z])\b(?!\s*\/)/g, "\\frac{$1}{$2}")
    .replace(/ℝ/g, "\\mathbb{R}")
    .replace(/ℤ/g, "\\mathbb{Z}")
    .replace(/ℕ/g, "\\mathbb{N}")
    .replace(/ℚ/g, "\\mathbb{Q}")
    .replace(/∠/g, "\\angle ")
    .replace(/△/g, "\\Delta ")
    .replace(/~/g, " \\sim ")
    .replace(/≅/g, " \\cong ")
    .replace(/∥/g, " \\parallel ")
    .replace(/⊥/g, " \\perp ")
    .replace(/×/g, " \\times ")
    .replace(/÷/g, " \\div ")
    .replace(/±/g, " \\pm ")
    .replace(/≤/g, " \\le ")
    .replace(/≥/g, " \\ge ")
    .replace(/≠/g, " \\neq ")
    .replace(/≈/g, " \\approx ")
    .replace(/⇐/g, " \\implies ")
    .replace(/∴/g, " \\therefore ")
    .replace(/∵/g, " \\because ")
    .replace(/∉/g, " \\notin ")
    .replace(/∈/g, " \\in ")
    .replace(/∩/g, " \\cap ")
    .replace(/∪/g, " \\cup ")
    .replace(/π/g, "\\pi ")
    .replace(/θ/g, "\\theta ")
    .replace(/α/g, "\\alpha ")
    .replace(/β/g, "\\beta ")
    .replace(/∅/g, "\\emptyset")
    .replace(/(?<!\\)\b(sin|cos|tan|cot)\b/g, "\\$1")
    .replace(/\s{2,}/g, " ")
    .trim();

  return `$${expr}$`;
}

/** يعيد تحويل تعديلات المعلم المبسطة إلى LaTeX معياري داخل `$...$` مع ترك النثر العربي سليماً. */
export function humanReadableMathToLatex(humanText: string): string {
  if (!humanText) return "";
  const trimmed = humanText.trim();
  if (!trimmed) return "";

  const chunks = trimmed.split(/(\$[^$]+\$)/g);
  return chunks
    .map((chunk) => {
      if (!chunk || (chunk.startsWith("$") && chunk.endsWith("$"))) return chunk;
      return chunk.replace(MATH_CORE_SPAN_RE, (match) => {
        if (/^[\s,.)(\-]+$/.test(match)) return match;
        if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(match.trim())) return match;
        if (/^\([A-Za-z]+-[A-Za-z]+\)$/.test(match.trim())) return match;
        return convertHumanMathRunToLatex(match);
      });
    })
    .join("")
    .replace(/\s{2,}/g, " ")
    .trim();
}
