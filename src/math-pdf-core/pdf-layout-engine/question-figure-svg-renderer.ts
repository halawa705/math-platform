/**
 * @file question-figure-svg-renderer.ts
 * @description مصيّر موحد يختار بين الشكل الهندسي (CanonicalGeometryFigureIR) أو الرسم البياني (CartesianGraphSpec) ويعيد SVG.
 */
import type { CanonicalGeometryFigureIR } from "../ssot/geometry-archetype-ssot";
import type { CartesianGraphSpec } from "../ssot/cartesian-graph-spec-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "../ssot/numeral-and-unit-ssot";
import { projectGeometryFigureToSVGMarkup } from "../geometry-engine/vector-svg-figure-projector";
import { projectCartesianGraphToSVGMarkup } from "../geometry-engine/graph-compositor/graph-svg-projector";
import { enhanceQuestionFigureSvgForPrint } from "./svg-monochrome-and-primary-print-enhancer";
import { enforceSvgMobileLegibilityFontFloor } from "./svg-mobile-legibility-font-floor";
import { sanitizeRawSvgMarkupForEmbed } from "./svg-raw-markup-sanitizer";

export const MODULE_ID_QUESTION_FIGURE_SVG_RENDERER = "question_figure_svg_renderer" as const;

export interface RenderQuestionFigureSvgOptions {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly strokeColorHex?: string;
  readonly accentColorHex?: string;
  readonly backgroundColorHex?: string;
  readonly numeralMode?: NumeralDisplayMode;
  readonly notationLanguage?: MathNotationLanguage;
  readonly monochromePrintSafe?: boolean;
  readonly strokeWidthMultiplier?: number;
  readonly editorialTextbookStyle?: boolean;
}

const WESTERN_DIGITS = "0123456789";
const EASTERN_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function localizeSvgTextNodeNumerals(
  svg: string,
  numeralMode: NumeralDisplayMode | undefined
): string {
  if (!numeralMode) return svg;
  let insideSkipTag = false;
  return svg.replace(/(<[^>]+>|[^<]+)/g, (chunk) => {
    if (chunk.startsWith("<")) {
      if (/^<(?:style|defs|script)\b/i.test(chunk) && !/\/>$/.test(chunk)) {
        insideSkipTag = true;
      } else if (/^<\/(?:style|defs|script)>/i.test(chunk)) {
        insideSkipTag = false;
      }
      return chunk;
    }
    if (insideSkipTag) return chunk;
    if (numeralMode === "eastern") {
      return chunk.replace(/[0-9]/g, (d) => EASTERN_DIGITS[Number(d)] ?? d);
    }
    return chunk.replace(/[٠-٩]/g, (d) => {
      const idx = EASTERN_DIGITS.indexOf(d);
      return idx >= 0 ? WESTERN_DIGITS[idx] : d;
    });
  });
}

export function renderQuestionFigureSvg(
  question: {
    readonly geometryFigure?: CanonicalGeometryFigureIR;
    readonly attachedGeometryFigure?: CanonicalGeometryFigureIR;
    readonly graphSpec?: CartesianGraphSpec;
    readonly rawSvgMarkup?: string;
  },
  options: RenderQuestionFigureSvgOptions = {}
): string | null {
  let rawSvg: string | null = null;
  if (question.rawSvgMarkup) {
    const sanitized = sanitizeRawSvgMarkupForEmbed(question.rawSvgMarkup);
    rawSvg = sanitized
      ? localizeSvgTextNodeNumerals(sanitized, options.numeralMode)
      : null;
  } else {
    const geo = question.geometryFigure ?? question.attachedGeometryFigure;
    if (geo) {
      rawSvg = projectGeometryFigureToSVGMarkup(geo, options);
    } else if (question.graphSpec) {
      rawSvg = projectCartesianGraphToSVGMarkup(question.graphSpec, options);
    }
  }
  if (!rawSvg) return null;
  const enhancedSvg =
    options.monochromePrintSafe || (options.strokeWidthMultiplier && options.strokeWidthMultiplier > 1)
      ? enhanceQuestionFigureSvgForPrint(rawSvg, {
          monochromePrintSafe: options.monochromePrintSafe,
          strokeWidthMultiplier: options.strokeWidthMultiplier,
        })
      : rawSvg;
  return enforceSvgMobileLegibilityFontFloor(enhancedSvg);
}
