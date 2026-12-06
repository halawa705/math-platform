/**
 * @file math-unit-quantity-binder.ts
 * @description المرحلة 8: قاعدة واحدة صارمة لوحدات القياس: **الوحدة بعد العدد دائماً**، ملتصقة به بمسافة غير قابلة للكسر
 * (`$20$ + NBSP + سم²`)، فلا تنفصل ولا تنقلب في RTL. يعالج:
 * وحدة داخل الرياضيات في آخرها، `سم$^2$` المنفصلة، الوحدة قبل العدد، الوحدات الإنجليزية، والعدد العادي مع وحدته.
 */

import {
  ARABIC_SWAPPABLE_UNIT_ALTERNATION_SRC,
  ARABIC_UNIT_ALTERNATION_SRC,
  ENGLISH_UNIT_KEY_TO_ARABIC,
  NOT_FOLLOWED_BY_ARABIC_LETTER_SRC,
  NOT_PRECEDED_BY_ARABIC_LETTER_SRC,
  SUPERSCRIPT_DIGIT_TO_UNICODE,
} from "../ssot/arabic-measurement-units-ssot";
import { replaceOutsideMath, splitDollarSegments } from "./math-dollar-segment-utils";

export const MODULE_ID_MATH_UNIT_QUANTITY_BINDER = "math_unit_quantity_binder" as const;

export const NON_BREAKING_SPACE = "\u00A0";

const UNIT = `(${ARABIC_UNIT_ALTERNATION_SRC})${NOT_FOLLOWED_BY_ARABIC_LETTER_SRC}`;
const SWAP_UNIT = `${NOT_PRECEDED_BY_ARABIC_LETTER_SRC}(${ARABIC_SWAPPABLE_UNIT_ALTERNATION_SRC})${NOT_FOLLOWED_BY_ARABIC_LETTER_SRC}`;
const PLAIN_NUMBER = "(\\d+(?:\\.\\d+)?|[٠-٩]+(?:\\.[٠-٩]+)?)";
const ENGLISH_UNIT_AFTER_DIGIT =
  /([0-9٠-٩])\s*(cm\s*(?:\^\s*\{?[23]\}?|[²³])?|mm|km|kg|gm|ml|m\s*(?:\^\s*\{?[23]\}?|[²³])|m\s*\/\s*s\s*(?:\^\s*\{?2\}?|²)?)(?![A-Za-z])/g;
const ENGLISH_UNIT_LOWER_AFTER_PLACEHOLDER =
  /(\\dots|\\ldots|\.\.\.)\s*(cm\s*(?:\^\s*\{?[23]\}?|[²³])?|mm|km|kg|gm|ml|m\s*(?:\^\s*\{?[23]\}?|[²³])|m\s*\/\s*s\s*(?:\^\s*\{?2\}?|²)?)(?![A-Za-z])/g;
const ENGLISH_TEXT_WRAPPED_UNIT =
  /(\$|\\dots|\\ldots|\.\.\.|[0-9٠-٩])\s*\\(?:text|mathrm)\{\s*(cm[²³23]?|mm|km|kg|gm|g|ml|l|L|m[²³23]?)\s*\}/g;
const ENGLISH_STANDALONE_METER =
  /([0-9٠-٩]|\\dots|\\ldots|\.\.\.)[ \t]+(m)(?=(?:[\s=،,.:;!?)\]$]|$))(?!\s*\()/g;
const LEADING_ENGLISH_UNIT_AFTER_MATH_DOLLAR =
  /^\s*(cm\s*(?:\^\s*\{?[23]\}?|[²³])?|mm|km|kg|gm|ml|m\s*(?:\^\s*\{?[23]\}?|[²³])|m\s*\/\s*s\s*(?:\^\s*\{?2\}?|²)?|m(?=(?:[\s=،,.:;!?)\]$]|$))(?!\s*\())(?![A-Za-z])/g;
const ENDS_LIKE_A_NUMBER = /(?:[0-9٠-٩}\)]|\\dots|\\ldots|\.\.\.)\s*$/;

const ENGLISH_TEMP_MATH_RE =
  /\^\s*(?:\{\s*\\circ\s*\}|\\circ)\s*(?:\\(?:text|mathrm)\{\s*([CF])\s*\}|([CF])(?![A-Za-z]))|°\s*([CF])(?![A-Za-z])/g;
const ENGLISH_TEMP_PROSE_RE = /(\d+(?:\.\d+)?|[٠-٩]+(?:\.[٠-٩]+)?)\s*(?:\^\s*\\circ\s*\\(?:text|mathrm)\{\s*([CF])\s*\}|°\s*([CF]))(?![A-Za-z])/g;

/** `cm^2` ← `سم²` وغيرها خارج المقاطع الرياضية فقط (لحماية المتغير الجبري `m` داخل `$...$`). */
export function convertEnglishUnitsToArabic(line: string): string {
  const toArabicUnit = (unit: string) => {
    const key = unit.replace(/\s/g, "").replace(/[\^{}]/g, "").toLowerCase();
    return ENGLISH_UNIT_KEY_TO_ARABIC[key] ?? unit;
  };
  const replaceUnit = (_m: string, lead: string, unit: string) => `${lead} ${toArabicUnit(unit)}`;
  const replaceTextWrapped = (_m: string, lead: string, unit: string) =>
    `${lead} \\text{${toArabicUnit(unit)}}`;
  const toArabicTempMath = (_m: string, c1?: string, c2?: string, c3?: string) =>
    `^\\circ\\text{${(c1 ?? c2 ?? c3) === "F" ? "ف" : "م"}}`;
  const toArabicTempProse = (_m: string, num: string, c1?: string, c2?: string) =>
    `${num}°${(c1 ?? c2) === "F" ? "ف" : "م"}`;

  const segs = splitDollarSegments(line);
  return segs
    .map((seg, i) => {
      if (i % 2 === 1) {
        return seg
          .replace(ENGLISH_TEXT_WRAPPED_UNIT, replaceTextWrapped)
          .replace(ENGLISH_TEMP_MATH_RE, toArabicTempMath);
      }
      let prose = seg;
      if (i > 0 && ENDS_LIKE_A_NUMBER.test(segs[i - 1].slice(1, -1))) {
        prose = prose.replace(
          LEADING_ENGLISH_UNIT_AFTER_MATH_DOLLAR,
          (_m, unit: string) => ` ${toArabicUnit(unit)}`
        );
      }
      return prose
        .replace(ENGLISH_TEXT_WRAPPED_UNIT, replaceTextWrapped)
        .replace(ENGLISH_TEMP_PROSE_RE, toArabicTempProse)
        .replace(ENGLISH_UNIT_AFTER_DIGIT, replaceUnit)
        .replace(ENGLISH_UNIT_LOWER_AFTER_PLACEHOLDER, replaceUnit)
        .replace(ENGLISH_STANDALONE_METER, (_m, lead: string) => `${lead} م`);
    })
    .join("");
}

export function bindMeasurementUnits(line: string): string {
  const segs = splitDollarSegments(line);
  const endsWithUnit = new RegExp(`${UNIT}\\s*$`);

  // 1) `سم` + `$^2$`  ←  `سم²`
  for (let i = 1; i < segs.length - 1; i += 2) {
    const power = segs[i].slice(1, -1).match(/^\s*\^\s*\{?([23])\}?\s*$/);
    const prev = segs[i - 1];
    if (power && i >= 2 && endsWithUnit.test(prev)) {
      segs[i - 1] = prev.replace(endsWithUnit, (_m, unit: string) => `${unit}${SUPERSCRIPT_DIGIT_TO_UNICODE[power[1]]}`);
      segs[i] = "";
    }
  }

  // 2) وحدة محبوسة في آخر الرياضيات، 3) رياضيات يتبعها نص يبدأ بوحدة
  const insideTail = new RegExp(`^(.*(?:[0-9٠-٩}\\)]|\\\\dots|\\\\ldots|\\.\\.\\.))\\s*\\\\text\\{\\s*${UNIT}\\s*\\}$`);
  const startsWithUnit = new RegExp(`^[ ${NON_BREAKING_SPACE}]*${UNIT}`);
  for (let i = 1; i < segs.length; i += 2) {
    if (!segs[i]) continue;
    let inner = segs[i].slice(1, -1);
    const tail = inner.match(insideTail);
    const isDegreeCelsiusTail = Boolean(
      tail &&
        tail[2] === "م" &&
        /(?:\^\s*\{\s*\\circ\s*\}|\^\s*\\circ|\\degree)\s*$/.test(tail[1])
    );
    if (tail && !isDegreeCelsiusTail) {
      inner = tail[1];
      segs[i + 1] = `${NON_BREAKING_SPACE}${tail[2]}${segs[i + 1] ?? ""}`;
    }
    const next = segs[i + 1] ?? "";
    if (ENDS_LIKE_A_NUMBER.test(inner) && startsWithUnit.test(next)) {
      segs[i + 1] = NON_BREAKING_SPACE + next.replace(/^[ \u00A0]+/, "");
    }
    segs[i] = `$${inner}$`;
  }

  let out = segs.join("");
  out = out.replace(new RegExp(`${NOT_PRECEDED_BY_ARABIC_LETTER_SRC}(${ARABIC_UNIT_ALTERNATION_SRC})\\^\\{?([23])\\}?`, "g"),
    (_m, unit: string, p: string) => `${unit}${SUPERSCRIPT_DIGIT_TO_UNICODE[p]}`);
  // 4) الوحدة قبل العدد ← بعده   5) العدد العادي + وحدته بمسافة غير قابلة للكسر
  out = replaceOutsideMath(out, new RegExp(`${SWAP_UNIT}\\s+${PLAIN_NUMBER}(?![\\d٠-٩.])`, "g"),
    (_m, unit: string, num: string) => `${num}${NON_BREAKING_SPACE}${unit}`);
  out = replaceOutsideMath(out, new RegExp(`(?<![\\w.])${PLAIN_NUMBER} +${UNIT}`, "g"),
    (_m, num: string, unit: string) => `${num}${NON_BREAKING_SPACE}${unit}`);
  return out;
}
