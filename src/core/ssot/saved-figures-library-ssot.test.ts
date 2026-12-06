/**
 * @file saved-figures-library-ssot.test.ts
 * @description اختبارات مكتبة الرسومات المعتمدة المحفوظة (`saved-figures-library-ssot.ts`)
 * وحفظ قفل الرسم (`isFigureLocked`) عبر تحويل الأسئلة.
 */

import { describe, expect, it } from "vitest";
import {
  deleteFigureFromLibrarySSOT,
  detectSavedFigureCategory,
  loadSavedFiguresLibrarySSOT,
  renameFigureInLibrarySSOT,
  saveFigureToLibrarySSOT,
} from "./saved-figures-library-ssot";
import { convertQuestionAssessmentIRToPrintableItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { QuestionAssessmentIR } from "@math-pdf-core/ir/question-assessment-ir";

describe("Saved Figures Library SSOT & Figure Lock", () => {
  it("saves, categorizes, lists, and deletes figures cleanly", () => {
    const triRec = saveFigureToLibrarySSOT({
      titleAr: "مثلث قائم 6-8-10",
      geometryFigure: {
        figureId: "f_tri",
        familyId: "triangle_family",
        branchId: "triangle_right_pythagoras",
        titleArabic: "مثلث قائم",
        notationLanguage: "english",
        vertices: [
          { id: "A", label: "A", position: { x: 0, y: 0 } },
          { id: "B", label: "B", position: { x: 6, y: 0 } },
          { id: "C", label: "C", position: { x: 0, y: 8 } },
        ],
        segments: [],
        angles: [],
      },
    });
    expect(triRec.categoryId).toBe("geometry");

    const graphRec = saveFigureToLibrarySSOT({
      titleAr: "دالة تربيعية",
      graphSpec: {
        xMin: -4,
        xMax: 4,
        yMin: -4,
        yMax: 6,
        functions: [{ kind: "quadratic", a: 1, b: 0, c: -1 }],
        points: [],
      },
    });
    expect(graphRec.categoryId).toBe("graph");

    expect(
      detectSavedFigureCategory({
        rawSvgMarkup: "<svg><text>مخطط الصندوق والطرفين</text></svg>",
      })
    ).toBe("statistics");

    const list = loadSavedFiguresLibrarySSOT();
    expect(list.some((r) => r.id === triRec.id)).toBe(true);
    expect(list.some((r) => r.id === graphRec.id)).toBe(true);

    const renamed = renameFigureInLibrarySSOT(triRec.id, "مثلث قائم معدل");
    expect(renamed.find((r) => r.id === triRec.id)?.titleAr).toBe("مثلث قائم معدل");

    const afterDelete = deleteFigureFromLibrarySSOT(triRec.id);
    expect(afterDelete.some((r) => r.id === triRec.id)).toBe(false);
    deleteFigureFromLibrarySSOT(graphRec.id);
  });

  it("preserves isFigureLocked when converting QuestionAssessmentIR to PrintableMathQuestionItem", () => {
    const q: QuestionAssessmentIR = {
      questionId: "q_locked_1",
      displayOrderNumber: 1,
      branchId: "plane_geometry",
      unitId: "u1",
      lessonId: "l1",
      lessonTitleArabic: "فيثاغورس",
      patternKind: "mcq",
      cognitiveDepth: "direct_application",
      allocatedMarks: 1,
      estimatedSolveMinutes: 2,
      promptArabic: "أوجد طول الوتر",
      mcqChoicesArabic: ["5", "6", "7", "8"],
      correctMcqChoiceIndex: 0,
      modelSolutionStepsArabic: ["5"],
      finalCanonicalAnswerArabic: "5",
      isFigureLocked: true,
    };

    const printable = convertQuestionAssessmentIRToPrintableItem(q, "الهندسة");
    expect(printable.isFigureLocked).toBe(true);
  });
});
