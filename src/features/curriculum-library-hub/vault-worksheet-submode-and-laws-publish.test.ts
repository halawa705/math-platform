import { beforeEach, describe, expect, it } from "vitest";
import {
  clearStudioStateStorageSSOT,
  saveStudioWorksheetSettingsSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";
import {
  filterVaultDocumentsForStudentGrade,
  type OvermathDriveArchivedRecord,
} from "./overmath-drive-folder-hierarchy";
import { resolveVaultWorksheetSubMode } from "./vault-worksheet-submode-badge-resolver";
import { collectActiveStudioRawSourcePayload } from "./vault-raw-reply-rehydrator";

function makeRecord(overrides: Partial<OvermathDriveArchivedRecord>): OvermathDriveArchivedRecord {
  return {
    id: overrides.id ?? "doc_1",
    titleAr: overrides.titleAr ?? "ورقة عمل",
    docKind: overrides.docKind ?? "worksheet",
    branchAr: "الجبر",
    gradeAr: "الصف الثالث الإعدادي",
    gradeId: "prep-3",
    termNumber: 1,
    pagesCount: 2,
    fontUsed: "Cairo 13pt",
    driveOwnerEmail: "overmath.math@gmail.com",
    driveFolderPathAr: "منصة الفارس / الترم الأول / أوراق العمل / الصف الثالث الإعدادي",
    syncStatus: "synced_in_drive",
    driveViewUrl: "/library?tab=archive&doc=doc_1",
    driveDownloadUrl: "/library?tab=archive&doc=doc_1",
    syncedAtIso: "2026-12-25T07:00:00Z",
    ...overrides,
  };
}

describe("vault worksheet sub-mode badges, student filter & raw payload collection", () => {
  beforeEach(() => {
    clearStudioStateStorageSSOT();
  });

  it("resolves explicit and legacy worksheet sub-modes accurately", () => {
    expect(
      resolveVaultWorksheetSubMode(makeRecord({ worksheetSubMode: "laws_encyclopedia" }))
    ).toBe("laws_encyclopedia");

    expect(
      resolveVaultWorksheetSubMode(
        makeRecord({
          titleAr: "موسوعة القوانين — الهندسة التحليلية",
        })
      )
    ).toBe("laws_encyclopedia");

    expect(
      resolveVaultWorksheetSubMode(
        makeRecord({
          titleAr: "ورقة عمل علاجية — تشابه المثلثات",
        })
      )
    ).toBe("weakness_remediation");

    expect(
      resolveVaultWorksheetSubMode(
        makeRecord({
          titleAr: "ورقة عمل — ع.م.أ و م.م.أ",
        })
      )
    ).toBe("concept_and_drills");

    expect(
      resolveVaultWorksheetSubMode(
        makeRecord({
          titleAr: "مرجع سريع",
          questions: [
            {
              id: "ws-laws-only-1",
              questionNumber: 1,
              kind: "essay_algebra",
              branchBadgeAr: "الهندسة",
              marks: 0,
              promptAr: "",
              modelAnswerAr: "",
              isLawsOnlyAnchor: true,
            },
          ],
        })
      )
    ).toBe("laws_encyclopedia");
  });

  it("filters ONLY laws_encyclopedia worksheets for student grade and term", () => {
    const docs: OvermathDriveArchivedRecord[] = [
      makeRecord({ id: "d1", titleAr: "موسوعة القوانين — الخط المستقيم", worksheetSubMode: "laws_encyclopedia", gradeId: "prep-3", termNumber: 1 }),
      makeRecord({ id: "d2", titleAr: "ورقة عمل علاجية — الميل", worksheetSubMode: "weakness_remediation", gradeId: "prep-3", termNumber: 1 }),
      makeRecord({ id: "d3", titleAr: "موسوعة القوانين — الدوال", worksheetSubMode: "laws_encyclopedia", gradeId: "prep-2", gradeAr: "الصف الثاني الإعدادي", termNumber: 1 }),
      makeRecord({ id: "d4", titleAr: "موسوعة القوانين — ترم 2", worksheetSubMode: "laws_encyclopedia", gradeId: "prep-3", termNumber: 2 }),
      makeRecord({ id: "d5", titleAr: "مذكرة درس", docKind: "booklet", gradeId: "prep-3", termNumber: 1 }),
    ];

    const prep3Term1Laws = filterVaultDocumentsForStudentGrade({
      records: docs,
      gradeId: "prep-3",
      category: "laws_encyclopedia",
      termNumber: 1,
    });
    expect(prep3Term1Laws.map((d) => d.id)).toEqual(["d1"]);
  });

  it("collects raw source payload matching the active worksheet sub-mode reply", () => {
    saveStudioWorksheetSettingsSSOT({
      activeWorksheetSubMode: "laws_encyclopedia",
      savedReply: "CONCEPT_REPLY",
      savedReplyLawsEncyclopedia: "LAWS_REPLY",
      savedReplyWeaknessRemediation: "REMEDIAL_REPLY",
    });

    const lawsPayload = collectActiveStudioRawSourcePayload({
      sourceTabId: "worksheet",
      branchId: "analytic_geometry",
      branchNameAr: "الهندسة التحليلية",
      gradeId: "prep-3",
      baseTitleAr: "موسوعة القوانين — الخط المستقيم",
    });
    expect(lawsPayload?.worksheetSubMode).toBe("laws_encyclopedia");
    expect(lawsPayload?.singleReply).toBe("LAWS_REPLY");

    saveStudioWorksheetSettingsSSOT({ activeWorksheetSubMode: "weakness_remediation" });
    const remedialPayload = collectActiveStudioRawSourcePayload({
      sourceTabId: "worksheet",
      branchId: "analytic_geometry",
      branchNameAr: "الهندسة التحليلية",
      gradeId: "prep-3",
      baseTitleAr: "ورقة عمل علاجية — الميل",
    });
    expect(remedialPayload?.worksheetSubMode).toBe("weakness_remediation");
    expect(remedialPayload?.singleReply).toBe("REMEDIAL_REPLY");
  });
});
