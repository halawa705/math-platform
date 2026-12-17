/**
 * @file notebooklm-stripped-roots-and-intervals-healer.ts
 * @description حارس الاستعادة والإنذار الذكي للجذور التكعيبية والفترات المغلقة المحذوفة أثناء النسخ من NotebookLM:
 * يعيد درجة الجذر التكعيبي في الجذور السالبة وسياقات المكعب واختيارات التحقق الحسابي، ويسترد الفترات
 * المغلقة المحذوفة من صيغ الطرح أو من خطوات الحل، ويرصد أي نقص غير قابل للاسترداد كتحذير غير مانع للطباعة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_NOTEBOOKLM_STRIPPED_ROOTS_AND_INTERVALS_HEALER =
  "notebooklm_stripped_roots_and_intervals_healer" as const;

const COMPLEX_CONTEXT_RE =
  /الأعداد\s+المركبة|العدد\s+التخيلي|تخيل[يية]|\\mathbb\{C\}|\bi\^2|ت\^2/i;
const CUBE_CONTEXT_RE =
  /(?:مكعب\s+حجمه|طول\s+حرف\s+المكعب|باستخدام\s+الجذر\s+التكعيبي)/i;
const SQUARE_CONTEXT_RE = /(?:مربع|الجذر\s+التربيعي)/i;
const NEGATIVE_SQRT_RE = /\\sqrt\s*\{\s*(-\s*[^{}]+)\s*\}/g;

function applyToItemTexts(
  item: PrintableMathQuestionItem,
  fn: (text: string, field: "prompt" | "choice" | "model" | "final" | "step") => string
): PrintableMathQuestionItem {
  const promptAr = fn(item.promptAr || "", "prompt");
  const mcqChoicesAr = item.mcqChoicesAr
    ? (item.mcqChoicesAr.map((c) => fn(c, "choice")) as unknown as readonly [string, string, string, string])
    : undefined;
  const modelAnswerAr = fn(item.modelAnswerAr || "", "model");
  const finalCanonicalAnswerAr =
    item.finalCanonicalAnswerAr !== undefined
      ? fn(item.finalCanonicalAnswerAr, "final")
      : undefined;
  const solutionStepsAr = item.solutionStepsAr
    ? item.solutionStepsAr.map((s) => fn(s, "step"))
    : undefined;

  return {
    ...item,
    promptAr,
    ...(mcqChoicesAr ? { mcqChoicesAr } : {}),
    modelAnswerAr,
    ...(finalCanonicalAnswerAr !== undefined ? { finalCanonicalAnswerAr } : {}),
    ...(solutionStepsAr ? { solutionStepsAr } : {}),
  };
}

function parseMcqNumericAnswer(rawChoice: string): number {
  const clean = toWesternNumeralsSSOT(rawChoice || "")
    .replace(/[$\\\s,،]/g, "")
    .trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(clean)) return Number.NaN;
  return Number(clean);
}

function verifyAndUpgradeMcqCubeRoots(
  item: PrintableMathQuestionItem
): PrintableMathQuestionItem {
  if (
    item.kind !== "mcq" ||
    !item.mcqChoicesAr ||
    item.correctMcqIndex === undefined ||
    /\\sqrt\s*\[3\]/.test(item.promptAr || "")
  ) {
    return item;
  }

  const ansNum = parseMcqNumericAnswer(item.mcqChoicesAr[item.correctMcqIndex] || "");
  if (!Number.isFinite(ansNum)) return item;
  const prompt = toWesternNumeralsSSOT(item.promptAr || "");

  // النمط أ: x\sqrt{a} = \sqrt{b} ± \sqrt{c}
  const patA = prompt.match(
    /[a-zA-Z]\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*=\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*([+-])\s*\\sqrt\s*\{\s*(\d+)\s*\}/
  );
  if (patA) {
    const a = Number(patA[1]), b = Number(patA[2]), op = patA[3], c = Number(patA[4]);
    const r1 = b / a, r2 = c / a;
    if (Number.isInteger(r1) && Number.isInteger(r2) && r1 > 0 && r2 > 0) {
      const c1 = Math.round(Math.cbrt(r1)), c2 = Math.round(Math.cbrt(r2));
      if (c1 ** 3 === r1 && c2 ** 3 === r2 && (op === "+" ? c1 + c2 : c1 - c2) === ansNum) {
        return { ...item, promptAr: item.promptAr.replace(/\\sqrt(?=\s*\{)/g, "\\sqrt[3]") };
      }
    }
  }

  // النمط ب: \frac{\sqrt{a} ± k\sqrt{b}}{\sqrt{b}}
  const patB = prompt.match(
    /\\frac\s*\{\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*([+-])\s*(\d*)\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*\}\s*\{\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*\}/
  );
  if (patB && patB[4] === patB[5]) {
    const a = Number(patB[1]), op = patB[2], k = patB[3] ? Number(patB[3]) : 1, b = Number(patB[4]);
    const r = a / b;
    if (Number.isInteger(r) && r > 0) {
      const c = Math.round(Math.cbrt(r));
      if (c ** 3 === r && (op === "+" ? c + k : c - k) === ansNum) {
        const bRe = new RegExp(`\\\\sqrt\\s*\\{\\s*${b}\\s*\\}`, "g");
        return {
          ...item,
          promptAr: item.promptAr.replace(/\\sqrt(?=\s*\{)/g, "\\sqrt[3]"),
          mcqChoicesAr: item.mcqChoicesAr.map((ch) =>
            ch.replace(bRe, `\\sqrt[3]{${b}}`)
          ) as unknown as readonly [string, string, string, string],
        };
      }
    }
  }

  // النمط جـ: a = \sqrt{p} + \sqrt{q}, b = \sqrt{p} - \sqrt{q}, (a+b)^3 ± (a-b)^3
  const defPlus = prompt.match(/([a-zA-Z])\s*=\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*\+\s*\\sqrt\s*\{\s*(\d+)\s*\}/);
  const defMinus = prompt.match(/([a-zA-Z])\s*=\s*\\sqrt\s*\{\s*(\d+)\s*\}\s*-\s*\\sqrt\s*\{\s*(\d+)\s*\}/);
  const exprCube = prompt.match(/\(\s*([a-zA-Z])\s*\+\s*([a-zA-Z])\s*\)\s*\^\s*\{?3\}?\s*([+-])\s*\(\s*([a-zA-Z])\s*-\s*([a-zA-Z])\s*\)\s*\^\s*\{?3\}?/);
  if (defPlus && defMinus && exprCube && defPlus[2] === defMinus[2] && defPlus[3] === defMinus[3]) {
    const p = Number(defPlus[2]), q = Number(defPlus[3]), op = exprCube[3];
    if (8 * p + (op === "+" ? 8 * q : -8 * q) === ansNum) {
      const pRe = new RegExp(`\\\\sqrt\\s*\\{\\s*${p}\\s*\\}`, "g");
      const qRe = new RegExp(`\\\\sqrt\\s*\\{\\s*${q}\\s*\\}`, "g");
      return {
        ...item,
        promptAr: item.promptAr.replace(pRe, `\\sqrt[3]{${p}}`).replace(qRe, `\\sqrt[3]{${q}}`),
      };
    }
  }

  return item;
}

function healDanglingIntervals(text: string): string {
  return text
    .replace(
      /\(\s*-\s*\\\{\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\\\}/g,
      (m, a: string, b: string) =>
        Number(a) < Number(b) ? `([${a}, ${b}] - \\{${a}, ${b}\\}` : m
    )
    .replace(
      /(^|\$|:\s*)\s*-\s*\\\{\s*(-?\d+(?:\.\d+)?)\s*[,،]\s*(-?\d+(?:\.\d+)?)\s*\\\}/g,
      (m, prefix: string, a: string, b: string) =>
        Number(a) < Number(b) ? `${prefix}[${a}, ${b}] - \\{${a}, ${b}\\}` : m
    );
}

function syncMissingIntervalsFromSolution(item: PrintableMathQuestionItem): PrintableMathQuestionItem {
  const solutionText = [item.modelAnswerAr || "", ...(item.solutionStepsAr ?? [])].join("\n");
  if (!solutionText) return item;
  const nextPrompt = item.promptAr.replace(
    /\b([A-Z])\s*=\s*(?=\$|\s*(?:،|,|\)|و\b|فأوجد|أوجد|$))/g,
    (m, varName: string) => {
      const solMatch = solutionText.match(
        new RegExp(`\\b${varName}\\s*=\\s*(\\$?\\s*[\\]\\[][^\\]\\[\\n$]+?,\\s*[^\\]\\[\\n$]+?[\\]\\[])`)
      );
      if (!solMatch?.[1]) return m;
      const interval = solMatch[1].replace(/^\$\s*/, "").trim();
      return `${varName} = ${interval}`;
    }
  );
  return nextPrompt === item.promptAr ? item : { ...item, promptAr: nextPrompt };
}

export function healStrippedRootsAndIntervalsInQuestion(
  item: PrintableMathQuestionItem
): PrintableMathQuestionItem {
  const fullContext = [
    item.promptAr,
    ...(item.mcqChoicesAr ?? []),
    item.modelAnswerAr,
    item.finalCanonicalAnswerAr ?? "",
    ...(item.solutionStepsAr ?? []),
  ].join("\n");
  const isComplexContext = COMPLEX_CONTEXT_RE.test(fullContext);
  const isPureCubeContext = CUBE_CONTEXT_RE.test(fullContext) && !SQUARE_CONTEXT_RE.test(fullContext);
  const normalizedContext = toWesternNumeralsSSOT(fullContext);
  const explicitCubePair = normalizedContext.match(
    /باعتبار\s+الجذور\s+التكعيبية\s+للعددين\s*\$?\s*(-?\d+)\s*[,،]\s*(-?\d+)/i
  );

  let next = applyToItemTexts(item, (txt, field) => {
    let out = txt;
    if (!isComplexContext) {
      out = out.replace(NEGATIVE_SQRT_RE, "\\sqrt[3]{$1}");
    }
    if (isPureCubeContext) {
      out = out.replace(/\\sqrt(?=\s*\{)/g, "\\sqrt[3]");
    } else if (explicitCubePair) {
      for (const n of [explicitCubePair[1], explicitCubePair[2]]) {
        out = out.replace(new RegExp(`\\\\sqrt\\s*\\{\\s*${n}\\s*\\}`, "g"), `\\sqrt[3]{${n}}`);
      }
    }
    if (field === "prompt") {
      out = healDanglingIntervals(out);
      if (/=/.test(out)) {
        out = out.replace(/\s*\(\s*أو\s+\$[^$\n]+\$\s*\)/g, "");
      }
    }
    return out;
  });

  next = verifyAndUpgradeMcqCubeRoots(next);
  next = syncMissingIntervalsFromSolution(next);
  return next;
}

export function detectStrippedRootsOrIntervalsIssues(
  item: PrintableMathQuestionItem
): readonly string[] {
  const warnings: string[] = [];
  const fullContext = [
    item.promptAr,
    ...(item.mcqChoicesAr ?? []),
    item.modelAnswerAr,
    item.finalCanonicalAnswerAr ?? "",
    ...(item.solutionStepsAr ?? []),
  ].join("\n");
  const isComplexContext = COMPLEX_CONTEXT_RE.test(fullContext);

  if (!isComplexContext && /\\sqrt\s*\{\s*-\s*[^{}]+\s*\}/.test(fullContext)) {
    warnings.push("يوجد جذر تربيعي لعدد سالب (غالباً جذر تكعيبي محذوف الدرجة من NotebookLM) — يرجى المراجعة.");
  }

  const promptAndSteps = [item.promptAr, ...(item.solutionStepsAr ?? []), item.modelAnswerAr].join("\n");
  if (/\b(?:[A-Z]|[A-Z]\s*(?:\\cup|\\cap|-)\s*[A-Z])\s*=\s*(?:\$|\s*(?:،|,|\)|و\b|فأوجد|أوجد|$))/m.test(promptAndSteps)) {
    warnings.push("توجد فترة محذوفة بعد علامة (=) بسبب نسخ NotebookLM — يرجى إكمالها أو استخدام الإصلاح الموجّه.");
  }

  if (/=\s*-\s*=/.test(promptAndSteps)) {
    warnings.push("توجد فترة ناقصة في عملية الطرح داخل الحل — يرجى مراجعتها.");
  }

  if (/(?:\(\s*-\s*\\\{|(?:^|\$|:\s*)\s*-\s*\\\{)/.test(promptAndSteps)) {
    warnings.push("توجد فترة ناقصة قبل علامة الطرح (-) — يرجى مراجعتها.");
  }

  if (/\(\d+\)\s*،\s*\(\d+\)/.test(item.modelAnswerAr || "")) {
    warnings.push("يوجد ناتج فرعي فارغ في الناتج النهائي — يرجى مراجعته.");
  }

  const solText = [item.modelAnswerAr || "", ...(item.solutionStepsAr ?? [])].join("\n");
  if (/\(\s*وإذا\s+كان/i.test(solText)) {
    warnings.push("توجد ملاحظة تردد متسربة من NotebookLM داخل الحل — يُفضّل تنقيحها.");
  }

  return warnings;
}
