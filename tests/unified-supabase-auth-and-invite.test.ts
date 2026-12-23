import { describe, expect, it } from "vitest";
import {
  hashStudentPinPbkdf2,
  verifyStudentPinPbkdf2,
} from "../src/core/auth/pbkdf2-student-pin-codec";
import { sanitizeTeacherIdentity } from "../src/math-pdf-core/ssot/pdf-teacher-branding-contract";
import { sendOwnerTelegramPendingRegistrationAlert } from "../src/core/notifications/owner-telegram-registration-alert-sender";
import { isExamExpiringUnder24Hours } from "../src/core/notifications/exam-expiry-24h-alert-runner";

describe("unified supabase auth, branding & alerts contract", () => {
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

  it("skips Telegram owner registration alert silently when TELEGRAM_BOT_TOKEN is unset", async () => {
    const prev = process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_BOT_TOKEN;
    const sent = await sendOwnerTelegramPendingRegistrationAlert({
      fullNameAr: "أحمد علي",
      gradeNameAr: "الصف الثالث الإعدادي",
      phone: "01012345678",
      altNumericCode: "654321",
    });
    if (prev !== undefined) process.env.TELEGRAM_BOT_TOKEN = prev;
    expect(sent).toBe(false);
  });

  it("detects exams expiring within 24 hours accurately", () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    expect(
      isExamExpiringUnder24Hours(
        { status: "active", is_published: true, expires_at: "2026-12-23T22:00:00Z" },
        now
      ).expiringSoon
    ).toBe(true);
    expect(
      isExamExpiringUnder24Hours(
        { status: "active", is_published: true, expires_at: "2026-12-26T12:00:00Z" },
        now
      ).expiringSoon
    ).toBe(false);
  });
});
