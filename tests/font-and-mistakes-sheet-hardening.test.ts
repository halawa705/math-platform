import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRINT_FONT_FAMILIES_SSOT } from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { buildStudentMistakesSheetA4Html } from "@/features/student-learning-portal/student-mistakes-sheet-a4-printer";

describe("Font Resilience & Student Printable Mistakes Sheet", () => {
  it("keeps explicit font fallbacks in globals.css, layout.tsx, font registry, and print SSOT", () => {
    const root = process.cwd();
    const globalsCss = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
    const layoutTsx = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    const registryTs = fs.readFileSync(
      path.join(root, "src/app/self-hosted-arabic-fonts-registry.ts"),
      "utf8"
    );

    expect(globalsCss).toContain('var(--font-cairo, "Cairo")');
    expect(globalsCss).toContain('var(--font-ibm-plex, "IBM Plex Sans Arabic")');
    expect(registryTs).toContain("SELF_HOSTED_ARABIC_FONTS_STYLE");
    expect(registryTs).toContain('"--font-cairo": cairo.style.fontFamily');
    expect(layoutTsx).toContain("style={SELF_HOSTED_ARABIC_FONTS_STYLE}");

    for (const spec of Object.values(PRINT_FONT_FAMILIES_SSOT)) {
      expect(spec.cssFontStack).toMatch(/var\(--font-[a-z-]+,\s*'[^']+'\)/);
    }
  });

  it("builds a clean white A4 printable mistakes sheet without unsafe SVG or AI branding", () => {
    const html = buildStudentMistakesSheetA4Html({
      studentNameAr: "يوسف <تجربة>",
      studentCode: "MATH-1001",
      teacherFullName: "أ/ إسلام حلاوة",
      platformBrandName: "منصة الفارس",
      entries: [
        {
          id: "m1",
          examId: "ex1",
          examTitleAr: "اختبار الجبر",
          promptArabic: "أوجد قيمة $x$ إذا كان $x + 2 = 5$",
          studentAnswerLabelAr: "7",
          notationLanguage: "english",
          numeralMode: "western",
          figureSvg: `<svg viewBox="0 0 80 40"><script>alert(1)</script><text x="10" y="20">3</text></svg>`,
        },
      ],
    });

    expect(html).toContain("background: #ffffff !important");
    expect(html).toContain("يوسف &lt;تجربة&gt;");
    expect(html).toContain("منصة الفارس");
    expect(html).toContain("أ/ إسلام حلاوة");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("ذكاء اصطناعي");
  });
});
