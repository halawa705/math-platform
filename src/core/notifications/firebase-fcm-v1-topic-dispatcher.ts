/**
 * @file firebase-fcm-v1-topic-dispatcher.ts
 * @description مرسل إشعارات Firebase Cloud Messaging (HTTP v1) على الخادم لمشروع `apps-academy-47843`:
 * يرسل تنبيهاً فورياً إلى موضوع الصف (`grade_<grade_id>`) فور نشر المعلم امتحاناً أو واجباً أو مذكرة.
 * لا يعتمد على حزم خارجية، ويتخطى الإرسال بأمان عند غياب بيانات اعتماد Firebase في البيئة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 190 سطراً).
 */

export const MODULE_ID_FIREBASE_FCM_V1_TOPIC_DISPATCHER =
  "firebase_fcm_v1_topic_dispatcher" as const;

import { recordFcmNotificationSentServer } from "./fcm-notification-stats-store";

export type NexusPublishedContentType =
  | "exam"
  | "homework"
  | "document"
  | "exam_expiring_soon";

export interface GradeTopicFcmInput {
  readonly gradeId: string;
  readonly contentType: NexusPublishedContentType;
  readonly titleAr: string;
  readonly lessonTitleAr?: string;
  readonly examId?: string;
  readonly homeworkId?: string;
  readonly tab: "live_exam" | "homework" | "booklets";
}

export interface FirebaseServiceAccountCredentials {
  readonly projectId: string;
  readonly clientEmail: string;
  readonly privateKeyPem: string;
}

export interface FcmDispatchOutcome {
  readonly sent: boolean;
  readonly topic: string;
  readonly skippedReason?: "missing_credentials" | "invalid_grade" | "token_error" | "http_error";
  readonly status?: number;
}

let cachedToken: { readonly token: string; readonly expiresAtMs: number; readonly email: string } | null = null;

function toBase64Url(input: string | Uint8Array): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : Buffer.from(input);
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function pemToPkcs8Bytes(pem: string): Uint8Array {
  const cleaned = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  return Uint8Array.from(Buffer.from(cleaned, "base64"));
}

export function resolveFirebaseCredentialsFromEnv(): FirebaseServiceAccountCredentials | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id.trim(),
          clientEmail: parsed.client_email.trim(),
          privateKeyPem: parsed.private_key,
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKeyPem = (process.env.FIREBASE_PRIVATE_KEY || "").trim();
  if (projectId && clientEmail && privateKeyPem) {
    return { projectId, clientEmail, privateKeyPem };
  }
  return null;
}

export function buildGradeFcmTopic(gradeId: string): string {
  const safeGrade = gradeId.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  return `grade_${safeGrade}`;
}

export function buildGradeContentFcmPayload(input: GradeTopicFcmInput): {
  readonly message: {
    readonly topic: string;
    readonly notification: { readonly title: string; readonly body: string };
    readonly data: Record<string, string>;
  };
} {
  const lesson = (input.lessonTitleAr || "").trim();
  const title = (input.titleAr || "").trim();
  const topic = buildGradeFcmTopic(input.gradeId);

  const notifTitle =
    input.contentType === "exam_expiring_soon"
      ? "⏳ تنبيه: أقل من ٢٤ ساعة على إغلاق الاختبار"
      : input.contentType === "exam"
        ? "امتحان إلكتروني جديد"
        : input.contentType === "homework"
          ? "واجب تفاعلي جديد"
          : "مذكرة أو ملف جديد";

  const body =
    input.contentType === "exam_expiring_soon"
      ? `${title} — ${lesson || "بادر بالحل قبل انتهاء الموعد"}`
      : lesson && lesson !== title
        ? `${title} — درس: ${lesson}`
        : title || "اضغط لفتح المحتوى الجديد في الرياضيات";

  return {
    message: {
      topic,
      notification: { title: notifTitle, body },
      data: {
        contentType: input.contentType,
        gradeId: input.gradeId.trim(),
        examId: (input.examId || "").trim(),
        homeworkId: (input.homeworkId || "").trim(),
        tab: input.tab,
        titleAr: title,
        lessonTitleAr: lesson || title,
      },
    },
  };
}

async function fetchGoogleFcmAccessToken(creds: FirebaseServiceAccountCredentials): Promise<string | null> {
  const nowMs = Date.now();
  if (cachedToken && cachedToken.email === creds.clientEmail && cachedToken.expiresAtMs - 60_000 > nowMs) {
    return cachedToken.token;
  }

  try {
    const iat = Math.floor(nowMs / 1000);
    const exp = iat + 3600;
    const header = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claimSet = toBase64Url(
      JSON.stringify({
        iss: creds.clientEmail,
        scope: "https://www.googleapis.com/auth/firebase.messaging",
        aud: "https://oauth2.googleapis.com/token",
        iat,
        exp,
      })
    );
    const unsignedJwt = `${header}.${claimSet}`;
    const keyBytes = pemToPkcs8Bytes(creds.privateKeyPem);
    const cryptoKey = await crypto.subtle.importKey(
      "pkcs8",
      keyBytes as Uint8Array<ArrayBuffer>,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuffer = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      Buffer.from(unsignedJwt, "utf8")
    );
    const assertion = `${unsignedJwt}.${toBase64Url(new Uint8Array(sigBuffer))}`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }).toString(),
    });
    if (!tokenRes.ok) return null;
    const json = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) return null;
    cachedToken = {
      token: json.access_token,
      expiresAtMs: nowMs + (json.expires_in ?? 3600) * 1000,
      email: creds.clientEmail,
    };
    return json.access_token;
  } catch {
    return null;
  }
}

export async function sendGradeTopicFcmNotification(
  input: GradeTopicFcmInput
): Promise<FcmDispatchOutcome> {
  const topic = buildGradeFcmTopic(input.gradeId);
  if (!input.gradeId.trim()) {
    return { sent: false, topic, skippedReason: "invalid_grade" };
  }

  const creds = resolveFirebaseCredentialsFromEnv();
  if (!creds) {
    return { sent: false, topic, skippedReason: "missing_credentials" };
  }

  const accessToken = await fetchGoogleFcmAccessToken(creds);
  if (!accessToken) {
    return { sent: false, topic, skippedReason: "token_error" };
  }

  try {
    const payload = buildGradeContentFcmPayload(input);
    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(creds.projectId)}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );
    if (res.ok) {
      await recordFcmNotificationSentServer({ topic, titleAr: input.titleAr });
      return { sent: true, topic, status: res.status };
    }
    return { sent: false, topic, skippedReason: "http_error", status: res.status };
  } catch {
    return { sent: false, topic, skippedReason: "http_error" };
  }
}
