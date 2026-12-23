import { describe, expect, it } from "vitest";
import {
  hashStudentPinPbkdf2,
  verifyStudentPinPbkdf2,
} from "../src/core/auth/pbkdf2-student-pin-codec";
import { sanitizeTeacherIdentity } from "../src/math-pdf-core/ssot/pdf-teacher-branding-contract";

describe("unified supabase auth & branding contract", () => {
  it("hashes and verifies student PIN with PBKDF2-HMAC-SHA256 matching academy_nexus", async () => {
    const digest = await hashStudentPinPbkdf2("482917");
    expect(digest.pinSalt.length).toBeGreaterThan(10);
    expect(digest.pinHash.length).toBeGreaterThan(20);
    expect(await verifyStudentPinPbkdf2("482917", digest.pinHash, digest.pinSalt)).toBe(true);
    expect(await verifyStudentPinPbkdf2("٤٨٢٩١٧", digest.pinHash, digest.pinSalt)).toBe(true);
    expect(await verifyStudentPinPbkdf2("111111", digest.pinHash, digest.pinSalt)).toBe(false);
  });

  it("preserves optional registrationInviteCode and defaults requireApprovalWithoutInviteCode to true", () => {
    const defaultId = sanitizeTeacherIdentity({});
    expect(defaultId.requireApprovalWithoutInviteCode).toBe(true);
    expect(defaultId.registrationInviteCode).toBe("");

    const withCode = sanitizeTeacherIdentity({ registrationInviteCode: "  HALAWA2026  " });
    expect(withCode.registrationInviteCode).toBe("HALAWA2026");
    expect(withCode.requireApprovalWithoutInviteCode).toBe(true);
  });
});
