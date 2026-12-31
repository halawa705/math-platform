/**
 * @file math-text-canonicalizer.ts
 * @description المنسّق الوحيد لخط أنابيب النص الرياضي. يُستدعى **مرة واحدة** عند الاستيراد وينتج نصاً قانونياً
 * (Canonical Text: عربي عادي + `$..$` لكل رياضيات/رمز لاتيني + وحدات ملتصقة بالأعداد) و**idempotent**:
 * `canonicalizeMathText(canonicalizeMathText(x)) === canonicalizeMathText(x)`.
 */

import { balanceDollarsInLine, mapMathSegments, mapTextSegments, splitDollarSegments, wrapMath } from "./math-dollar-segment-utils";
import { healShatteredAnglesAndEquations, unifyMathDelimiters } from "./math-delimiter-unifier";
import { convertEgyptianIntervals } from "./math-interval-egyptian-converter";
import { repairMathLatex } from "./math-latex-balanced-repair";
import { isolateArabicInMath } from "./math-arabic-script-isolator";
import { wrapNakedLatexInText } from "./math-naked-latex-wrapper";
import { bindLatinNamesAndSimilarity } from "./math-latin-name-and-similarity-binder";
import { bindMeasurementUnits, convertEnglishUnitsToArabic } from "./math-unit-quantity-binder";
import { finalizeMathLine } from "./math-leak-final-gate";

export const MODULE_ID_MATH_TEXT_CANONICALIZER = "math_text_canonicalizer" as const;

function tidyLine(line: string, indentation: string): string {
  const segs = splitDollarSegments(line.replace(/^[ \t]+/, ""));
  const joined = segs
    .map((seg, i) => {
      if (i % 2 === 1) return seg;
      const collapsed = seg.replace(/[ \t]{2,}/g, " ");
      const isGapBetweenMath = i > 0 && i < segs.length - 1 && collapsed === "";
      return isGapBetweenMath ? " " : collapsed;
    })
    .join("");
  return (indentation + joined).replace(/[ \t]+$/g, "");
}

function canonicalizeSingleSegment(line: string): string {
  const diagramTags: string[] = [];
  const protectedLine = line.replace(
    /\[\s*(?:رسم\s*(?:هندسي|توضيحي|بياني|إحصائي|احصائي)|نموذج\s*بصري)\s*:[^\]]*\]/gi,
    (m) => {
      diagramTags.push(m);
      return `@@DIAGRAM_TAG_${diagramTags.length - 1}@@`;
    }
  );
  let l = balanceDollarsInLine(protectedLine);
  l = convertEnglishUnitsToArabic(l);
  l = convertEgyptianIntervals(l);
  l = mapMathSegments(l, (inner) => wrapMath(repairMathLatex(inner)));
  l = mapMathSegments(l, isolateArabicInMath);
  l = mapTextSegments(l, wrapNakedLatexInText);
  l = bindLatinNamesAndSimilarity(l);
  l = bindMeasurementUnits(l);
  l = healShatteredAnglesAndEquations(l);
  l = finalizeMathLine(l);
  const tidied = tidyLine(l, line.match(/^[ \t]*/)?.[0] ?? "");
  return tidied.replace(/@@DIAGRAM_TAG_(\d+)@@/g, (_m, idx: string) => diagramTags[Number(idx)] ?? "");
}

function splitMarkdownRowCellsMathSafe(inner: string): string[] {
  const cells: string[] = [];
  let inMath = false;
  let start = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === "$" && inner[i - 1] !== "\\") {
      inMath = !inMath;
    } else if (ch === "|" && !inMath) {
      cells.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  cells.push(inner.slice(start));
  return cells;
}

function canonicalizeMathLine(line: string): string {
  if (/^\s*\|[\s\-:|]+\|\s*$/.test(line)) {
    return line.trim();
  }
  if (/^\s*\|.*\|\s*$/.test(line)) {
    const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    const cells = splitMarkdownRowCellsMathSafe(inner).map((cell) =>
      canonicalizeSingleSegment(cell.trim()).trim()
    );
    return `| ${cells.join(" | ")} |`;
  }
  return canonicalizeSingleSegment(line);
}

export function canonicalizeMathText(raw: string): string {
  if (!raw) return "";
  return unifyMathDelimiters(raw).split("\n").map(canonicalizeMathLine).join("\n");
}
