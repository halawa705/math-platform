/**
 * @file structured-figure-math-validator.ts
 * @description المدقق الرياضي والهندسي الحتمي لبطاقات الرسوم المهيكلة قبل توليد الـ SVG.
 * يعيد استخدام مدققات `src/core/validation/` ويرفض أي تناقض رياضي قبل الرسم.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 210 سطراً).
 */

import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";
import { validateTriangleSideLengthsInequality } from "../validation/euclidean-geometry-theorems-validator";
import { validatePieSectorsAndProbability } from "../validation/statistics-metrics-validator";
import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";
import { solveGeometryConstructions } from "./structured-geometry-constructions-solver";
import { seedCoordinateFreeGeometryScene } from "./structured-geometry-scene-coordinate-free-seeder";
import { validatePrimaryStructuredFigureSpec } from "./structured-primary-math-validator";
import { validateExtendedGeometrySpec } from "./structured-extended-geometry-validator";

export const MODULE_ID_STRUCTURED_FIGURE_MATH_VALIDATOR =
  "structured_figure_math_validator" as const;

export interface StructuredFigureValidationResult {
  readonly isValid: boolean;
  readonly errorsAr: readonly string[];
  readonly warningsAr: readonly string[];
}

function parsePurePositiveNumber(val: number | string | undefined): number | null {
  if (typeof val === "number") return Number.isFinite(val) && val > 0 ? val : null;
  if (typeof val !== "string") return null;
  const clean = toWesternNumeralsSSOT(val)
    .replace(/سم|م|درجة|°/g, "")
    .trim();
  if (!/^\d+(?:\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function validateStructuredFigureMath(
  spec: StructuredFigureSpec,
  contextPromptArabic?: string
): StructuredFigureValidationResult {
  const errorsAr: string[] = [];
  const warningsAr: string[] = [];

  if (spec.template === null) {
    return { isValid: false, errorsAr: [spec.reason || "الشكل محدد كـ null للمراجعة اليدوية."], warningsAr };
  }

  const primaryErrors = validatePrimaryStructuredFigureSpec(spec);
  if (primaryErrors !== null) {
    return { isValid: primaryErrors.length === 0, errorsAr: primaryErrors, warningsAr };
  }

  const extendedErrors = validateExtendedGeometrySpec(spec);
  if (extendedErrors !== null) {
    return { isValid: extendedErrors.length === 0, errorsAr: extendedErrors, warningsAr };
  }

  switch (spec.template) {
    case "triangle": {
      const verts = spec.vertices ?? ["A", "B", "C"];
      if (verts.length !== 3 || new Set(verts).size !== 3) {
        errorsAr.push("يجب أن يحتوي المثلث على 3 رؤوس مختلفة.");
      }
      const [v0, v1, v2] = verts.map((v) => String(v).trim().toUpperCase());
      const triEdgeKeys = new Set([
        `${v0}${v1}`, `${v1}${v0}`,
        `${v1}${v2}`, `${v2}${v1}`,
        `${v2}${v0}`, `${v0}${v2}`,
      ]);
      const sidesEntries = Object.entries(spec.sides ?? {});
      const numericSides = sidesEntries
        .filter(([k]) => triEdgeKeys.has(k.trim().toUpperCase()))
        .map(([k, v]) => ({ k, n: parsePurePositiveNumber(v) }))
        .filter((x): x is { k: string; n: number } => x.n !== null);

      if (numericSides.length === 3) {
        const check = validateTriangleSideLengthsInequality(
          numericSides[0].n,
          numericSides[1].n,
          numericSides[2].n
        );
        if (!check.isValidTriangle) {
          errorsAr.push(
            `أطوال أضلاع المثلث (${numericSides.map((s) => s.n).join("، ")}) لا تحقق متباينة المثلث.`
          );
        }
        if (spec.rightAt && !check.isRightTrianglePythagoras) {
          warningsAr.push("المثلث محدد كقائم الزاوية لكن الأطوال الثلاثة لا تحقق فيثاغورس بدقة تامة.");
        }
      }

      const interiorAngleEntries = Object.entries(spec.angles ?? {}).filter(([k]) => k.trim().length === 1);
      const angleNums = interiorAngleEntries
        .map(([, v]) => parsePurePositiveNumber(v))
        .filter((n): n is number => n !== null);
      if (angleNums.length >= 2) {
        const sum = angleNums.reduce((a, b) => a + b, 0);
        if (angleNums.length === 2 && sum >= 180) {
          errorsAr.push(`مجموع زاويتين في المثلث (${sum}°) يجب أن يكون أقل من 180°.`);
        } else if (angleNums.length === 3 && Math.abs(sum - 180) > 1.5) {
          errorsAr.push(`مجموع زوايا المثلث المعطاة (${sum}°) لا يساوي 180°.`);
        }
      }
      break;
    }

    case "quadrilateral": {
      const verts = spec.vertices ?? ["A", "B", "C", "D"];
      if (verts.length !== 4 || new Set(verts).size !== 4) {
        errorsAr.push("يجب أن يحتوي الشكل الرباعي على 4 رؤوس مختلفة.");
      }
      const interiorAngleEntries = Object.entries(spec.angles ?? {}).filter(([k]) => k.trim().length === 1);
      const angleNums = interiorAngleEntries
        .map(([, v]) => parsePurePositiveNumber(v))
        .filter((n): n is number => n !== null);
      if (angleNums.length === 4) {
        const sum = angleNums.reduce((a, b) => a + b, 0);
        if (Math.abs(sum - 360) > 2) {
          errorsAr.push(`مجموع زوايا الشكل الرباعي (${sum}°) لا يساوي 360°.`);
        }
      }
      break;
    }

    case "parallel_transversal": {
      if (
        spec.givenAngleDeg !== undefined &&
        (!Number.isFinite(spec.givenAngleDeg) || spec.givenAngleDeg <= 5 || spec.givenAngleDeg >= 175)
      ) {
        errorsAr.push("زاوية القاطع مع المستقيمين المتوازيين يجب أن تكون بين 5° و 175°.");
      }
      break;
    }

    case "polygon_regular": {
      if (!Number.isInteger(spec.sidesCount) || spec.sidesCount < 3 || spec.sidesCount > 12) {
        errorsAr.push("عدد أضلاع المضلع المنتظم يجب أن يكون عدداً صحيحاً بين 3 و 12.");
      }
      break;
    }

    case "geometry_points": {
      const pts = Object.entries(spec.points ?? {});
      if (pts.length < 2) {
        errorsAr.push("قالب النقاط الهندسية يتطلب نقطتين على الأقل بإحداثيات واضحة.");
      }
      const ptKeys = new Set(pts.map(([k]) => k));
      for (const [k, coord] of pts) {
        if (!Array.isArray(coord) || coord.length !== 2 || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) {
          errorsAr.push(`إحداثيات النقطة «${k}» غير صالحة.`);
        }
      }
      for (const seg of spec.segments ?? []) {
        if (!ptKeys.has(seg.from) || !ptKeys.has(seg.to)) {
          errorsAr.push(`القطعة (${seg.from}${seg.to}) تشير إلى نقطة غير معرّفة.`);
        }
      }
      for (const ang of spec.angles ?? []) {
        if (!ptKeys.has(ang.vertex) || !ptKeys.has(ang.arm1) || !ptKeys.has(ang.arm2)) {
          errorsAr.push(`الزاوية عند «${ang.vertex}» تشير إلى نقطة غير معرّفة.`);
        }
      }
      break;
    }

    case "geometry_scene": {
      const pts = Object.entries(spec.points ?? {});
      for (const [k, coord] of pts) {
        if (!Array.isArray(coord) || coord.length !== 2 || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) {
          errorsAr.push(`إحداثيات النقطة «${k}» غير صالحة.`);
        }
      }
      const seeded = seedCoordinateFreeGeometryScene(spec, contextPromptArabic);
      const solved = solveGeometryConstructions(seeded.points, spec.constructions);
      errorsAr.push(...solved.errorsAr);
      if (solved.pointsMap.size < 2) {
        errorsAr.push("بطاقة هوية الشكل الهندسي المركب تتطلب نقطتين على الأقل (مباشرةً أو بالإنشاءات).");
      }
      for (const seg of spec.segments ?? []) {
        if (!solved.pointsMap.has(seg.from) || !solved.pointsMap.has(seg.to)) {
          errorsAr.push(`القطعة (${seg.from}${seg.to}) تشير إلى نقطة غير معرّفة.`);
        }
      }
      for (const ang of spec.angles ?? []) {
        if (!solved.pointsMap.has(ang.vertex) || !solved.pointsMap.has(ang.arm1) || !solved.pointsMap.has(ang.arm2)) {
          errorsAr.push(`الزاوية عند «${ang.vertex}» تشير إلى نقطة غير معرّفة.`);
        }
      }
      for (const circ of seeded.circles) {
        if (!solved.pointsMap.has(circ.center) || !Number.isFinite(circ.radius) || circ.radius <= 0) {
          errorsAr.push(`الدائرة عند «${circ.center}» غير مكتملة أو نصف قطرها غير صالح.`);
        }
      }
      for (const poly of seeded.polygons) {
        if (poly.some((v) => !solved.pointsMap.has(v))) {
          errorsAr.push("مضلع في المشهد الهندسي يشير إلى رأس غير معرّف.");
        }
      }
      break;
    }

    case "solid_3d": {
      const validSolids = new Set(["cube", "cuboid", "cylinder", "cone", "pyramid", "triangular_pyramid", "prism", "sphere", "hemisphere"]);
      if (!validSolids.has(spec.solid)) {
        errorsAr.push(`نوع المجسم ثلاثي الأبعاد «${String(spec.solid)}» غير معتمد.`);
      }
      break;
    }

    case "cartesian_graph": {
      const xMin = spec.xMin ?? -6;
      const xMax = spec.xMax ?? 6;
      const yMin = spec.yMin ?? -6;
      const yMax = spec.yMax ?? 6;
      if (!(xMin < xMax && yMin < yMax)) {
        errorsAr.push("حدود المحاور في المستوى الإحداثي غير صحيحة (الحد الأدنى يجب أن يقل عن الأقصى).");
      }
      break;
    }

    case "number_line": {
      if (!Number.isFinite(spec.min) || !Number.isFinite(spec.max) || spec.min >= spec.max) {
        errorsAr.push("حدود خط الأعداد غير صالحة (البداية يجب أن تقل عن النهاية).");
      }
      break;
    }

    case "box_plot": {
      const ok =
        Number.isFinite(spec.min) &&
        Number.isFinite(spec.q1) &&
        Number.isFinite(spec.median) &&
        Number.isFinite(spec.q3) &&
        Number.isFinite(spec.max) &&
        spec.min <= spec.q1 &&
        spec.q1 <= spec.median &&
        spec.median <= spec.q3 &&
        spec.q3 <= spec.max &&
        spec.min < spec.max;
      if (!ok) {
        errorsAr.push("قيم مخطط الصندوق والطرفين غير متسقة (الترتيب الصحيح: أدنى ≤ ر١ ≤ وسيط ≤ ر٣ ≤ أقصى).");
      }
      break;
    }

    case "pie_chart": {
      if (!spec.slices || spec.slices.length < 2) {
        errorsAr.push("القطاعات الدائرية تتطلب قطاعين على الأقل.");
      } else {
        if (spec.slices.some((s) => !Number.isFinite(s.value) || s.value <= 0)) {
          errorsAr.push("جميع قيم القطاعات الدائرية يجب أن تكون موجبة.");
        }
        const angles = spec.slices.map((s) => s.angleDeg).filter((a): a is number => typeof a === "number");
        if (angles.length === spec.slices.length) {
          const check = validatePieSectorsAndProbability({ sectorAnglesDegrees: angles });
          if (!check.isSectorsSum360) {
            errorsAr.push("مجموع زوايا القطاعات الدائرية المحددة لا يساوي 360°.");
          }
        }
      }
      break;
    }

    case "bar_chart": {
      if (!spec.categories?.length || spec.categories.length !== spec.values?.length) {
        errorsAr.push("عدد الفئات يجب أن يطابق عدد القيم في الرسم بالأعمدة.");
      }
      if (spec.series2Values && spec.series2Values.length !== spec.categories.length) {
        errorsAr.push("قيم السلسلة الثانية لا تطابق عدد الفئات.");
      }
      break;
    }

    case "histogram":
    case "frequency_polygon": {
      if (!spec.bins || spec.bins.length < 2) {
        errorsAr.push("المضلع أو المدرج التكراري يتطلب فئتين على الأقل.");
      }
      break;
    }

    case "stem_and_leaf": {
      if (!spec.rows || spec.rows.length < 2 || spec.rows.some((r) => !r.leaves || r.leaves.length === 0)) {
        errorsAr.push("مخطط الساق والأوراق يتطلب صفين مكتملين بالأوراق على الأقل.");
      }
      break;
    }

    case "frequency_table": {
      const hasRows = Array.isArray(spec.rows) && spec.rows.length > 0;
      const hasHeaders = Array.isArray(spec.headers) && spec.headers.length > 0;
      if (!hasRows && !hasHeaders) {
        errorsAr.push("الجدول التكراري يتطلب صفوفاً أو فئات صالحة.");
      }
      break;
    }

    case "dot_plot": {
      const hasValues = Boolean(spec.values && spec.values.length >= 2);
      const hasCounts = Boolean(spec.counts && Object.keys(spec.counts).length >= 2);
      if (!hasValues && !hasCounts) {
        errorsAr.push("مخطط التمثيل بالنقاط يتطلب قيمتين أو أكثر.");
      }
      break;
    }
  }

  return { isValid: errorsAr.length === 0, errorsAr, warningsAr };
}
