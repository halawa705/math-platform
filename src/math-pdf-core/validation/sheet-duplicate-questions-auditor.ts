/**
 * @file sheet-duplicate-questions-auditor.ts
 * @description كاشف ذري مستقل للأسئلة المكررة داخل الورقة الواحدة (وخاصة بين قسمي «اختر» و«المقالي»):
 * يطبّع الصياغة الرياضية والعربية ويقيس تطابق البصمة الرياضية (المعادلات والأرقام والرموز) وتشابه الكلمات
 * لاكتشاف التكرار الحقيقي بدقة عالية دون إنذارات كاذبة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 160 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "../pdf-layout-engine/printable-exam-forms-model";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_SHEET_DUPLICATE_QUESTIONS_AUDITOR =
  "sheet_duplicate_questions_auditor" as const;

const BOILERPLATE_WORDS = new Set<string>([
  "في",
  "من",
  "على",
  "إلى",
  "عن",
  "مع",
  "أو",
  "و",
  "ثم",
  "إذا",
  "كان",
  "كانت",
  "فما",
  "ما",
  "قيمة",
  "أوجد",
  "احسب",
  "أثبت",
  "برهن",
  "أن",
  "الشكل",
  "المقابل",
  "المجاور",
  "الموضح",
  "حيث",
  "بحيث",
  "وكان",
  "وكانت",
  "يساوي",
  "تساوي",
  "سم",
  "م",
  "مم",
  "وحدة",
  "طول",
  "مربعة",
  "قياس",
  "مجموعة",
  "حل",
  "أبسط",
  "صورة",
  "الدالة",
  "المعادلة",
  "المقدار",
  "العددية",
  "للدالة",
  "للشكل",
  "المثلث",
  "التي",
  "الذي",
  "كل",
  "مما",
  "يأتي",
  "بين",
  "على",
  "الترتيب",
]);

function normalizeTextForDup(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/\(\s*(?:[1-9]|أولاً|ثانياً|ثالثاً|رابعاً|خامساً)\s*\)/g, " ")
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, " ")
    .replace(/\\(?:overline|overleftrightarrow|overrightarrow|text|mathrm|mathbb)\{?([^{}]*)\}?/g, "$1")
    .replace(/\\(?:triangle|Delta)/g, "△")
    .replace(/\\angle/g, "∠")
    .replace(/\\parallel/g, "//")
    .replace(/\\perp/g, "⊥")
    .replace(/\\cap/g, "∩")
    .replace(/\\in/g, "∈")
    .replace(/\\sim/g, "~")
    .replace(/\\div/g, "÷")
    .replace(/\\times/g, "×")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
    .replace(/[{}()،,;:.؟?!]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function extractMathSignatureTokens(norm: string): {
  readonly mathTokens: Set<string>;
  readonly wordTokens: Set<string>;
  readonly equations: Set<string>;
} {
  const mathTokens = new Set<string>();
  const wordTokens = new Set<string>();
  const equations = new Set<string>();

  // Extract compact equation-like spans (contains = or / or ^ or // or ∩)
  const rawCompact = norm.replace(/\s+/g, "");
  for (const m of norm.matchAll(/[a-z0-9△∠∩∈⊥~/^+\-×÷=]{4,}/g)) {
    const t = m[0].replace(/^=|=$/g, "");
    if (t.length >= 4 && /\d|[=^/×÷∩∈~]/.test(t)) {
      equations.add(t);
    }
  }
  if (rawCompact.length >= 12) {
    // Capture algebraic fractions like (x^3-x^2-6x)/(x^3-9x)
    for (const m of norm.matchAll(/\b\w+\s*=\s*[^،,؛.]{4,35}/g)) {
      equations.add(m[0].replace(/\s+/g, ""));
    }
  }

  for (const tok of norm.split(" ")) {
    if (!tok) continue;
    if (/[a-z0-9△∠∩∈⊥~/^×÷=]/.test(tok)) {
      if (tok.length >= 2 || /\d/.test(tok)) mathTokens.add(tok);
    } else if (tok.length >= 2 && !BOILERPLATE_WORDS.has(tok)) {
      wordTokens.add(tok);
    }
  }

  return { mathTokens, wordTokens, equations };
}

function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const item of a) if (b.has(item)) inter++;
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

function formatOriginLabel(q: PrintableMathQuestionItem, idx: number): string {
  if (/^rev-mcq-/i.test(q.id || "")) {
    const n = (q.id || "").match(/(\d+)$/)?.[1] ?? String(idx + 1);
    return `اختياري #${n}`;
  }
  if (/^rev-essay-/i.test(q.id || "")) {
    const n = (q.id || "").match(/(\d+)$/)?.[1] ?? String(idx + 1);
    return `مقالي #${n}`;
  }
  return q.kind === "mcq" ? `اختياري #${idx + 1}` : `سؤال #${idx + 1}`;
}

export function detectSheetDuplicateQuestions(
  questions: readonly PrintableMathQuestionItem[]
): Map<string, string> {
  const duplicates = new Map<string, string>();
  const signatures = questions.map((q, idx) => {
    const norm = normalizeTextForDup(q.promptAr || "");
    return { q, idx, norm, sig: extractMathSignatureTokens(norm) };
  });

  for (let i = 1; i < signatures.length; i++) {
    const cur = signatures[i];
    if (cur.norm.length < 10) continue;
    for (let j = 0; j < i; j++) {
      const prev = signatures[j];
      if (prev.norm.length < 10) continue;

      const sharedLongEq = Array.from(cur.sig.equations).some(
        (eq) => eq.length >= 10 && prev.sig.equations.has(eq)
      );
      const mathJac = jaccard(cur.sig.mathTokens, prev.sig.mathTokens);
      const wordJac = jaccard(cur.sig.wordTokens, prev.sig.wordTokens);
      const allCur = new Set([...cur.sig.mathTokens, ...cur.sig.wordTokens]);
      const allPrev = new Set([...prev.sig.mathTokens, ...prev.sig.wordTokens]);
      const fullJac = jaccard(allCur, allPrev);

      const distinctiveMathCount = Array.from(cur.sig.mathTokens).filter(
        (t) => t.length >= 2 || /[^\d]/.test(t)
      ).length;
      const isStrongMathDup =
        sharedLongEq ||
        (cur.sig.mathTokens.size >= 4 &&
          prev.sig.mathTokens.size >= 4 &&
          mathJac >= 0.78 &&
          (distinctiveMathCount >= 2 || wordJac >= 0.35));
      const isStrongTextDup = allCur.size >= 4 && allPrev.size >= 4 && fullJac >= 0.72;
      const isCombinedDup =
        cur.sig.mathTokens.size >= 3 &&
        prev.sig.mathTokens.size >= 3 &&
        mathJac >= 0.65 &&
        wordJac >= 0.5;

      if (isStrongMathDup || isStrongTextDup || isCombinedDup) {
        const origin = formatOriginLabel(prev.q, prev.idx);
        duplicates.set(
          cur.q.id,
          `تكرار سؤال: هذا السؤال مكرر من (${origin}) — يُفضّل استبداله بفكرة جديدة غير مكررة.`
        );
        break;
      }
    }
  }

  return duplicates;
}

function extractNumericTokens(norm: string): Set<string> {
  const nums = new Set<string>();
  for (const m of norm.matchAll(/\d+(?:\.\d+)?/g)) {
    nums.add(m[0]);
  }
  return nums;
}

export function detectCrossFormDuplicateQuestions(
  forms: readonly PrintableExamFormGroup[]
): Map<string, string> {
  const duplicates = new Map<string, string>();
  if (forms.length < 2) return duplicates;

  const entries = forms.flatMap((form, formIdx) =>
    form.questions.map((q, qIdx) => {
      const norm = normalizeTextForDup(q.promptAr || "");
      return {
        formIdx,
        formTitleAr: form.formTitleAr || `النموذج ${formIdx + 1}`,
        qIdx,
        q,
        norm,
        sig: extractMathSignatureTokens(norm),
        nums: extractNumericTokens(norm),
      };
    })
  );

  for (let i = 0; i < entries.length; i++) {
    const cur = entries[i];
    if (cur.norm.length < 10) continue;
    const allCur = new Set([...cur.sig.mathTokens, ...cur.sig.wordTokens]);

    for (let j = 0; j < i; j++) {
      const prev = entries[j];
      if (prev.formIdx === cur.formIdx || prev.norm.length < 10) continue;

      const sharedLongEq = Array.from(cur.sig.equations).some(
        (eq) => eq.length >= 10 && prev.sig.equations.has(eq)
      );
      const mathJac = jaccard(cur.sig.mathTokens, prev.sig.mathTokens);
      const allPrev = new Set([...prev.sig.mathTokens, ...prev.sig.wordTokens]);
      const fullJac = jaccard(allCur, allPrev);

      let isDup = false;
      if (cur.nums.size >= 1 && prev.nums.size >= 1) {
        const numJac = jaccard(cur.nums, prev.nums);
        isDup = numJac >= 0.85 && (sharedLongEq || mathJac >= 0.78 || fullJac >= 0.75);
      } else if (cur.nums.size === 0 && prev.nums.size === 0) {
        isDup = allCur.size >= 4 && allPrev.size >= 4 && fullJac >= 0.8;
      }

      if (isDup) {
        duplicates.set(
          `${cur.formIdx}::${cur.q.id}`,
          `تكرار عبر النماذج: هذا السؤال مكرر بنفس أرقامه من (${prev.formTitleAr} — سؤال #${prev.qIdx + 1}) — يُفضّل تغيير أرقامه أو استبداله بفكرة جديدة.`
        );
        break;
      }
    }
  }

  return duplicates;
}
