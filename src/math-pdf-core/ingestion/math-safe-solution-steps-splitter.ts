/**
 * @file math-safe-solution-steps-splitter.ts
 * @description مقسّم خطوات الحل النموذجي الآمن رياضياً: يفصل الخطوات عند الأسطر الجديدة أو الفاصل ` | `
 * خارج محددات الصيغ الرياضية (`$...$` / `$$...$$`) فقط، لمنع تمزيق القيمة المطلقة مثل `$|-2| = 2$`
 * أو رموز التوازي والانقسام الرياضي داخل الخطوة الواحدة.
 */

export const MODULE_ID_MATH_SAFE_SOLUTION_STEPS_SPLITTER =
  "math_safe_solution_steps_splitter" as const;

/**
 * يتحقق مما إذا كان السطر جزءاً من جدول Markdown (يبدأ بـ `|` ويحتوي على عمود واحد على الأقل).
 */
function isMarkdownTableRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|")) return false;
  return (trimmed.match(/\|/g) ?? []).length >= 2;
}

/**
 * يقسم نص خطوات الحل إلى مصفوفة أسطر خام مع احترام حدود `$` و`$$` وعدم كسر `$|x|$` أو جداول Markdown.
 */
export function splitRawSolutionStepsMathSafe(rawStepsText: string): string[] {
  if (!rawStepsText) return [];

  const result: string[] = [];
  const rawLines = rawStepsText.split(/\r?\n/);
  let idx = 0;

  while (idx < rawLines.length) {
    if (isMarkdownTableRow(rawLines[idx])) {
      const tableLines: string[] = [];
      while (idx < rawLines.length && isMarkdownTableRow(rawLines[idx])) {
        tableLines.push(rawLines[idx].trim());
        idx++;
      }
      const tableBlock = tableLines.join("\n");
      const prevStep = result[result.length - 1]?.trim();
      if (
        prevStep &&
        prevStep.endsWith(":") &&
        prevStep.length <= 95 &&
        !prevStep.includes("|")
      ) {
        result[result.length - 1] = `${result[result.length - 1].trimEnd()}\n${tableBlock}`;
      } else {
        result.push(tableBlock);
      }
      continue;
    }

    const proseLines: string[] = [];
    while (idx < rawLines.length && !isMarkdownTableRow(rawLines[idx])) {
      proseLines.push(rawLines[idx]);
      idx++;
    }
    const proseSegment = proseLines.join("\n");
    let current = "";
    let inMath = false;
    let mathDelimiterKind: "dollar1" | "dollar2" | "paren" | "bracket" = "dollar1";
    const len = proseSegment.length;

    for (let i = 0; i < len; i++) {
      const ch = proseSegment[i];

      // تتبع محددات LaTeX بصيغة \(...\) و \[...\] قبل الهروب العام
      if (ch === "\\" && i + 1 < len) {
        const next = proseSegment[i + 1];
        if (!inMath && (next === "(" || next === "[")) {
          inMath = true;
          mathDelimiterKind = next === "(" ? "paren" : "bracket";
          current += ch + next;
          i++;
          continue;
        }
        if (
          inMath &&
          ((mathDelimiterKind === "paren" && next === ")") ||
            (mathDelimiterKind === "bracket" && next === "]"))
        ) {
          inMath = false;
          current += ch + next;
          i++;
          continue;
        }
        // تجاهل المحارف المهربة بـ backslash مثل \$
        current += ch + next;
        i++;
        continue;
      }

      // تتبع محددات LaTeX ($ أو $$)
      if (ch === "$") {
        const isDouble = proseSegment[i + 1] === "$";
        if (!inMath) {
          inMath = true;
          mathDelimiterKind = isDouble ? "dollar2" : "dollar1";
        } else if (mathDelimiterKind === "dollar2" && isDouble) {
          inMath = false;
        } else if (mathDelimiterKind === "dollar1" && !isDouble) {
          inMath = false;
        }
        current += isDouble ? "$$" : "$";
        if (isDouble) i++;
        continue;
      }

      // كسر السطر الفعلي (إذا لم نكن داخل معادلة مفتوحة غير مغلقة؛ أو إذا أغلقناها)
      if (ch === "\r" || ch === "\n") {
        inMath = false;
        result.push(current);
        current = "";
        while (i + 1 < len && (proseSegment[i + 1] === "\r" || proseSegment[i + 1] === "\n")) {
          i++;
        }
        continue;
      }

      // فاصل الجدول/القائمة ` | ` خارج الرياضيات فقط (وليس `||`)
      if (
        !inMath &&
        ch === "|" &&
        proseSegment[i + 1] !== "|" &&
        proseSegment[i - 1] !== "|" &&
        /\s/.test(proseSegment[i - 1] ?? "") &&
        /\s/.test(proseSegment[i + 1] ?? "")
      ) {
        result.push(current);
        current = "";
        continue;
      }

      current += ch;
    }

    if (current.length > 0) {
      result.push(current);
    }
  }

  return result;
}
