import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  inferNumberLineConfigFromPrompt,
  shouldOpenInteractiveNumberLinePad,
} from "./number-line-prompt-range-inferrer";
import ExamNumberLineAnswerDrawer from "@/features/student-learning-portal/exam-session/exam-number-line-answer-drawer";

describe("Interactive Number Line Answer Pad & Auto-Detection", () => {
  it("detects drawing and plotting prompts on number lines accurately without false positives", () => {
    expect(
      shouldOpenInteractiveNumberLinePad(
        "ارسم خط الأعداد، ثم حدد الأعداد: $4$ ، $-3$ ، $2$ ، $-1$ ، $0$ عليه، ثم رتبها تصاعديًا."
      )
    ).toBe(true);
    expect(
      shouldOpenInteractiveNumberLinePad(
        "اكتب عددًا نسبيًا يقع بين $1.34$ و $1.35$ مستخدمًا خط الأعداد."
      )
    ).toBe(true);
    expect(
      shouldOpenInteractiveNumberLinePad(
        "مثّل مجموعة حل المتباينة $x > 2$ على خط الأعداد"
      )
    ).toBe(true);

    expect(
      shouldOpenInteractiveNumberLinePad("من خط الأعداد المقابل أوجد قيمة النقطة A")
    ).toBe(false);
    expect(
      shouldOpenInteractiveNumberLinePad("أوجد ناتج ضرب: $54 \\times 32$")
    ).toBe(false);
  });

  it("infers range, step, and mode (points vs interval) from prompt numbers and cues", () => {
    const negInt = inferNumberLineConfigFromPrompt(
      "ارسم خط الأعداد، ثم حدد الأعداد: $4$ ، $-3$ ، $2$ ، $-1$ ، $0$"
    );
    expect(negInt.min).toBe(-6);
    expect(negInt.max).toBe(6);
    expect(negInt.step).toBe(1);
    expect(negInt.defaultMode).toBe("points");

    const posOnly = inferNumberLineConfigFromPrompt(
      "مثل الأعداد $1$ و $5$ و $7$ على خط الأعداد"
    );
    expect(posOnly.min).toBe(0);
    expect(posOnly.max).toBeGreaterThanOrEqual(9);
    expect(posOnly.step).toBe(1);

    const decimals = inferNumberLineConfigFromPrompt(
      "حدد الأعداد $-1.5$ و $2.5$ على خط الأعداد"
    );
    expect(decimals.step).toBe(0.5);
    expect(decimals.min).toBeLessThanOrEqual(-4);

    const ineq = inferNumberLineConfigFromPrompt(
      "مثّل مجموعة حل المتباينة $x > 2$ على خط الأعداد"
    );
    expect(ineq.defaultMode).toBe("interval");
  });

  it("renders open auto-ready SVG drawer with LTR axis, readable ticks, and 44px touch targets", () => {
    const html = renderToStaticMarkup(
      React.createElement(ExamNumberLineAnswerDrawer, {
        promptArabic: "ارسم خط الأعداد، ثم حدد الأعداد: $4$ ، $-3$ ، $2$ ، $-1$ ، $0$",
        numeralMode: "western",
        defaultOpen: true,
        onInsertAnswerText: () => {},
      })
    );

    expect(html).toContain("📏 خط الأعداد التفاعلي الجاهز للرسم");
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("<svg");
    expect(html).toContain('font-size="11"');
    expect(html).toContain("-6 .. 6");
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("تعيين نقاط");
    expect(html).toContain("فترة / متباينة");
  });
});
