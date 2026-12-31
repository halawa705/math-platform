import { describe, it, expect } from "vitest";
import {
  verifyTeacherCredentials,
  createTeacherSessionToken,
  verifyTeacherSessionToken,
  base64UrlEncode,
  getHmacCryptoKey,
} from "../src/core/auth/teacher-auth-server-ssot";
import {
  createPinResetToken,
  createStudentSessionToken,
  verifyPinResetToken,
  verifyStudentSessionToken,
} from "../src/core/auth/student-auth-server-ssot";

describe("teacher-auth-server-ssot", () => {
  it("authenticates teacher with exact username and password", () => {
    expect(verifyTeacherCredentials("halawa", "halawa77")).toBe(true);
    expect(verifyTeacherCredentials("HALAWA", "halawa77")).toBe(true);
    expect(verifyTeacherCredentials(" halawa ", " halawa77 ")).toBe(true);
  });

  it("authenticates stealth trigger with password only", () => {
    expect(verifyTeacherCredentials("", "halawa77")).toBe(true);
    expect(verifyTeacherCredentials(null, "halawa77")).toBe(true);
  });

  it("rejects old default password, wrong password, or wrong username", () => {
    expect(verifyTeacherCredentials("halawa", "123451")).toBe(false);
    expect(verifyTeacherCredentials("halawa", "wrong-pass")).toBe(false);
    expect(verifyTeacherCredentials("other_user", "halawa77")).toBe(false);
    expect(verifyTeacherCredentials("", "")).toBe(false);
    expect(verifyTeacherCredentials("halawa", "")).toBe(false);
  });

  it("creates and verifies a valid HMAC session token", async () => {
    const token = await createTeacherSessionToken("teacher_halawa");
    expect(token).toBeDefined();
    expect(token).toContain(".");
    expect(await verifyTeacherSessionToken(token)).toBe(true);
  });

  it("rejects tampered, malformed, or missing-exp tokens", async () => {
    const validToken = await createTeacherSessionToken("teacher_halawa");
    const [payload, sig] = validToken.split(".");
    const tamperedToken = `${payload}.tampered${sig.slice(8)}`;

    expect(await verifyTeacherSessionToken(tamperedToken)).toBe(false);
    expect(await verifyTeacherSessionToken("invalid.token")).toBe(false);
    expect(await verifyTeacherSessionToken("")).toBe(false);
    expect(await verifyTeacherSessionToken(null)).toBe(false);

    const enc = new TextEncoder();
    const noExpPayload = base64UrlEncode(
      enc.encode(JSON.stringify({ sub: "teacher_halawa", role: "teacher" }))
    );
    const key = await getHmacCryptoKey(
      process.env.TEACHER_SESSION_SECRET ||
        process.env.NEXT_SERVER_JWT_SECRET ||
        "math_teacher_secure_hmac_secret_key_2026_halawa_unbreakable"
    );
    const noExpSig = base64UrlEncode(
      await crypto.subtle.sign("HMAC", key, enc.encode(noExpPayload))
    );
    expect(await verifyTeacherSessionToken(`${noExpPayload}.${noExpSig}`)).toBe(false);
  });

  it("creates and verifies student session tokens and single-purpose pin reset tokens", async () => {
    const studentToken = await createStudentSessionToken("MATH-1001", "prep-3");
    const session = await verifyStudentSessionToken(studentToken);
    expect(session).toEqual({ studentCode: "MATH-1001", gradeId: "prep-3" });

    const [sPayload, sSig] = studentToken.split(".");
    const flippedFirst = sSig[0] === "A" ? "B" : "A";
    expect(await verifyStudentSessionToken(`${sPayload}.${flippedFirst}${sSig.slice(1)}`)).toBeNull();

    const teacherToken = await createTeacherSessionToken("teacher_halawa");
    expect(await verifyStudentSessionToken(teacherToken)).toBeNull();

    const resetToken = await createPinResetToken("MATH-1001");
    expect(await verifyPinResetToken(resetToken, "MATH-1001")).toBe(true);
    expect(await verifyPinResetToken(resetToken, "math-1001")).toBe(true);
    expect(await verifyPinResetToken(resetToken, "MATH-9999")).toBe(false);
    expect(await verifyPinResetToken(studentToken, "MATH-1001")).toBe(false);
  });
});
