/**
 * @file structured-primary-math-validator.ts
 * @description المدقق الرياضي الحتمي لجميع قوالب المرحلة الابتدائية الـ 18 قبل توليد الـ SVG.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import type { StructuredFigureSpec } from "./structured-figure-spec-ssot";

export const MODULE_ID_STRUCTURED_PRIMARY_MATH_VALIDATOR =
  "structured_primary_math_validator" as const;

export function validatePrimaryStructuredFigureSpec(
  spec: StructuredFigureSpec
): readonly string[] | null {
  const errors: string[] = [];

  switch (spec.template) {
    case "bar_model":
      if (
        spec.whole === undefined ||
        spec.whole === null ||
        String(spec.whole).trim().length === 0 ||
        String(spec.whole).trim() === "undefined"
      ) {
        errors.push("النموذج الشريطي يتطلب قيمة الكل (whole).");
      }
      if (!spec.parts || spec.parts.length < 1) {
        errors.push("النموذج الشريطي يتطلب جزءاً واحداً على الأقل.");
      }
      return errors;

    case "number_sets_venn":
      if (spec.nested) {
        if (!spec.layers || spec.layers.length < 2) {
          errors.push("مخطط فن المتداخل يتطلب طبقتين على الأقل.");
        }
      } else if (!spec.leftLabel && !spec.rightLabel) {
        errors.push("مخطط فن يتطلب تسمية للمجموعات.");
      }
      return errors;

    case "fraction_model":
      if (!Number.isInteger(spec.denominator) || spec.denominator < 2 || spec.denominator > 12) {
        errors.push("مقام نموذج الكسر يجب أن يكون عدداً صحيحاً بين 2 و 12.");
      } else if (!Number.isFinite(spec.numerator) || spec.numerator < 0 || spec.numerator > spec.denominator) {
        errors.push("بسط نموذج الكسر يجب أن يقع بين 0 والمقام.");
      }
      return errors;

    case "analog_clock":
      if (spec.hour < 0 || spec.hour > 23 || spec.minute < 0 || spec.minute > 59) {
        errors.push("توقيت الساعة التناظرية غير صالح.");
      }
      return errors;

    case "area_grid":
      if (spec.rows < 1 || spec.cols < 1 || spec.rows > 20 || spec.cols > 20) {
        errors.push("أبعاد شبكة المساحة يجب أن تكون بين 1 و 20.");
      }
      return errors;

    case "balance_scale": {
      const hasLeft = Boolean((spec.left?.varCount ?? 0) > 0 || (spec.left?.unitSquares ?? 0) > 0 || spec.left?.constant !== undefined);
      const hasRight = Boolean((spec.right?.varCount ?? 0) > 0 || (spec.right?.unitSquares ?? 0) > 0 || spec.right?.constant !== undefined);
      if (!hasLeft && !hasRight) errors.push("ميزان الكفتين يتطلب محتوى في إحدى الكفتين على الأقل.");
      return errors;
    }

    case "value_table":
      if (!spec.xValues?.length || spec.xValues.length < 2 || spec.xValues.length !== spec.yValues?.length) {
        errors.push("جدول القيم يتطلب عمودين على الأقل مع تساوي عدد قيم x و y.");
      }
      return errors;

    case "factor_tree":
      if (!Number.isInteger(spec.number) || spec.number < 4 || spec.number > 10000) {
        errors.push("شجرة العوامل تتطلب عدداً صحيحاً بين 4 و 10000.");
      }
      return errors;

    case "place_value_table":
      if (!String(spec.number ?? "").trim()) errors.push("جدول القيمة المكانية يتطلب عدداً واضحاً.");
      return errors;

    case "decimal_grid":
      if (spec.decimalValue !== undefined && (spec.decimalValue < 0 || spec.decimalValue > 1)) {
        errors.push("القيمة العشرية في شبكة المائة يجب أن تقع بين 0 و 1.");
      } else if (spec.shadedCount !== undefined && (spec.shadedCount < 0 || spec.shadedCount > 100)) {
        errors.push("عدد الأجزاء المظللة يجب أن يقع بين 0 و 100.");
      }
      return errors;

    case "dot_array":
      if (spec.rows < 1 || spec.rows > 12 || spec.cols < 1 || spec.cols > 20) {
        errors.push("أبعاد مصفوفة النقاط يجب أن تقع ضمن الصفوف (1–12) والأعمدة (1–20).");
      }
      return errors;

    case "midpoint_rounding":
      if (!Number.isFinite(spec.lowerBound) || !Number.isFinite(spec.upperBound) || spec.lowerBound >= spec.upperBound) {
        errors.push("استراتيجية نقطة المنتصف تتطلب أن يكون الحد الأدنى أقل من الحد الأعلى.");
      }
      return errors;

    case "elapsed_time_line":
      if (!spec.startTime?.trim() || !spec.endTime?.trim()) {
        errors.push("خط أعداد الوقت المنقضي يتطلب ساعة بداية وساعة نهاية.");
      }
      return errors;

    case "area_model":
      if (spec.operation === "division") {
        if (!spec.divisor || !spec.topQuotients?.length) errors.push("نموذج مساحة القسمة يتطلب المقسوم عليه ونواتج القسمة.");
      } else if (!spec.topParts?.length || !spec.leftParts?.length) {
        errors.push("نموذج مساحة الضرب يتطلب أجزاء العرض والطول.");
      }
      return errors;

    case "partial_quotients":
      if (!spec.dividend || !spec.divisor || !spec.steps?.length) {
        errors.push("نموذج التجزئة للقسمة يتطلب المقسوم والمقسوم عليه وخطوة واحدة على الأقل.");
      }
      return errors;

    case "protractor_angle": {
      const start = spec.startDeg ?? 0;
      if (start < 0 || start > 175 || spec.angleDeg < 5 || spec.angleDeg > 180 || start + spec.angleDeg > 180) {
        errors.push("قياس زاوية المنقلة يجب أن يقع بين 5° و 180° ضمن نصف الدائرة.");
      }
      return errors;
    }

    case "ruler_measurement":
      if (!Number.isFinite(spec.endCm) || spec.endCm <= (spec.startCm ?? 0) || spec.endCm > 20) {
        errors.push("طول القياس على المسطرة يجب أن يكون أكبر من نقطة البداية ولا يتجاوز 20 سم.");
      }
      return errors;

    case "meter_tape_measure":
      if (
        spec.totalCm === undefined &&
        spec.meters === undefined &&
        spec.cm === undefined
      ) {
        errors.push("مقياس المتر يتطلب تحديد قيمة المتر (meters) والسنتيمتر (cm) أو الطول الكلي (totalCm).");
      }
      return errors;

    case "stopwatch_timer":
      if (spec.seconds === undefined && spec.minutes === undefined) {
        errors.push("ساعة الإيقاف تتطلب تحديد الثواني (seconds).");
      }
      return errors;

    case "distance_route_map":
      if (!spec.leg1Label?.trim() || !spec.leg2Label?.trim() || !spec.directLabel?.trim()) {
        errors.push("خريطة المسافة تتطلب أطوال المسارين الفعليين وأقصر مسافة.");
      }
      return errors;

    case "tally_chart":
      if (!spec.rows?.length) {
        errors.push("جدول علامات العدّ يتطلب صفاً واحداً على الأقل.");
      }
      return errors;

    case "blank_bar_chart_grid":
      if (!spec.categories?.length) {
        errors.push("شبكة الأعمدة البيانية الفارغة تتطلب تصنيفين على الأقل.");
      }
      return errors;

    case "large_number_line_arrows":
      if (spec.start === undefined || spec.end === undefined || !spec.pointers?.length) {
        errors.push("خط الأعداد الكبيرة يتطلب البداية والنهاية وسهماً واحداً على الأقل.");
      }
      return errors;

    case "solid_net":
      if (!new Set(["cube", "cuboid", "square_pyramid", "triangular_prism"]).has(spec.solid)) {
        errors.push(`نوع شبكة المجسم «${String(spec.solid)}» غير معتمد.`);
      }
      return errors;

    default:
      return null;
  }
}
