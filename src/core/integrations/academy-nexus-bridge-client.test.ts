import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isInsideAcademyNexusApp,
  notifyAcademyNexusExamSubmitted,
  parseNexusStudentEntryParams,
} from "./academy-nexus-bridge-client";

describe("academy-nexus-bridge-client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses all Academy Nexus student entry query parameters accurately", () => {
    const parsed = parseNexusStudentEntryParams(
      "?gradeId=prep-3&tab=live_exam&examId=exam_prep-3_123&homeworkId=hw_456&studentCode=MATH-105&theme=dark"
    );

    expect(parsed).toEqual({
      gradeId: "prep-3",
      tab: "live_exam",
      examId: "exam_prep-3_123",
      homeworkId: "hw_456",
      studentCode: "MATH-105",
      theme: "dark",
    });
  });

  it("normalizes unknown theme parameter to empty string", () => {
    const parsed = parseNexusStudentEntryParams("gradeId=sec-1&theme=sepia");
    expect(parsed.theme).toBe("");
    expect(parsed.gradeId).toBe("sec-1");
  });

  it("detects absence of AcademyNexusBridge when running in standard browser/node", () => {
    expect(isInsideAcademyNexusApp()).toBe(false);
    expect(notifyAcademyNexusExamSubmitted()).toBe(false);
  });

  it("sends exam_submitted signal when AcademyNexusBridge is attached", () => {
    const postMessage = vi.fn();
    vi.stubGlobal("window", {
      AcademyNexusBridge: { postMessage },
    });

    expect(isInsideAcademyNexusApp()).toBe(true);
    expect(notifyAcademyNexusExamSubmitted()).toBe(true);
    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith("exam_submitted");
  });
});
