/**
 * @file drive-archive-studio-preview-controls.test.ts
 * @description اختبارات انحدار شاملة لتهيئة إعدادات معاينة الخزينة الكاملة، حفظ فروق الأسئلة والرسومات،
 * والتبديل الآمن للمصفوفة الكاملة عند الإضافة/الحذف/إعادة الترتيب.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PDF_PRINT_SETTINGS_SSOT,
  savePersistedPDFPrintSettingsSSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import {
  OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL,
  loadOvermathDriveArchive,
  saveDocumentToOvermathDriveVault,
  updateVaultRecordFullMetadata,
  type OvermathDriveArchivedRecord,
} from "./overmath-google-drive-vault";
import {
  applyQuestionPatchesToList,
  computeMinimalQuestionOverridePatches,
} from "./vault-raw-reply-rehydrator";
import {
  buildInitialVaultPreviewSettings,
  buildVaultQuestionPersistencePatch,
  resolveVaultRecordBranchId,
} from "./drive-archive-settings-initializer";

function makeQuestion(id: string, num: number, promptAr: string): PrintableMathQuestionItem {
  return {
    id,
    questionNumber: num,
    kind: "mcq",
    branchBadgeAr: "الجبر والفترات",
    marks: 2,
    promptAr,
    mcqChoicesAr: ["١", "٢", "٣", "٤"],
    correctMcqIndex: 1,
    modelAnswerAr: "٢",
    finalCanonicalAnswerAr: "٢",
    solutionStepsAr: ["خطوة أولى"],
  };
}

function makeRecord(overrides?: Partial<OvermathDriveArchivedRecord>): OvermathDriveArchivedRecord {
  return {
    id: "doc_test_1",
    titleAr: "مذكرة الدوال التربيعية",
    docKind: "booklet",
    branchAr: "الجبر والفترات",
    gradeAr: "الصف الثالث الإعدادي",
    gradeId: "prep-3",
    termNumber: 1,
    pagesCount: 4,
    fontUsed: "خط كايرو 12.5pt",
    driveOwnerEmail: OVERMATH_GOOGLE_DRIVE_ACCOUNT_EMAIL,
    driveFolderPathAr: "منصة الفارس / الترم الأول / المذكرات / الصف الثالث الإعدادي / عام - كل الوحدات",
    syncStatus: "synced_in_drive",
    driveViewUrl: "/library?tab=archive&doc=doc_test_1",
    driveDownloadUrl: "/library?tab=archive&doc=doc_test_1",
    syncedAtIso: new Date().toISOString(),
    ...overrides,
  };
}

describe("drive-archive studio preview controls", () => {
  const storageMap = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storageMap.set(k, v);
    },
    removeItem: (k: string) => {
      storageMap.delete(k);
    },
    clear: () => {
      storageMap.clear();
    },
  };

  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal("window", {
      localStorage: mockLocalStorage,
      dispatchEvent: vi.fn(),
    });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("merges saved settings with defaults, respects defaultAnswerMode, and falls back to persisted custom watermark image", () => {
    savePersistedPDFPrintSettingsSSOT({
      ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      watermarkMode: "custom_image",
      watermarkImageDataUrl: "data:image/png;base64,PERSISTED_IMG",
    });

    const record = makeRecord({
      settings: {
        ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        fontFamilyId: "almarai",
        colorThemeId: "emerald_moasser",
        answerVisibilityMode: "questions_only",
        watermarkMode: "custom_image",
        watermarkEnabled: true,
        watermarkImageDataUrl: undefined,
        customDocumentTitle: "عنوان محفوظ",
      },
    });

    const init = buildInitialVaultPreviewSettings(record, "answer_key_only");
    expect(init.fontFamilyId).toBe("almarai");
    expect(init.colorThemeId).toBe("emerald_moasser");
    expect(init.answerVisibilityMode).toBe("answer_key_only");
    expect(init.customDocumentTitle).toBe("عنوان محفوظ");
    expect(init.watermarkImageDataUrl).toBe("data:image/png;base64,PERSISTED_IMG");
  });

  it("resolves branchId from rawSourcePayload first, then Arabic branch name, then fallback", () => {
    expect(
      resolveVaultRecordBranchId(
        makeRecord({
          branchAr: "أي اسم",
          rawSourcePayload: {
            sourceTabId: "booklet",
            branchId: "calculus",
            branchNameAr: "التفاضل والتكامل",
          },
        })
      )
    ).toBe("calculus");

    expect(resolveVaultRecordBranchId(makeRecord({ branchAr: "حساب المثلثات" }))).toBe("trigonometry");
    expect(resolveVaultRecordBranchId(makeRecord({ branchAr: "فرع غير معروف" }))).toBe("plane_geometry");
  });

  it("computes and reapplies minimal patches including MCQ choices, solution steps, and figure scale", () => {
    const q1 = makeQuestion("q-1", 1, "احسب قيمة س");
    const q2 = makeQuestion("q-2", 2, "أوجد مساحة المثلث");

    const editedQ1: PrintableMathQuestionItem = {
      ...q1,
      promptAr: "احسب قيمة س بدقة",
      mcqChoicesAr: ["٥", "٦", "٧", "٨"],
      solutionStepsAr: ["خطوة ١", "خطوة ٢"],
      figureScaleOverride: 1.25,
      rawSvgMarkup: "<svg></svg>",
    };

    const patches = computeMinimalQuestionOverridePatches([q1, q2], [editedQ1, q2]);
    expect(patches).toBeDefined();
    expect(patches?.["q-2"]).toBeUndefined();
    expect(patches?.["q-1"]?.mcqChoicesAr).toEqual(["٥", "٦", "٧", "٨"]);
    expect(patches?.["q-1"]?.solutionStepsAr).toEqual(["خطوة ١", "خطوة ٢"]);
    expect(patches?.["q-1"]?.figureScaleOverride).toBe(1.25);

    const reapplied = applyQuestionPatchesToList([q1, q2], patches);
    expect(reapplied[0].promptAr).toBe("احسب قيمة س بدقة");
    expect(reapplied[0].mcqChoicesAr).toEqual(["٥", "٦", "٧", "٨"]);
    expect(reapplied[0].rawSvgMarkup).toBe("<svg></svg>");
    expect(reapplied[1].promptAr).toBe("أوجد مساحة المثلث");
  });

  it("uses minimal patches when IDs/order match, and switches to full questions array when structurally edited", () => {
    const q1 = makeQuestion("q-1", 1, "سؤال ١");
    const q2 = makeQuestion("q-2", 2, "سؤال ٢");
    const rawRecord = makeRecord({
      rawSourcePayload: {
        sourceTabId: "exam",
        branchId: "algebra",
        branchNameAr: "الجبر والفترات",
        singleReply: "raw",
      },
    });

    const patchSameOrder = buildVaultQuestionPersistencePatch({
      record: rawRecord,
      rehydratedBaseQuestions: [q1, q2],
      currentQuestions: [{ ...q1, promptAr: "سؤال ١ معدل" }, q2],
    });
    expect(patchSameOrder.clearRawSourcePayload).toBeUndefined();
    expect(patchSameOrder.questions).toBeUndefined();
    expect(patchSameOrder.questionPatchesById?.["q-1"]?.promptAr).toBe("سؤال ١ معدل");

    const q3 = makeQuestion("q-3", 3, "سؤال جديد");
    const patchStructural = buildVaultQuestionPersistencePatch({
      record: rawRecord,
      rehydratedBaseQuestions: [q1, q2],
      currentQuestions: [q1, q3],
    });
    expect(patchStructural.clearRawSourcePayload).toBe(true);
    expect(patchStructural.questionPatchesById).toBeUndefined();
    expect(patchStructural.questions).toHaveLength(2);
    expect(patchStructural.questions?.[1].id).toBe("q-3");
  });

  it("persists updated pagesCount, fontUsed, settings, and clears rawSourcePayload on structural update", () => {
    const saved = saveDocumentToOvermathDriveVault({
      titleAr: "اختبار الجبر",
      docKind: "exam",
      branchAr: "الجبر والفترات",
      gradeAr: "الصف الثالث الإعدادي",
      pagesCount: 2,
      fontUsed: "خط كايرو 12pt",
      rawSourcePayload: {
        sourceTabId: "exam",
        branchId: "algebra",
        branchNameAr: "الجبر والفترات",
        singleReply: "raw text",
      },
    });

    const updated = updateVaultRecordFullMetadata(saved.id, {
      pagesCount: 5,
      fontUsed: "خط المراعي 14pt",
      clearRawSourcePayload: true,
      questionPatchesById: undefined,
      questions: [makeQuestion("q-new", 1, "سؤال بديل")],
      settings: {
        ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        fontFamilyId: "almarai",
        exactFontSizePt: 14,
        answerVisibilityMode: "questions_with_answers",
      },
    });

    expect(updated?.pagesCount).toBe(5);
    expect(updated?.fontUsed).toBe("خط المراعي 14pt");
    expect(updated?.rawSourcePayload).toBeUndefined();
    expect(updated?.questions).toHaveLength(1);
    expect(updated?.settings?.fontFamilyId).toBe("almarai");
    expect(loadOvermathDriveArchive()[0].pagesCount).toBe(5);
  });

  it("renames a saved vault record inline while preserving rawSourcePayload and settings", () => {
    const saved = saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة تدريبية قديمة",
      docKind: "exam_forms",
      branchAr: "الأعداد والعمليات عليها",
      gradeAr: "الصف الثالث الإعدادي",
      pagesCount: 18,
      fontUsed: "خط ريدكس برو 12pt",
      rawSourcePayload: {
        sourceTabId: "forms",
        branchId: "numbers",
        branchNameAr: "الأعداد والعمليات عليها",
        formsCount: 9,
        singleReply: "raw forms text",
      },
      settings: {
        ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        colorThemeId: "math_teal",
        customDocumentTitle: "مراجعة تدريبية قديمة",
      },
    });

    const renamed = updateVaultRecordFullMetadata(saved.id, {
      titleAr: "نماذج الوزارة من 1 إلى 9",
    });

    expect(renamed?.titleAr).toBe("نماذج الوزارة من 1 إلى 9");
    expect(renamed?.settings?.customDocumentTitle).toBe("نماذج الوزارة من 1 إلى 9");
    expect(renamed?.settings?.colorThemeId).toBe("math_teal");
    expect(renamed?.rawSourcePayload?.singleReply).toBe("raw forms text");
    expect(loadOvermathDriveArchive()[0].titleAr).toBe("نماذج الوزارة من 1 إلى 9");
  });
});
