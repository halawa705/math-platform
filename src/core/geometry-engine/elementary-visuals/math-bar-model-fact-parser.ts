/**
 * @file math-bar-model-fact-parser.ts
 * @description محلل حقائق النموذج الشريطي (الكل + جزءان) من النص العربي بالبيانات الصريحة دون قوالب جامدة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 80 سطراً).
 */

import { toWesternNumeralsSSOT } from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_BAR_MODEL_FACT_PARSER = "math_bar_model_fact_parser" as const;

export type MathBarModelCell =
  | { readonly kind: "number"; readonly value: string; readonly unit?: string }
  | { readonly kind: "symbol"; readonly symbol: string; readonly unit?: string }
  | { readonly kind: "question"; readonly unit?: string }
  | { readonly kind: "blank"; readonly unit?: string };

export interface MathBarModelFacts {
  readonly whole: MathBarModelCell;
  readonly parts: readonly [MathBarModelCell, MathBarModelCell];
}

const KNOWN_UNITS: readonly string[] = [
  "كم", "م", "سم", "مم", "طن", "طنًا", "طنا", "كجم", "جم", "لتر", "لترات", "لترًا", "لترا", "ملل", "ساعة", "ساعات", "دقيقة", "دقائق", "ثانية", "يوم", "أيام", "جنيه", "قرش",
];

function parseCell(raw: string): MathBarModelCell | null {
  const text = toWesternNumeralsSSOT(raw).replace(/\s+/g, " ").trim();
  if (!text) return null;
  const words = text.split(" ");
  let unit: string | undefined;
  if (words.length > 1 && KNOWN_UNITS.includes(words[words.length - 1])) unit = words.pop();
  else if (words.length === 1 && KNOWN_UNITS.includes(words[0])) return { kind: "blank", unit: words[0] };
  const body = words.join("").replace(/,/g, "");
  if (/^\d+(?:\.\d+)?$/.test(body)) return { kind: "number", value: words.join("").replace(/\s/g, ""), unit };
  if (/^[؟?]$/.test(body)) return { kind: "question", unit };
  if (/^[.…·]+$/.test(body)) return { kind: "blank", unit };
  if (/^[A-Za-z\u0621-\u064A]$/.test(body)) return { kind: "symbol", symbol: body, unit };
  return null;
}

function grabAfterLabel(text: string, labelPattern: string): string | null {
  const m = text.match(new RegExp(`${labelPattern}\\s*[:=]\\s*([^؛;\\n\\]]+)`));
  return m ? m[1].trim() : null;
}

function isArithmeticallyConsistent(whole: MathBarModelCell, a: MathBarModelCell, b: MathBarModelCell): boolean {
  if (whole.kind !== "number" || a.kind !== "number" || b.kind !== "number") return true;
  if (whole.unit !== a.unit || a.unit !== b.unit) return true;
  const n = (c: { value: string }): number => parseFloat(c.value.replace(/,/g, ""));
  return Math.abs(n(whole) - (n(a) + n(b))) < 1e-9;
}

export function parseMathBarModelFacts(description: string): MathBarModelFacts | null {
  const norm = toWesternNumeralsSSOT(description || "")
    .replace(/\\+\(|\\+\)|[`$]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!/(?:ال)?نموذج\s*(?:ال)?شريطي/i.test(norm)) return null;

  let wholeRaw = grabAfterLabel(norm, "الكل");
  let firstRaw = grabAfterLabel(norm, "الجزء\\s*الأول");
  let secondRaw = grabAfterLabel(norm, "الجزء\\s*الثاني");
  if (!firstRaw || !secondRaw) {
    const both = grabAfterLabel(norm, "الجزءان");
    const pair = both?.split(/\s+و\s*/);
    if (pair && pair.length === 2) [firstRaw, secondRaw] = pair;
  }

  // استخراج طبيعي من النثر العربي (مستطيل علوي كلي / مستطيلين سفليين / أحدهما ... والآخر)
  if (!wholeRaw) {
    const wholeMatch = norm.match(
      /(?:المستطيل\s*العلوي|مستطيل\s*علوي(?:\s*كلي)?|الكل(?:\s*في\s*الأعلى)?)\s*(?:\(الكل\))?[^،.؛\n]{0,45}?(?:المتغير|العدد|القيمة|يساوي|به|على)\s*[:=]?\s*([0-9,]+(?:\.\d+)?|[A-Za-z]|؟|\?)/i
    );
    if (wholeMatch?.[1]) wholeRaw = wholeMatch[1].trim();
  }

  if (!firstRaw || !secondRaw) {
    const pairMatch = norm.match(
      /(?:القيمتان|الجزءان|العددان|الجزأين)[^:،.\n]{0,20}[:=]\s*([0-9,]+(?:\.\d+)?|[A-Za-z]|؟|\?)\s+و\s+([0-9,]+(?:\.\d+)?|[A-Za-z]|؟|\?)/i
    );
    if (pairMatch?.[1] && pairMatch?.[2]) {
      firstRaw = pairMatch[1].trim();
      secondRaw = pairMatch[2].trim();
    } else {
      const splitPartsMatch = norm.match(
        /(?:أحدهما|أحد\s*الجزأين)[^،.؛\n]{0,35}?(?:المتغير|العدد|القيمة|على|به|يساوي|بالأسفل)?\s*[:=]?\s*([0-9,]+(?:\.\d+)?|[A-Za-z]|؟|\?)[\s\S]{0,40}?(?:والآخر|الآخر)[^،.؛\n]{0,30}?(?:المتغير|العدد|القيمة|على|به|يساوي)?\s*[:=]?\s*([0-9,]+(?:\.\d+)?|[A-Za-z]|؟|\?)/i
      );
      if (splitPartsMatch?.[1] && splitPartsMatch?.[2]) {
        firstRaw = splitPartsMatch[1].trim();
        secondRaw = splitPartsMatch[2].trim();
      }
    }
  }

  if (!wholeRaw || !firstRaw || !secondRaw) return null;
  const whole = parseCell(wholeRaw);
  const first = parseCell(firstRaw);
  const second = parseCell(secondRaw);
  if (!whole || !first || !second) return null;
  if (!isArithmeticallyConsistent(whole, first, second)) return null;
  return { whole, parts: [first, second] };
}
