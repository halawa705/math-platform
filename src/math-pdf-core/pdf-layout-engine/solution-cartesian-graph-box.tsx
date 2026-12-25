"use client";

/**
 * @file solution-cartesian-graph-box.tsx
 * @description حاوية متجهية مستقلة لعرض التمثيل البياني للدالة داخل الحل النموذجي والأمثلة المحلولة فقط.
 * يضمن خلفية بيضاء ناصعة للطباعة وتناغماً تاماً مع ألوان القالب، دون أي تسريب في متن السؤال للطالب.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 85 سطراً).
 */

import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import {
  formatNumeralsByModeSSOT,
  type MathNotationLanguage,
  type NumeralDisplayMode,
} from "../ssot/numeral-and-unit-ssot";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";

export const MODULE_ID_SOLUTION_CARTESIAN_GRAPH_BOX =
  "solution_cartesian_graph_box" as const;

export interface SolutionCartesianGraphBoxProps {
  readonly solutionGraphSpec?: CartesianGraphSpec;
  readonly solutionRawSvgMarkup?: string;
  readonly solutionSvgCaptionAr?: string;
  readonly primaryHex?: string;
  readonly accentHex?: string;
  readonly borderHex?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly monochromePrintSafe?: boolean;
  readonly widthPx?: number;
  readonly heightPx?: number;
}

export function SolutionCartesianGraphBox({
  solutionGraphSpec,
  solutionRawSvgMarkup,
  solutionSvgCaptionAr,
  primaryHex = "#0F172A",
  accentHex = "#0284C7",
  borderHex = "#CBD5E1",
  numeralMode = "western",
  notationLanguage = "arabic",
  monochromePrintSafe = false,
  widthPx = 205,
  heightPx = 155,
}: SolutionCartesianGraphBoxProps) {
  if (!solutionGraphSpec && !solutionRawSvgMarkup) return null;

  const isAreaModelSvg = Boolean(solutionRawSvgMarkup?.includes('data-area-model-svg="true"'));
  const isFactorTreeSvg = Boolean(solutionRawSvgMarkup?.includes('data-factor-tree-svg="true"'));
  const effectiveWidthPx = isFactorTreeSvg ? Math.max(widthPx, 235) : widthPx;
  const rawSvgMarkup = solutionGraphSpec
    ? projectCartesianGraphToSVGMarkup(solutionGraphSpec, {
        widthPx: effectiveWidthPx,
        heightPx,
        strokeColorHex: monochromePrintSafe ? "#0F172A" : primaryHex,
        accentColorHex: monochromePrintSafe ? "#1E293B" : accentHex,
        backgroundColorHex: "#FFFFFF",
        numeralMode,
        notationLanguage,
      })
    : (solutionRawSvgMarkup ?? "");
  const svgMarkup =
    !solutionGraphSpec && (isAreaModelSvg || isFactorTreeSvg) && numeralMode === "eastern"
      ? rawSvgMarkup.replace(
          /(<text\b[^>]*>)([^<]*)(<\/text>)/g,
          (_m, open: string, inner: string, close: string) =>
            `${open}${formatNumeralsByModeSSOT(inner, "eastern")}${close}`
        )
      : rawSvgMarkup;

  const isCoordSvg = Boolean(
    solutionRawSvgMarkup &&
      (solutionRawSvgMarkup.includes("x'") ||
        solutionRawSvgMarkup.includes("y'") ||
        solutionRawSvgMarkup.includes("الشبكة الإحداثية"))
  );
  const caption =
    solutionSvgCaptionAr ??
    (solutionGraphSpec
      ? "التمثيل البياني للدالة"
      : isFactorTreeSvg
        ? "شجرة العوامل الأولية"
        : isAreaModelSvg
          ? "نموذج مساحة المستطيل النموذجي"
          : isCoordSvg
            ? "التمثيل البياني في المستوى الإحداثي"
            : "التمثيل الإحصائي النموذجي");

  return (
    <div
      style={{
        breakInside: "avoid",
        backgroundColor: "#FFFFFF",
        borderColor: monochromePrintSafe ? "#475569" : `${borderHex}AA`,
      }}
      className="shrink-0 rounded-lg border bg-white p-1.5 flex flex-col items-center justify-center shadow-2xs print:shadow-none"
    >
      <div
        style={{ width: `${effectiveWidthPx}px`, maxWidth: "100%" }}
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
      <span className="mt-0.5 text-[9.5px] font-black text-slate-600 select-none">
        {caption}
      </span>
    </div>
  );
}
