/**
 * @file structured-primary-figure-builder.ts
 * @description المنسق المباشر لقوالب النماذج البصرية للمرحلة الابتدائية (الشريطي، الساعة، الكسور، الشبكة، مخطط فن).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 135 سطراً).
 */

import type { CanonicalGeometryFigureIR, PrimaryVisualModelsBranchId } from "../ssot/geometry-archetype-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { buildMathAnalogClockSvgMarkup } from "../geometry-engine/elementary-visuals/math-analog-clock-reading-svg-builder";
import { buildMathBarModelSvgMarkup } from "../geometry-engine/elementary-visuals/math-bar-model-svg-builder";
import type { MathBarModelCell } from "../geometry-engine/elementary-visuals/math-bar-model-fact-parser";
import {
  buildMathFractionCircleSvgMarkup,
  buildMathFractionStripSvgMarkup,
} from "../geometry-engine/elementary-visuals/math-fraction-models-svg-builder";
import { buildMathGridAreaSvgMarkup } from "../geometry-engine/elementary-visuals/math-grid-area-perimeter-svg-builder";
import { renderMathVennDiagramSVG, renderNestedNumberSetsVennSVG } from "../geometry-engine/elementary-visuals/math-venn-diagram-svg-builder";
import { buildExtendedStructuredPrimaryFigure } from "./structured-primary-extended-builder";
import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";

export const MODULE_ID_STRUCTURED_PRIMARY_FIGURE_BUILDER =
  "structured_primary_figure_builder" as const;

function toBarCell(raw: string | number): MathBarModelCell {
  const str = String(raw).trim();
  if (str === "?" || str === "؟") return { kind: "question" };
  if (/^\d+(?:\.\d+)?$/.test(str)) return { kind: "number", value: str };
  if (/^[A-Za-z\u0621-\u064A]$/.test(str)) return { kind: "symbol", symbol: str };
  return { kind: "number", value: str };
}

function wrapPrimaryIR(
  figureId: string,
  branchId: PrimaryVisualModelsBranchId,
  titleArabic: string,
  rawSvgMarkup: string,
  notationLanguage: MathNotationLanguage
): CanonicalGeometryFigureIR {
  return {
    figureId,
    familyId: "primary_visual_models_family",
    branchId,
    titleArabic,
    notationLanguage,
    vertices: [],
    segments: [],
    angles: [],
    rawSvgMarkup,
  };
}

export function buildStructuredPrimaryFigure(
  spec: StructuredFigureSpec,
  figureId: string,
  notationLanguage: MathNotationLanguage,
  numeralMode: NumeralDisplayMode = "western"
): CanonicalGeometryFigureIR | undefined {
  switch (spec.template) {
    case "bar_model": {
      const safeWhole =
        spec.whole !== undefined && spec.whole !== null && String(spec.whole).trim() !== "undefined"
          ? spec.whole
          : "؟";
      const svg = buildMathBarModelSvgMarkup(
        {
          whole: toBarCell(safeWhole),
          parts: spec.parts.map(toBarCell),
        },
        numeralMode
      );
      return wrapPrimaryIR(figureId, "primary_bar_model", spec.title || "النموذج الشريطي", svg, notationLanguage);
    }

    case "analog_clock": {
      const svg = buildMathAnalogClockSvgMarkup(
        {
          hour: spec.hour === 0 ? 12 : spec.hour > 12 ? spec.hour - 12 : spec.hour,
          minute: spec.minute,
        },
        numeralMode
      );
      return wrapPrimaryIR(figureId, "primary_analog_clock", spec.title || "الساعة التناظرية", svg, notationLanguage);
    }

    case "fraction_model": {
      const shape = spec.shape ?? "strip";
      const svg =
        shape === "circle"
          ? buildMathFractionCircleSvgMarkup(
              { numerator: spec.numerator, denominator: spec.denominator, shape: "circle", titleArabic: spec.title },
              numeralMode
            )
          : buildMathFractionStripSvgMarkup(
              { numerator: spec.numerator, denominator: spec.denominator, shape: "strip", titleArabic: spec.title },
              numeralMode
            );
      return wrapPrimaryIR(figureId, "primary_bar_model", spec.title || "نموذج الكسر", svg, notationLanguage);
    }

    case "area_grid": {
      const svg = buildMathGridAreaSvgMarkup(
        {
          gridCols: Math.min(12, spec.cols + 2),
          gridRows: Math.min(8, spec.rows + 2),
          shapeWidth: spec.cols,
          shapeHeight: spec.rows,
          titleArabic: spec.title || "الشبكة التربيعية",
        },
        numeralMode
      );
      return wrapPrimaryIR(figureId, "primary_bar_model", spec.title || "الشبكة التربيعية", svg, notationLanguage);
    }

    case "number_sets_venn": {
      if (spec.nested && spec.layers?.length) {
        const inferSymbol = (name: string) =>
          name.includes("العد") ? "C" : name.includes("الطبيعية") ? "N" : name.includes("الصحيحة") ? "Z" : name.includes("النسبية") ? "Q" : "R";
        const svg = renderNestedNumberSetsVennSVG({
          isNestedSets: true,
          nestedLayers: spec.layers.map((name) => ({ name, symbol: inferSymbol(name), elements: [] })),
          numeralMode,
        });
        return wrapPrimaryIR(figureId, "primary_bar_model", spec.title || "مخطط مجموعات الأعداد", svg, notationLanguage);
      }
      const svg = renderMathVennDiagramSVG({
        labelA: spec.leftLabel ?? "A",
        labelB: spec.rightLabel ?? "B",
        setA: spec.leftOnly ?? [],
        intersection: spec.both ?? [],
        setB: spec.rightOnly ?? [],
        numeralMode,
      });
      return wrapPrimaryIR(figureId, "primary_bar_model", spec.title || "مخطط فن", svg, notationLanguage);
    }

    default:
      return buildExtendedStructuredPrimaryFigure(spec, figureId, notationLanguage, numeralMode);
  }
}
