import { describe, expect, it } from "vitest";
import {
  computeCrossScriptNameSimilarity,
  evaluateStudentDuplicateMatch,
  type ExistingStudentForDedup,
} from "./student-strong-deduplication-filter";

const BASE_STUDENT: ExistingStudentForDedup = {
  student_code: "MATH-100201",
  alt_numeric_code: "100201",
  full_name: "أحمد محمد مصطفى",
  grade_id: "prep-3",
  phone: "01012345678",
  parent_phone: "01012345678",
  approval_status: "approved",
};

describe("student-strong-deduplication-filter", () => {
  it("blocks Arabic hamza/yaa spelling variants with same parent phone", () => {
    const res = evaluateStudentDuplicateMatch(
      {
        fullNameAr: "احمد محمد مصطفي",
        gradeId: "prep-3",
        parentPhone: "01012345678",
        isSiblingAccount: true,
      },
      [BASE_STUDENT]
    );
    expect(res.kind).toBe("duplicate_person");
  });

  it("blocks English transliteration of an existing Arabic student even with sibling flag", () => {
    const sim = computeCrossScriptNameSimilarity(
      "أحمد محمد مصطفى",
      "Ahmed Mohamed Mostafa"
    );
    expect(sim.isCrossScriptMatch).toBe(true);
    expect(sim.fullSim).toBeGreaterThanOrEqual(0.75);

    const res = evaluateStudentDuplicateMatch(
      {
        fullNameAr: "Ahmed Mohamed Mostafa",
        gradeId: "prep-3",
        parentPhone: "01012345678",
        isSiblingAccount: true,
      },
      [BASE_STUDENT]
    );
    expect(res.kind).toBe("duplicate_person");
  });

  it("blocks compound Arabic vs English name in same grade even with different phone", () => {
    const existing: ExistingStudentForDedup = {
      student_code: "MATH-200301",
      full_name: "عبد الرحمن علي حسن",
      grade_id: "sec-1",
      phone: "01111112222",
      parent_phone: "01111112222",
      approval_status: "approved",
    };
    const res = evaluateStudentDuplicateMatch(
      {
        fullNameAr: "Abdelrahman Aly Hassan",
        gradeId: "sec-1",
        parentPhone: "01299998888",
      },
      [existing]
    );
    expect(res.kind).toBe("duplicate_person");
  });

  it("blocks duplicate personal student phone even with completely different name", () => {
    const existing: ExistingStudentForDedup = {
      student_code: "MATH-300401",
      full_name: "يوسف طارق سمير",
      grade_id: "prep-2",
      phone: "01555667788",
      parent_phone: "01099887766",
      approval_status: "approved",
    };
    const res = evaluateStudentDuplicateMatch(
      {
        fullNameAr: "Youssef Tarek Samir",
        gradeId: "prep-2",
        parentPhone: "01022334455",
        studentPhone: "01555667788",
      },
      [existing]
    );
    expect(res.kind).toBe("duplicate_person");
  });

  it("asks for sibling flag then allows genuine twins sharing parent phone and grade", () => {
    const needsFlag = evaluateStudentDuplicateMatch(
      {
        fullNameAr: "كريم محمد مصطفى",
        gradeId: "prep-3",
        parentPhone: "01012345678",
        isSiblingAccount: false,
      },
      [BASE_STUDENT]
    );
    expect(needsFlag.kind).toBe("needs_sibling_flag");

    const allowed = evaluateStudentDuplicateMatch(
      {
        fullNameAr: "كريم محمد مصطفى",
        gradeId: "prep-3",
        parentPhone: "01012345678",
        isSiblingAccount: true,
      },
      [BASE_STUDENT]
    );
    expect(allowed.kind).toBe("allowed_sibling");
  });
});
