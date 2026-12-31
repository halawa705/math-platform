/**
 * @file short-answer-matcher.ts
 * @description يطبّع إجابة الطالب النصية الرياضية ويقارنها بدقة رياضية عالية:
 * الكسور والأعداد المختلطة، الجذور التربيعية والتكعيبية، الأسس، النسب المئوية، الفترات المفتوحة والمغلقة مع اللانهاية،
 * الأزواج المرتبة (منفردة أو داخل أقواس مجموعة `{}` أو عدة نقاط)، المجموعات غير المرتبة، ±، والمجموعة الخالية ∅.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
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

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceLatexFractionsAndRoots(src: string): string {
  let s = src;
  for (let i = 0; i < 6; i++) {
    s = s.replace(/(\d+)\s*\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1+(($2)/($3)))");
    s = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "(($1)/($2))");
    s = s.replace(/\\sqrt\s*\[\s*3\s*\]\s*\{([^{}]*)\}/g, "cbrt($1)");
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, "sqrt($1)");
    s = s.replace(/\^\s*\{([^{}]+)\}/g, "^($1)");
  }
  return s;
}

function stripStandaloneUnitWords(input: string): string {
  let s = input;
  for (const u of UNIT_WORDS) {
    if (u === "°") {
      s = s.split(u).join("");
      continue;
    }
    const re = new RegExp(`(?<![\\u0621-\\u064A])${escapeRegExp(u)}(?![\\u0621-\\u064A])`, "g");
    s = s.replace(re, "");
  }
  return s;
}

function normalizeMathAnswerText(raw: string): string {
  let s = digitsToWestern(String(raw ?? ""));
  s = s.replace(/\\text\s*\{([^{}]*)\}/g, "$1").replace(/\\mathrm\s*\{([^{}]*)\}/g, "$1");
  s = s.replace(/\\left|\\right|\\,|\\;|\\!/g, "");
  s = s.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, "($1+($2)/($3))");
  s = replaceLatexFractionsAndRoots(s);
  s = s.replace(/\$/g, "").replace(/\\cdot|\\times|×|·/g, "*").replace(/÷/g, "/").replace(/[−–—]/g, "-");
  s = s.replace(/∛\s*\(([^()]*)\)/g, "cbrt($1)").replace(/∛\s*(-?\d+(?:\.\d+)?)/g, "cbrt($1)");
  s = s.replace(/√\s*\(([^()]*)\)/g, "sqrt($1)").replace(/√\s*(\d+(?:\.\d+)?)/g, "sqrt($1)");
  s = stripStandaloneUnitWords(s);
  s = s.replace(/٪/g, "%").replace(/\\?%/g, "%");
  s = s.replace(/(-?\d+(?:\.\d+)?)%/g, "(($1)/100)");
  s = s.replace(/²/g, "^2").replace(/³/g, "^3").replace(/٫/g, ".").replace(/،/g, ",");
  s = s.replace(/\\pi|π|ط(?![ء-ي])/g, "pi");
  s = s.replace(/\\infty|∞|مالانهاية|ما\s*لا\s*نهاية/g, "inf");
  s = s.replace(/\\pm|±/g, "±");
  s = s.replace(/\\emptyset|\\varnothing|\\phi|∅|Ø|فاي/g, "__EMPTY_SET__");
  s = s.replace(/(?<=\S)\s+و\s+(?=\S)/g, ",");
  s = s.replace(/\\\{/g, "{").replace(/\\\}/g, "}").replace(/\s+/g, "");
  s = s.replace(/^(?:م\.?ح\.?|مجموعةالحل|[a-zA-Z]|[\u0621-\u064A])=/, "");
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

function splitTopLevelComma(inner: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === "(" || ch === "[" || ch === "{") depth += 1;
    else if (ch === ")" || ch === "]" || ch === "}") depth = Math.max(0, depth - 1);
    else if ((ch === "," || ch === ";") && depth === 0) {
      const piece = inner.slice(start, i).trim();
      if (piece) parts.push(piece);
      start = i + 1;
    }
  }
  const tail = inner.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

interface ParsedInterval {
  readonly leftClosed: boolean;
  readonly rightClosed: boolean;
  readonly low: string;
  readonly high: string;
}

function parseIntervalOrOrderedPair(s: string): ParsedInterval | null {
  const m = s.match(/^([\[\]\(\)])([^,{}]+),([^,{}]+)([\[\]\(\)])$/);
  if (!m) return null;
  const [, lb, low, high, rb] = m;
  return {
    leftClosed: lb === "[",
    rightClosed: rb === "]",
    low,
    high,
  };
}

function isSameAtomOrPair(a: string, b: string): boolean {
  if (isSameEndpointOrValue(a, b)) return true;
  const pA = parseIntervalOrOrderedPair(a);
  const pB = parseIntervalOrOrderedPair(b);
  if (!pA || !pB) return false;
  return (
    pA.leftClosed === pB.leftClosed &&
    pA.rightClosed === pB.rightClosed &&
    isSameEndpointOrValue(pA.low, pB.low) &&
    isSameEndpointOrValue(pA.high, pB.high)
  );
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
  return splitTopLevelComma(inner);
}

export function isStudentShortAnswerCorrect(studentRaw: string, acceptedRaw: readonly string[]): boolean {
  const student = normalizeMathAnswerText(studentRaw);
  if (!student) return false;

  for (const acc of acceptedRaw) {
    const a = normalizeMathAnswerText(acc);
    if (!a) continue;
    if (isSameEndpointOrValue(student, a)) return true;

    const setA = parseSetItems(a);
    const setS = parseSetItems(student);

    // السماح بمطابقة {(2,3)} مع (2,3) في حلول المعادلات الآنية
    const singleUnwrapA = setA && setA.length === 1 ? setA[0] : a;
    const singleUnwrapS = setS && setS.length === 1 ? setS[0] : student;
    const intA = parseIntervalOrOrderedPair(singleUnwrapA);
    const intS = parseIntervalOrOrderedPair(singleUnwrapS);
    if (intA && intS && isSameAtomOrPair(singleUnwrapS, singleUnwrapA)) {
      return true;
    }
    if ((intA && !setA) || (intS && !setS)) {
      continue;
    }

    if (setA || setS) {
      const listA = setA ?? (splitTopLevelComma(a).length > 1 ? splitTopLevelComma(a) : null);
      const listS = setS ?? (splitTopLevelComma(student).length > 1 ? splitTopLevelComma(student) : null);
      if (
        listA &&
        listS &&
        listA.length === listS.length &&
        listA.length > 0 &&
        listA.every((p) => listS.some((q) => isSameAtomOrPair(q, p))) &&
        listS.every((q) => listA.some((p) => isSameAtomOrPair(q, p)))
      ) {
        return true;
      }
    }
  }
  return false;
}
