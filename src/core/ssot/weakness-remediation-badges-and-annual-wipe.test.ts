import { beforeEach, describe, expect, it } from "vitest";
import {
  clearWeaknessRemediationBadgesCacheForTests,
  computeWeaknessBadgeExpiryDateKey,
  isWeaknessBadgeActive,
  loadActiveWeaknessBadgesMapSSOT,
  recordWeaknessRemediationExecutionSSOT,
} from "./weakness-remediation-badges-ssot";
import { shouldRunScheduledAnnualStudentWipe } from "../supabase/annual-student-wipe-and-keepalive-server";

describe("weakness remediation cumulative badges & term auto-expiry", () => {
  beforeEach(() => {
    clearWeaknessRemediationBadgesCacheForTests();
  });

  it("expires Term 1 badges starting February 1 and keeps them active through January 31", () => {
    expect(computeWeaknessBadgeExpiryDateKey(1, "2026-12-25")).toBe("2027-02-01");
    expect(computeWeaknessBadgeExpiryDateKey(1, "2027-01-15")).toBe("2027-02-01");

    expect(isWeaknessBadgeActive({ expiresOnDateKey: "2027-02-01" }, "2026-12-25")).toBe(true);
    expect(isWeaknessBadgeActive({ expiresOnDateKey: "2027-02-01" }, "2027-01-31")).toBe(true);
    expect(isWeaknessBadgeActive({ expiresOnDateKey: "2027-02-01" }, "2027-02-01")).toBe(false);
    expect(isWeaknessBadgeActive({ expiresOnDateKey: "2027-02-01" }, "2027-02-10")).toBe(false);
  });

  it("expires Term 2 badges starting July 1 and keeps them active through June 30", () => {
    expect(computeWeaknessBadgeExpiryDateKey(2, "2027-02-15")).toBe("2027-07-01");
    expect(computeWeaknessBadgeExpiryDateKey(2, "2027-06-30")).toBe("2027-07-01");

    expect(isWeaknessBadgeActive({ expiresOnDateKey: "2027-07-01" }, "2027-06-30")).toBe(true);
    expect(isWeaknessBadgeActive({ expiresOnDateKey: "2027-07-01" }, "2027-07-01")).toBe(false);
  });

  it("accumulates execution badges (×1 -> ×2 -> ×3) without blocking repeats", () => {
    const lesson = { lessonKey: "slope_parallel", lessonTitleAr: "الميل والتوازي", errorPctAtTime: 65 };
    recordWeaknessRemediationExecutionSSOT({ gradeId: "prep-3", termNumber: 1, lessons: [lesson], nowDate: new Date("2026-11-10T10:00:00Z") });
    recordWeaknessRemediationExecutionSSOT({ gradeId: "prep-3", termNumber: 1, lessons: [lesson], nowDate: new Date("2026-12-01T10:00:00Z") });
    recordWeaknessRemediationExecutionSSOT({ gradeId: "prep-3", termNumber: 1, lessons: [lesson], nowDate: new Date("2026-12-25T10:00:00Z") });

    const activeDec = loadActiveWeaknessBadgesMapSSOT("prep-3", 1, "2026-12-25");
    expect(activeDec.slope_parallel.executions).toHaveLength(3);

    const activeFeb = loadActiveWeaknessBadgesMapSSOT("prep-3", 1, "2027-02-01");
    expect(activeFeb.slope_parallel).toBeUndefined();
  });
});

describe("scheduled annual student wipe gate (July 31)", () => {
  it("runs strictly once on July 31 when enabled", () => {
    expect(
      shouldRunScheduledAnnualStudentWipe({
        dateParts: { year: 2027, month: 7, day: 30, dateKey: "2027-07-30" },
        enabled: true,
        lastWipedYear: null,
      })
    ).toBe(false);

    expect(
      shouldRunScheduledAnnualStudentWipe({
        dateParts: { year: 2027, month: 7, day: 31, dateKey: "2027-07-31" },
        enabled: true,
        lastWipedYear: 2026,
      })
    ).toBe(true);

    expect(
      shouldRunScheduledAnnualStudentWipe({
        dateParts: { year: 2027, month: 7, day: 31, dateKey: "2027-07-31" },
        enabled: true,
        lastWipedYear: 2027,
      })
    ).toBe(false);

    expect(
      shouldRunScheduledAnnualStudentWipe({
        dateParts: { year: 2027, month: 7, day: 31, dateKey: "2027-07-31" },
        enabled: false,
        lastWipedYear: null,
      })
    ).toBe(false);

    expect(
      shouldRunScheduledAnnualStudentWipe({
        dateParts: { year: 2027, month: 8, day: 1, dateKey: "2027-08-01" },
        enabled: true,
        lastWipedYear: null,
      })
    ).toBe(false);
  });
});
