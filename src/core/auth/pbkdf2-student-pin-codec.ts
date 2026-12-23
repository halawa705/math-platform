/**
 * @file pbkdf2-student-pin-codec.ts
 * @description تشفير وفحص الرقم السري للطالب بخوارزمية PBKDF2-HMAC-SHA256 (10,000 دورة، 32 بايت)
 * متطابقة 100% بالبايت مع `Pbkdf2PinHashAndVerifier` في تطبيقات `academy_nexus`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 100 سطر).
 */

export const MODULE_ID_PBKDF2_STUDENT_PIN_CODEC =
  "pbkdf2_student_pin_codec" as const;

export const PBKDF2_ITERATIONS = 10000 as const;
export const PBKDF2_KEY_BYTES = 32 as const;
export const PBKDF2_SALT_BYTES = 16 as const;

export interface SaltedStudentPinDigest {
  readonly pinHash: string;
  readonly pinSalt: string;
}

function normalizePinDigits(rawPin: string): string {
  return rawPin
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .trim();
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function constantTimeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function derivePbkdf2Bytes(
  normalizedPin: string,
  salt: Uint8Array
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(normalizedPin),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as Uint8Array<ArrayBuffer>,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    PBKDF2_KEY_BYTES * 8
  );
  return new Uint8Array(bits);
}

export async function hashStudentPinPbkdf2(
  rawPin: string
): Promise<SaltedStudentPinDigest> {
  const normalized = normalizePinDigits(rawPin);
  const salt = new Uint8Array(PBKDF2_SALT_BYTES);
  crypto.getRandomValues(salt);
  const hashBytes = await derivePbkdf2Bytes(normalized, salt);
  return {
    pinSalt: bytesToBase64(salt),
    pinHash: bytesToBase64(hashBytes),
  };
}

export async function verifyStudentPinPbkdf2(
  rawPin: string,
  expectedPinHash: string,
  expectedPinSalt: string
): Promise<boolean> {
  if (!expectedPinHash || !expectedPinSalt) return false;
  try {
    const normalized = normalizePinDigits(rawPin);
    const salt = base64ToBytes(expectedPinSalt);
    const expected = base64ToBytes(expectedPinHash);
    const actual = await derivePbkdf2Bytes(normalized, salt);
    return constantTimeBytesEqual(actual, expected);
  } catch {
    return false;
  }
}
