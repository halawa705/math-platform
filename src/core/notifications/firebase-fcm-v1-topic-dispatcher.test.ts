import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildGradeContentFcmPayload,
  buildGradeFcmTopic,
  resolveFirebaseCredentialsFromEnv,
  sendGradeTopicFcmNotification,
} from "./firebase-fcm-v1-topic-dispatcher";

describe("firebase-fcm-v1-topic-dispatcher", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("formats grade FCM topic cleanly", () => {
    expect(buildGradeFcmTopic("prep-3")).toBe("grade_prep-3");
    expect(buildGradeFcmTopic(" sec-2 ")).toBe("grade_sec-2");
  });

  it("builds FCM HTTP v1 payload with string data fields and Arabic lesson details", () => {
    const payload = buildGradeContentFcmPayload({
      gradeId: "prep-3",
      contentType: "exam",
      titleAr: "اختبار الجبر",
      lessonTitleAr: "حل معادلتين من الدرجة الأولى",
      examId: "exam_prep-3_999",
      tab: "live_exam",
    });

    expect(payload.message.topic).toBe("grade_prep-3");
    expect(payload.message.notification.title).toBe("امتحان إلكتروني جديد");
    expect(payload.message.notification.body).toContain("اختبار الجبر");
    expect(payload.message.notification.body).toContain("حل معادلتين من الدرجة الأولى");
    expect(payload.message.data).toEqual({
      contentType: "exam",
      gradeId: "prep-3",
      examId: "exam_prep-3_999",
      homeworkId: "",
      tab: "live_exam",
      titleAr: "اختبار الجبر",
      lessonTitleAr: "حل معادلتين من الدرجة الأولى",
    });
  });

  it("skips cleanly without throwing when Firebase credentials are not configured", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_JSON", "");
    vi.stubEnv("FIREBASE_PROJECT_ID", "");
    vi.stubEnv("FIREBASE_CLIENT_EMAIL", "");
    vi.stubEnv("FIREBASE_PRIVATE_KEY", "");

    expect(resolveFirebaseCredentialsFromEnv()).toBeNull();
    const outcome = await sendGradeTopicFcmNotification({
      gradeId: "prep-3",
      contentType: "homework",
      titleAr: "واجب الهندسة",
      lessonTitleAr: "الزاوية المركزية",
      tab: "homework",
    });

    expect(outcome).toEqual({
      sent: false,
      topic: "grade_prep-3",
      skippedReason: "missing_credentials",
    });
  });
});
