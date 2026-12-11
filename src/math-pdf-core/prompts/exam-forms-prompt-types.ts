/**
 * @file exam-forms-prompt-types.ts
 * @description الأنواع المشتركة لنطاق ومستوى وتدرج النماذج الامتحانية داخل الكور.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import type { MathDifficultyLevel } from "../ssot/math-difficulty-level-ssot";

export const MODULE_ID_EXAM_FORMS_PROMPT_TYPES =
  "exam_forms_prompt_types" as const;

export type ExamFormsScopeKind = "end_of_term" | "monthly_exam" | "custom_units_review";

export type ExamFormsDifficultyProfile =
  | MathDifficultyLevel
  | "foundational_gradual"
  | "standard_balanced"
  | "comprehensive_rigorous"
  | "olympiad_challenge";

export type ExamFormsProgressionMode = "uniform_equivalent" | "progressive_escalating";
