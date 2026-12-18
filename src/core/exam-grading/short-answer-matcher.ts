/**
 * @file short-answer-matcher.ts
 * @description يطبّع إجابة الطالب النصية الرياضية ويقارنها بدقة رياضية عالية:
 * الكسور والأعداد المختلطة، الجذور التربيعية والتكعيبية، الفترات المفتوحة والمغلقة (المصرية والعالمية) مع اللانهاية،
 * الأزواج المرتبة بالترتيب، المجموعات غير المرتبة، ±، والمجموعة الخالية ∅.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 175 سطر).
 */
import { evaluateSimpleMathExpression } from "./math-simple-expression-evaluator";

export const MODULE_ID_SHORT_ANSWER_MATCHER = "short_answer_matcher" as const;

const EASTERN = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
const UNIT_WORDS = [
  "سنتيمتر", "سم²", "سم³", "سم2", "سم3", "سم", "متر", "م²", "م³",
  "م/ث²", "م/ث", "كجم", "جم", "نيوتن", "درجة", "درجات",
  "وحدةمربعة", "وحدة مربعة", "وحدة", "ثانية", "°",
];

function digitsToWestern(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(EASTERN.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)));
}

function replaceLatexFractionsAndRoots(src: string): string {
  let s = src;
  for (let i = 0; i < 6; i++) {
    s = s.replace(/(\d+)\s*\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1+(($2)/($3)))");
    s = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "(($1)/($2))");
    s = s.replace(/\\sqrt\s*\[\s*3\s*\]\s*\{([^{}]*)\}/g, "cbrt($1)");
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, "sqrt($1)");
  }
  return s;
}

function normalizeMathAnswerText(raw: string): string {
  let s = digitsToWestern(String(raw ?? ""));
  s = s.replace(/\\text\s*\{([^{}]*)\}/g, "$1").replace(/\\mathrm\s*\{([^{}]*)\}/g, "$1");
  s = s.replace(/\\left|\\right|\\,|\\;|\\!/g, "");
  // الأعداد الكسرية المختلطة مثل 2 1/2
  s = s.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, "($1+($2)/($3))");
  s = replaceLatexFractionsAndRoots(s);
  s = s.replace(/\$/g, "").replace(/\\cdot|\\times|×|·/g, "*").replace(/÷/g, "/").replace(/[−–—]/g, "-");
  s = s.replace(/∛\s*\(([^()]*)\)/g, "cbrt($1)").replace(/∛\s*(-?\d+(?:\.\d+)?)/g, "cbrt($1)");
  s = s.replace(/√\s*\(([^()]*)\)/g, "sqrt($1)").replace(/√\s*(\d+(?:\.\d+)?)/g, "sqrt($1)");
  for (const u of UNIT_WORDS) s = s.split(u).join("");
  s = s.replace(/²/g, "^2").replace(/³/g, "^3").replace(/٫/g, ".").replace(/،/g, ",");
  s = s.replace(/\\pi|π|ط(?![ء-ي])/g, "pi");
  s = s.replace(/\\infty|∞|مالانهاية|ما\s*لا\s*نهاية/g, "inf");
  s = s.replace(/\\pm|±/g, "±");
  s = s.replace(/\\emptyset|\\varnothing|\\phi|∅|Ø|فاي/g, "__EMPTY_SET__");
  s = s.replace(/(?<=\S)\s+و\s+(?=\S)/g, ",");
  s = s.replace(/\\\{/g, "{").replace(/\\\}/g, "}").replace(/\s+/g, "");
  s = s.replace(/^(?:م\.?ح\.?|مجموعةالحل|x|y|س|ص)=/, "");
  s = s.replace(/[.،,]+$/, "").toLowerCase();
  if (s === "{}" || s === "__empty_set__") return "__EMPTY_SET__";
  return s;
}

function isSameEndpointOrValue(a: string, b: string): boolean {
  if (a === b) return true;
  if ((a === "inf" || a === "+inf") && (b === "inf" || b === "+inf")) return true;
  if (a === "-inf" && b === "-inf") return true;
  const x = evaluateSimpleMathExpression(a);
  const y = evaluateSimpleMathExpression(b);
  if (x === null || y === null) return false;
  return Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(y));
}

interface ParsedInterval {
  readonly leftClosed: boolean;
  readonly rightClosed: boolean;
  readonly low: string;
  readonly high: string;
  readonly hasSquareOrInf: boolean;
}

function parseIntervalOrOrderedPair(s: string): ParsedInterval | null {
  const m = s.match(/^([\[\]\(\)])([^,{}]+),([^,{}]+)([\[\]\(\)])$/);
  if (!m) return null;
  const [, lb, low, high, rb] = m;
  const leftClosed = lb === "[";
  const rightClosed = rb === "]";
  const hasSquareOrInf =
    lb === "[" || lb === "]" || rb === "[" || rb === "]" || low.includes("inf") || high.includes("inf");
  return { leftClosed, rightClosed, low, high, hasSquareOrInf };
}

function expandPlusMinus(s: string): string[] | null {
  const m = s.match(/^(?:±|\+-)(.+)$/);
  if (!m) return null;
  const base = m[1];
  return [base, `-${base}`];
}

function parseSetItems(s: string): string[] | null {
  const pm = expandPlusMinus(s);
  if (pm) return pm;
  if (!/^\{.*\}$/.test(s)) return null;
  const inner = s.slice(1, -1);
  if (!inner) return [];
  return inner.split(/[,;]/).filter(Boolean);
}

export function isStudentShortAnswerCorrect(studentRaw: string, acceptedRaw: readonly string[]): boolean {
  const student = normalizeMathAnswerText(studentRaw);
  if (!student) return false;

  for (const acc of acceptedRaw) {
    const a = normalizeMathAnswerText(acc);
    if (!a) continue;
    if (isSameEndpointOrValue(student, a)) return true;

    const intA = parseIntervalOrOrderedPair(a);
    const intS = parseIntervalOrOrderedPair(student);
    if (intA || intS) {
      if (!intA || !intS) continue;
      if (
        intA.leftClosed === intS.leftClosed &&
        intA.rightClosed === intS.rightClosed &&
        isSameEndpointOrValue(intS.low, intA.low) &&
        isSameEndpointOrValue(intS.high, intA.high)
      ) {
        return true;
      }
      continue;
    }

    const setA = parseSetItems(a);
    const setS = parseSetItems(student);
    if (setA || setS) {
      const listA = setA ?? (a.includes(",") || a.includes(";") ? a.split(/[,;]/).filter(Boolean) : null);
      const listS = setS ?? (student.includes(",") || student.includes(";") ? student.split(/[,;]/).filter(Boolean) : null);
      if (
        listA &&
        listS &&
        listA.length === listS.length &&
        listA.length > 0 &&
        listA.every((p) => listS.some((q) => isSameEndpointOrValue(q, p))) &&
        listS.every((q) => listA.some((p) => isSameEndpointOrValue(q, p)))
      ) {
        return true;
      }
    }
  }
  return false;
}
