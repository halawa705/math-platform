import { describe, it, expect } from "vitest";
import {
  evaluatePromptCharBudgetStatus,
  NOTEBOOKLM_PROMPT_CHAR_BUDGET,
  NOTEBOOKLM_PROMPT_WARNING_THRESHOLD,
} from "./studio-prompt-budget-live-meter";

describe("studio-prompt-budget-live-meter", () => {
  it("reports safe status when total prompt length is well below warning threshold", () => {
    const res = evaluatePromptCharBudgetStatus({
      directiveText: "توجيه قصير",
      totalPromptLength: 1850,
    });
    expect(res.directiveChars).toBe(10);
    expect(res.totalChars).toBe(1850);
    expect(res.remainingChars).toBe(NOTEBOOKLM_PROMPT_CHAR_BUDGET - 1850);
    expect(res.severity).toBe("safe");
    expect(res.statusMessageAr).toContain("ضمن النطاق الآمن");
  });

  it("reports near_limit warning when prompt reaches warning threshold (>= 2150)", () => {
    const res = evaluatePromptCharBudgetStatus({
      directiveText: "توجيه طويل نسبياً",
      totalPromptLength: NOTEBOOKLM_PROMPT_WARNING_THRESHOLD,
    });
    expect(res.severity).toBe("near_limit");
    expect(res.remainingChars).toBe(250);
    expect(res.statusMessageAr).toContain("اقترب البرومبت");
  });

  it("reports exceeded alert with exact excess char count when over 2400", () => {
    const res = evaluatePromptCharBudgetStatus({
      directiveText: "توجيه طويل جداً",
      totalPromptLength: 2475,
    });
    expect(res.severity).toBe("exceeded");
    expect(res.usagePct).toBe(100);
    expect(res.remainingChars).toBe(-75);
    expect(res.statusMessageAr).toContain("بـ 75 حرفاً");
  });
});
