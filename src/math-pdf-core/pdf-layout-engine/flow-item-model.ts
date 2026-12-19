/**
 * @file flow-item-model.ts
 * @description نموذج «الكائن المرن» للتدفق: كل فكرة/قاعدة/مثال/تدريب/فاصل/جدول هو FlowItem مستقل له عرض (كامل أو عمود)،
 * وتتألف الصفحة من مقاطع: مقطع بعرض كامل، أو مقطع أعمدة متوازنة (يمين ثم يسار بترتيب القراءة).
 */

import type { PrintableMathQuestionItem } from "./a4-vector-html-sheet-renderer";
import type { PageOrientationMode } from "../ssot/pdf-print-settings-ssot";
import { isCompactTextbookMcqQuestion } from "./compact-textbook-mcq-row";

export const MODULE_ID_FLOW_ITEM_MODEL = "flow_item_model" as const;

export interface FlowSolutionSlice {
  /** فهرس أول خطوة معروضة (0 = رأس البطاقة بسؤالها وشكلها). */
  readonly from: number;
  /** فهرس يلي آخر خطوة معروضة (حصري). */
  readonly to: number;
  readonly total: number;
  /** يحدد ما إذا كانت البطاقة تمثل ذيل الحل في الصفحة التالية (حتى عندما يبدأ الذيل من الخطوة 0 بعد فصل نص السؤال وحده في الرأس). */
  readonly isTail?: boolean;
  /** يحدد ما إذا كانت خطوات الحل مستكملة في الصفحة التالية (لتمييز الرأس عن النهاية). */
  readonly isContinuedOnNextPage?: boolean;
}

export type FlowItem =
  | {
      readonly id: string;
      readonly kind: "idea_capsule";
      readonly span: "full";
      readonly anchorQuestion: PrintableMathQuestionItem;
      readonly ideaIndex: number;
      readonly requiresLandscapePage?: boolean;
    }
  | {
      readonly id: string;
      readonly kind: "question";
      readonly span: "full" | "column";
      readonly question: PrintableMathQuestionItem;
      /** ترقيم السؤال المحلي داخل القسم في القالب المدرسي (مثلاً: 1، 2، 3...). */
      readonly sectionLocalNumber?: number;
      /** شريحة من خطوات الحل لبطاقة مقسومة بين صفحتين (غير معرّفة = البطاقة كاملة). الخطوة لا تُجزَّأ أبداً. */
      readonly solutionSlice?: FlowSolutionSlice;
      /** إخفاء الحل حتى لو كانت النسخة مع الإجابات (تستخدم لنسخة الطالب أولاً). */
      readonly forceHideSolution?: boolean;
      /** بطاقة حل منفصلة في نهاية المذكرة (تظهر شارة إجابة سؤال X). */
      readonly isAnswerCard?: boolean;
      /** مثال توضيحي محلول (مصحوب بحل مفصل). */
      readonly isWorkedExample?: boolean;
      /** سؤال تدريب طالب («حاول بنفسك») داخل الفكرة في القالب المدرسي الحديث. */
      readonly isPracticeDrill?: boolean;
      /** رقم الفكرة التابع لها السؤال/المثال إن وجد. */
      readonly ideaIndex?: number;
      readonly requiresLandscapePage?: boolean;
    }
  | { readonly id: string; readonly kind: "idea_divider"; readonly span: "full"; readonly ideaIndex: number }
  | {
      readonly id: string;
      readonly kind: "exam_section_banner";
      readonly span: "full";
      readonly sectionOrdinalArabic: string;
      readonly sectionTitleArabic: string;
      readonly questionsCount: number;
    }
  | {
      readonly id: string;
      readonly kind: "official_practice_header";
      readonly span: "full";
      readonly titleArabic: string;
      readonly countBadgeArabic: string;
      readonly isHomework?: boolean;
    }
  | { readonly id: string; readonly kind: "exam_wish_banner"; readonly span: "full" }
  | {
      readonly id: string;
      readonly kind: "answer_section_banner";
      readonly span: "full";
      readonly titleArabic: string;
      readonly subtitleArabic?: string;
    }
  | {
      readonly id: string;
      readonly kind: "mcq_answer_key";
      readonly span: "full";
      readonly displayNumberByQuestionId?: Readonly<Record<string, number>>;
    }
  | {
      readonly id: string;
      readonly kind: "mcq_explanation_pair";
      readonly span: "full";
      readonly entries: readonly {
        readonly question: PrintableMathQuestionItem;
        readonly displayNumber: number;
      }[];
    }
  | { readonly id: string; readonly kind: "accreditation_footer"; readonly span: "full" }
  | {
      readonly id: string;
      readonly kind: "editorial_ribbon_banner";
      readonly span: "full";
      readonly titleArabic: string;
    }
  | {
      readonly id: string;
      readonly kind: "editorial_sub_banner";
      readonly span: "full";
      readonly badgeLabelAr: string;
      readonly instructionAr?: string;
    }
  | {
      readonly id: string;
      readonly kind: "editorial_practice_divider";
      readonly span: "full";
      readonly hasPrecedingWorkedExamples: boolean;
      readonly ideaIndex?: number;
    }
  | {
      readonly id: string;
      readonly kind: "editorial_question_group";
      readonly span: "full";
      readonly isContinuationTail?: boolean;
      readonly hideSolutionStrip?: boolean;
      readonly requiresLandscapePage?: boolean;
      readonly slots: readonly {
        readonly question: PrintableMathQuestionItem;
        readonly displayNumber: number;
        readonly isSolved: boolean;
        readonly isPracticeDrill?: boolean;
        readonly isContinuedOnNextPage?: boolean;
        readonly stepOffset?: number;
        readonly totalStepsCount?: number;
      }[];
    };

export type FlowPageSegment =
  | { readonly kind: "full"; readonly item: FlowItem; readonly heightPx: number }
  | {
      readonly kind: "columns";
      readonly rightItems: readonly FlowItem[];
      readonly leftItems: readonly FlowItem[];
      readonly heightPx: number;
    };

export interface FlowPage {
  readonly pageNumber: number;
  readonly isFirstPage: boolean;
  readonly pageOrientation?: PageOrientationMode;
  /** ما إذا كانت الترويسة الأولى في وضعها الرشيق الموفر للمساحة تلقائياً. */
  readonly isHeaderCompact?: boolean;
  readonly segments: readonly FlowPageSegment[];
  readonly usedHeightPx: number;
  readonly budgetHeightPx: number;
  /** المسافة الفعلية بين الكائنات بعد توزيع الفراغ المتبقي. */
  readonly gapPx: number;
  /** الارتفاع المستهدف للبطاقات الممدَّدة فقط (id ← px)؛ البطاقة غير المذكورة تبقى بارتفاعها المقاس. */
  readonly targetHeightPxById: Readonly<Record<string, number>>;
  /** تقليص طوعي لسطور الحل الفارغة في حالة الاحتواء المرن (-18px/سطر لرفع امتلاء الصفحة). */
  readonly trimmedLinesById?: Readonly<Record<string, number>>;
  /** صحيح إن لم يتسع محتوى الصفحة لميزانيتها (كائن أطول من الصفحة) — يُبلَّغ عنه ولا يُخفى. */
  readonly overflowsBudget: boolean;
}

/** مفتاح الارتفاع المقاس لكائن سؤال إذا عُرض بعرض الصفحة كاملاً (يُستخدم للسؤال الوحيد في مقطع الأعمدة). */
export function fullWidthHeightKey(itemId: string): string {
  return `${itemId}::full`;
}

/** البطاقات التي يجوز تمديدها لملء الفراغ: الأسئلة البطاقية وصفوف القالب الحديث (أسطر اختر المدمجة والكبسولات والفواصل تبقى بارتفاعها الرشيق). */
export function isStretchableFlowItem(item: FlowItem): boolean {
  if (item.kind === "editorial_question_group") return true;
  if (item.kind !== "question") return false;
  if (isCompactTextbookMcqQuestion(item.question, item.isAnswerCard)) return false;
  return true;
}

/** ارتفاع تقديري قبل اكتمال القياس الحي فقط. */
export function fallbackFlowItemHeightPx(item: FlowItem): number {
  switch (item.kind) {
    case "idea_capsule": return 98;
    case "idea_divider": return 22;
    case "exam_section_banner": return 38;
    case "official_practice_header": return 34;
    case "exam_wish_banner": return 32;
    case "answer_section_banner": return 48;
    case "mcq_answer_key": return 260;
    case "mcq_explanation_pair": return 115;
    case "accreditation_footer": return 95;
    case "editorial_ribbon_banner": return 34;
    case "editorial_sub_banner": return 30;
    case "editorial_practice_divider": return 34;
    case "editorial_question_group": return 210;
    case "question":
      return isCompactTextbookMcqQuestion(item.question, item.isAnswerCard) ? 56 : 190;
    default: return 190;
  }
}

/** يسقط الصفحة الختامية إن كانت لا تحوي سوى تذييل الاعتماد وحده (بلا أسئلة أو مفاتيح إجابة) لمنع ورقة أخيرة شبه فارغة. */
export function dropTrailingAccreditationOnlyPage(pages: readonly FlowPage[]): readonly FlowPage[] {
  if (pages.length <= 1) return pages;
  const last = pages[pages.length - 1];
  const isOnlyAccreditation =
    last.segments.length > 0 &&
    last.segments.every((seg) => seg.kind === "full" && seg.item.kind === "accreditation_footer");
  return isOnlyAccreditation ? pages.slice(0, -1) : pages;
}

