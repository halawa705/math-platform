/**
 * @file student-cross-script-name-normalizer.ts
 * @description تطبيع الأسماء العربية والإنجليزية صوتياً (Cross-Script Phonetic Skeleton) لمنع التحايل عند فحص التكرار.
 * متطابق مع `StudentCrossScriptNameNormalizer` في تطبيقات `academy_nexus`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

const EASTERN_DIGITS_MAP: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};

const COMPOUND_PREFIXES: ReadonlyArray<readonly [string, string]> = [
  ["عبد ", "عبد"], ["ابو ", "ابو"], ["ابن ", "ابن"], ["بنت ", "بنت"],
  ["نور الدين", "نورالدين"], ["سيف الدين", "سيفالدين"],
  ["علاء الدين", "علاءالدين"], ["صلاح الدين", "صلاحالدين"],
  ["شمس الدين", "شمسالدين"], ["تقي الدين", "تقيالدين"],
  ["بدر الدين", "بدرالدين"], ["حسام الدين", "حسامالدين"],
  ["زين الدين", "زينالدين"],
];

const ARABIC_TO_LATIN_CHAR: Record<string, string> = {
  "ا": "a", "ع": "a", "ب": "b", "ت": "t", "ط": "t", "ة": "t",
  "ث": "s", "س": "s", "ص": "s", "ج": "g", "ح": "h", "ه": "h",
  "خ": "kh", "د": "d", "ض": "d", "ذ": "z", "ز": "z", "ظ": "z",
  "ر": "r", "ش": "sh", "غ": "gh", "ف": "f", "ق": "k", "ك": "k",
  "ل": "l", "م": "m", "ن": "n", "و": "w", "ي": "y",
};

export function normalizeEgyptianPhoneStrict(raw: string | null | undefined): string {
  if (!raw) return "";
  let digits = raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (d) => EASTERN_DIGITS_MAP[d] ?? d)
    .replace(/[^0-9]/g, "");
  if (digits.startsWith("0020")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("20") && digits.length === 12) digits = `0${digits.slice(2)}`;
  else if (digits.length === 10 && /^1[0125]/.test(digits)) digits = `0${digits}`;
  return digits;
}

export function isValidEgyptianMobileNumber(raw: string | null | undefined): boolean {
  return /^01[0125][0-9]{8}$/.test(normalizeEgyptianPhoneStrict(raw));
}

export function normalizeDeepArabicName(raw: string): string {
  let out = raw
    .trim()
    .toLowerCase()
    .replace(/[٠-٩۰-۹]/g, (d) => EASTERN_DIGITS_MAP[d] ?? d)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ک/g, "ك")
    .replace(/ی/g, "ي")
    .replace(/ء/g, "")
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [from, to] of COMPOUND_PREFIXES) {
    out = out.split(from).join(to);
  }
  return out.replace(/\s+/g, " ").trim();
}

function tokenToPhoneticSkeleton(token: string): string {
  let s = "";
  for (const ch of token) s += ARABIC_TO_LATIN_CHAR[ch] ?? ch;
  s = s
    .toLowerCase()
    .replace(/ph/g, "f")
    .replace(/ck/g, "k")
    .replace(/th/g, "s")
    .replace(/oo|ou/g, "w")
    .replace(/ee|ie|ei/g, "y")
    .replace(/q|c/g, "k")
    .replace(/j/g, "g")
    .replace(/p/g, "b")
    .replace(/v/g, "f")
    .replace(/[uo]/g, "w")
    .replace(/i/g, "y");
  if (s.startsWith("abd") && s.length > 5) {
    s = s.replace(/^abd[ae]l/, "abdl");
  }
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (i > 0 && (ch === "a" || ch === "e")) continue;
    if (i > 0 && i === s.length - 1 && ch === "h") continue;
    if (i > 0 && (ch === "w" || ch === "y") && i < s.length - 1) {
      const prev = s[i - 1];
      if (prev !== "a" && prev !== "e") continue;
    }
    out += ch;
  }
  let dedup = "";
  let prev = "";
  for (const ch of out) {
    if (ch === prev) continue;
    dedup += ch;
    prev = ch;
  }
  return dedup;
}

export function toCrossScriptPhoneticSkeleton(raw: string): string {
  const norm = normalizeDeepArabicName(raw);
  if (!norm) return "";
  return norm.split(" ").filter(Boolean).map(tokenToPhoneticSkeleton).filter(Boolean).join(" ");
}

function levenshteinSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1).fill(0);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return Math.max(0, Math.min(1, 1 - prev[b.length] / Math.max(a.length, b.length)));
}

function isTokenSubsetMatch(a: string, b: string): boolean {
  const ta = a.split(" ").filter(Boolean);
  const tb = b.split(" ").filter(Boolean);
  if (ta.length < 2 || tb.length < 2) return false;
  const shorter = ta.length <= tb.length ? ta : tb;
  const longer = ta.length <= tb.length ? tb : ta;
  if (levenshteinSimilarity(shorter[0], longer[0]) < 0.78) return false;
  return shorter.every((st) => longer.some((lt) => levenshteinSimilarity(st, lt) >= 0.8));
}

export interface CrossScriptSimilarity {
  readonly fullSim: number;
  readonly firstTokenSim: number;
  readonly isCrossScriptMatch: boolean;
  readonly isTokenSubset: boolean;
}

export function computeCrossScriptNameSimilarity(
  rawA: string,
  rawB: string
): CrossScriptSimilarity {
  const arA = normalizeDeepArabicName(rawA);
  const arB = normalizeDeepArabicName(rawB);
  const skA = toCrossScriptPhoneticSkeleton(rawA);
  const skB = toCrossScriptPhoneticSkeleton(rawB);
  const directFull = levenshteinSimilarity(arA, arB);
  const directFirst = levenshteinSimilarity(arA.split(" ")[0] ?? "", arB.split(" ")[0] ?? "");
  const skFull = levenshteinSimilarity(skA, skB);
  const skFirst = levenshteinSimilarity(skA.split(" ")[0] ?? "", skB.split(" ")[0] ?? "");
  const useSk = skFull >= directFull;
  const isCrossScript =
    (/[\u0600-\u06FF]/.test(rawA) && /[a-zA-Z]/.test(rawB)) ||
    (/[a-zA-Z]/.test(rawA) && /[\u0600-\u06FF]/.test(rawB));
  return {
    fullSim: Math.max(directFull, skFull),
    firstTokenSim: useSk ? Math.max(directFirst, skFirst) : directFirst,
    isCrossScriptMatch: isCrossScript && skFull >= 0.72,
    isTokenSubset: isTokenSubsetMatch(arA, arB) || isTokenSubsetMatch(skA, skB),
  };
}
