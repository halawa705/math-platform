import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildCanonicalVaultFileTitle,
  buildOvermathDriveFolderSegments,
  filterVaultDocumentsForStudentGrade,
  loadOvermathDriveArchive,
  saveDocumentToOvermathDriveVault,
  updateVaultRecordFullMetadata,
} from "@/features/curriculum-library-hub/overmath-google-drive-vault";
import {
  computeMinimalQuestionOverridePatches,
  rehydrateFromRawSourcePayload,
  rehydrateVaultRecordToPrintableContent,
  type VaultRawNotebookSourcePayload,
} from "@/features/curriculum-library-hub/vault-raw-reply-rehydrator";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";

function createMockStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

describe("Ultra-Light Raw Reply Cloud Vault & Drive Folder Hierarchy", () => {
  beforeEach(() => {
    const storage = createMockStorage();
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent: vi.fn(),
    });
  });

  it("organizes Google Drive folders strictly as منصة الفارس / Term / Category / Grade / Unit and embeds unit in filename", () => {
    expect(buildOvermathDriveFolderSegments(1, "booklet", "الصف الثالث الإعدادي", "الوحدة الأولى: العلاقات")).toEqual([
      "منصة الفارس",
      "الترم الأول",
      "المذكرات",
      "الصف الثالث الإعدادي",
      "الوحدة الأولى: العلاقات",
    ]);
    expect(buildOvermathDriveFolderSegments(2, "monthly_review", "الصف الثاني الإعدادي")).toEqual([
      "منصة الفارس",
      "الترم الثاني",
      "المراجعات الشهرية",
      "الصف الثاني الإعدادي",
      "عام - كل الوحدات",
    ]);
    expect(buildOvermathDriveFolderSegments(2, "final_review", "الصف الأول الإعدادي", "الجبر")).toEqual([
      "منصة الفارس",
      "الترم الثاني",
      "المراجعات النهائية",
      "الصف الأول الإعدادي",
      "الجبر",
    ]);
    expect(buildOvermathDriveFolderSegments(1, "worksheet", "الصف السادس الابتدائي", "الوحدة 2")).toEqual([
      "منصة الفارس",
      "الترم الأول",
      "أوراق العمل",
      "الصف السادس الابتدائي",
      "الوحدة 2",
    ]);
    expect(buildOvermathDriveFolderSegments(2, "exam", "الصف الثالث الإعدادي")).toEqual([
      "منصة الفارس",
      "الترم الثاني",
      "الاختبارات",
      "الصف الثالث الإعدادي",
      "عام - كل الوحدات",
    ]);
    expect(buildOvermathDriveFolderSegments(2, "exam_forms", "الصف الثالث الإعدادي", "الوحدة الأولى")).toEqual([
      "منصة الفارس",
      "الترم الثاني",
      "النماذج الامتحانية",
      "الصف الثالث الإعدادي",
      "الوحدة الأولى",
    ]);
    expect(buildCanonicalVaultFileTitle("مذكرة جبر", "الوحدة الأولى")).toBe("مذكرة جبر — [الوحدة الأولى]");
    expect(buildCanonicalVaultFileTitle("مراجعة الوحدة الأولى", "الوحدة الأولى")).toBe("مراجعة الوحدة الأولى");
  });

  it("overwrites existing vault records cleanly without duplicates and hides both exam & exam_forms from students", () => {
    const first = saveDocumentToOvermathDriveVault({
      titleAr: "مذكرة الدوال",
      docKind: "booklet",
      branchAr: "الجبر",
      gradeAr: "الصف الثالث الإعدادي",
      gradeId: "prep-3",
      unitAr: "الوحدة الأولى",
      termNumber: 1,
      pagesCount: 2,
      fontUsed: "Cairo 12.5pt",
    });
    updateVaultRecordFullMetadata(first.id, {
      externalDriveFileId: "drive_file_123",
      externalDriveUrl: "https://drive.google.com/file/d/drive_file_123/view",
    });
    const reSaved = saveDocumentToOvermathDriveVault({
      titleAr: "مذكرة الدوال",
      docKind: "booklet",
      branchAr: "الجبر",
      gradeAr: "الصف الثالث الإعدادي",
      gradeId: "prep-3",
      unitAr: "الوحدة الأولى",
      termNumber: 1,
      pagesCount: 3,
      fontUsed: "Cairo 13pt",
    });
    expect(reSaved.id).toBe(first.id);
    expect(reSaved.externalDriveFileId).toBe("drive_file_123");
    expect(loadOvermathDriveArchive().length).toBe(1);

    const formsDoc = saveDocumentToOvermathDriveVault({
      titleAr: "نماذج شهر أكتوبر",
      docKind: "exam_forms",
      branchAr: "الجبر",
      gradeAr: "الصف الثالث الإعدادي",
      gradeId: "prep-3",
      termNumber: 1,
      pagesCount: 2,
      fontUsed: "Cairo 12.5pt",
    });
    expect(formsDoc.docKind).toBe("exam_forms");
    const studentVisible = filterVaultDocumentsForStudentGrade({
      records: loadOvermathDriveArchive(),
      gradeId: "prep-3",
      termNumber: 1,
    });
    expect(studentVisible.map((r) => r.id)).toEqual([first.id]);
  });

  it("rehydrates Exam Forms, Single Exam, and Worksheet from raw replies + manual patches and strips heavy fields", () => {
    const formsReply = `=== [FORM: 1] | النموذج: أ ===
=== [QUESTION: 1] | النوع: MCQ | الدرس: الأسس | الدرجة: 1 ===
النص: ما قيمة $2^{3}$؟
البدائل: (أ) 6 | (ب) 8 | (جـ) 9 | (د) 4
الإجابة_الصحيحة: ب
البرهان_والخطوات: $2^{3}=8$

=== [FORM: 2] | النموذج: ب ===
=== [QUESTION: 1] | النوع: ESSAY | الدرس: الأسس | الدرجة: 3 ===
النص: اختصر $3^{2} \\times 3^{3}$.
الإجابة_الصحيحة: $243$
البرهان_والخطوات: $3^{2+3}=3^{5}=243$`;

    const rawPayload: VaultRawNotebookSourcePayload = {
      sourceTabId: "forms",
      branchId: "algebra",
      branchNameAr: "الجبر",
      gradeId: "prep-3",
      baseTitleAr: "مراجعة — 3ع - الجبر",
      formsCount: 2,
      singleReply: formsReply,
      notationLanguage: "english",
      numeralMode: "western",
      essayAnswerLinesCount: 2,
    };

    const baseRehydrated = rehydrateFromRawSourcePayload(rawPayload);
    expect(baseRehydrated.forms?.length).toBe(2);
    expect(baseRehydrated.questions.length).toBe(2);

    const editedQuestions = baseRehydrated.questions.map((q, idx) =>
      idx === 1 ? { ...q, finalCanonicalAnswerAr: "$3^{5} = 243$" } : q
    );
    const patches = computeMinimalQuestionOverridePatches(baseRehydrated.questions, editedQuestions);
    expect(patches).toBeDefined();
    expect(Object.keys(patches!).length).toBe(1);

    const heavySettings = {
      ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      watermarkImageDataUrl: "data:image/png;base64," + "A".repeat(4000),
    };
    const saved = saveDocumentToOvermathDriveVault({
      titleAr: "مراجعة — 3ع - الجبر",
      docKind: "exam",
      branchAr: "الجبر",
      gradeAr: "الصف الثالث الإعدادي",
      gradeId: "prep-3",
      termNumber: 1,
      pagesCount: 4,
      fontUsed: "Cairo 12.5pt",
      rawSourcePayload: rawPayload,
      questionPatchesById: patches,
      questions: editedQuestions,
      settings: heavySettings,
      htmlContent: "<div>" + "X".repeat(5000) + "</div>",
    });

    expect(saved.questions).toBeUndefined();
    expect(saved.htmlContent).toBeUndefined();
    expect(saved.settings?.watermarkImageDataUrl).toBeUndefined();
    expect(saved.driveFolderPathAr).toBe("منصة الفارس / الترم الأول / الاختبارات / الصف الثالث الإعدادي / عام - كل الوحدات");

    const restored = rehydrateVaultRecordToPrintableContent(saved);
    expect(restored.forms?.length).toBe(2);
    expect(restored.questions.length).toBe(2);
    expect(restored.questions[1].finalCanonicalAnswerAr).toBe("$3^{5} = 243$");

    // Single Exam rehydration
    const examRehydrated = rehydrateFromRawSourcePayload({
      sourceTabId: "exam",
      branchId: "algebra",
      branchNameAr: "الجبر",
      gradeId: "prep-3",
      singleReply: `=== [QUESTION: 1] | النوع: MCQ | الدرس: المعادلات | الدرجة: 1 ===\nالنص: إذا كان $x+1=5$ فإن $x=$\nالبدائل: (أ) 3 | (ب) 4 | (جـ) 5 | (د) 6\nالإجابة_الصحيحة: ب`,
    });
    expect(examRehydrated.questions.length).toBe(1);
    expect(examRehydrated.forms).toBeUndefined();
  });

  it("keeps full backward compatibility for legacy archived records that only store questions", () => {
    const legacy = rehydrateVaultRecordToPrintableContent({
      questions: [
        {
          id: "legacy-1",
          questionNumber: 1,
          kind: "essay_algebra",
          branchBadgeAr: "الجبر",
          marks: 2,
          promptAr: "سؤال قديم محفوظ",
          modelAnswerAr: "$5$",
        },
      ],
    });
    expect(legacy.questions.length).toBe(1);
    expect(legacy.questions[0].promptAr).toBe("سؤال قديم محفوظ");
    expect(legacy.forms).toBeUndefined();
  });
});
