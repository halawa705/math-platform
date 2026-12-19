/**
 * @file mcq-compound-choice-display-formatter.ts
 * @description تنسيق ذري للاختيارات المركّبة («على الترتيب») التي تجمع بين مجموعة `{...}` أو فترة أو زوج مرتب
 * وقيمة أخرى تفصل بينهما فاصلة عربية صغيرة، لمنع ظهور الرقم وكأنه خارج القوس أو تابع للاختيار المجاور في RTL.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 55 سطراً).
 */

export const MODULE_ID_MCQ_COMPOUND_CHOICE_DISPLAY_FORMATTER =
  "mcq_compound_choice_display_formatter" as const;

const INTER_MATH_COMMA_RE = /(\\\)|\$)\s*[،,]\s*(?=\\\(|\\\[|\$)/g;
const SET_INTERVAL_OR_PAIR_RE =
  /\\\{|\\\}|\{|\}|\\emptyset|\\varnothing|∅|\\lbrack|\\rbrack|\([^()]+[,،][^()]+\)/;

export function isCompoundMultiPartMcqChoice(rawChoice: string): boolean {
  if (!rawChoice) return false;
  if (!SET_INTERVAL_OR_PAIR_RE.test(rawChoice)) return false;
  INTER_MATH_COMMA_RE.lastIndex = 0;
  return INTER_MATH_COMMA_RE.test(rawChoice);
}

export function formatCompoundMcqChoiceForDisplay(rawChoice: string): string {
  if (!isCompoundMultiPartMcqChoice(rawChoice)) return rawChoice;
  INTER_MATH_COMMA_RE.lastIndex = 0;
  return rawChoice.replace(INTER_MATH_COMMA_RE, "$1 ؛ ");
}
