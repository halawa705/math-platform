import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DEFAULT_PDF_PRINT_SETTINGS_SSOT,
  buildMultiFormHeaderTitle,
  loadDocHeaderOverrideSSOT,
  loadPersistedPDFPrintSettingsSSOT,
  resolveEffectiveHeaderIdentitySSOT,
  saveDocHeaderOverrideSSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import { DEFAULT_OWNER_TEACHER_IDENTITY_SSOT } from "@/core/ssot/teacher-identity-ssot";
import { resolvePrintThemePalette } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import {
  ModernEditorialPageFooter,
  ModernEditorialPageHeader,
} from "@math-pdf-core/pdf-layout-engine/modern-editorial-page-chrome";
import { SovereignFirstPageHeader } from "@math-pdf-core/pdf-layout-engine/sovereign-a4-page-chrome-elements";
import PDFControlsGroupedToolPanel from "./pdf-controls-grouped-tool-panel";
import PDFDocumentEditionSegmentedSwitch from "./pdf-document-edition-segmented-switch";
import PDFHeaderBrandingEditor from "./pdf-header-branding-editor";

describe("Reorganized PDF Controls & Extended Header/Footer Branding", () => {
  it("1. Renders 3 clean tabs without duplicate Content/Orientation/Density/AutoFit clutter", () => {
    const html = renderToStaticMarkup(
      React.createElement(PDFControlsGroupedToolPanel, {
        settings: DEFAULT_PDF_PRINT_SETTINGS_SSOT,
        onChangeSettings: vi.fn(),
      })
    );

    expect(html).toContain("التنسيق والورقة");
    expect(html).toContain("الترويسة والتذييل");
    expect(html).toContain("العلامة المائية");
    expect(html).not.toContain(">المحتوى<");
    expect(html).not.toContain("اتجاه الورقة (A4)");
    expect(html).not.toContain("كثافة الصفحة");
    expect(html).toContain("شكل خطوات الحل");
    expect(html).toContain("مساحة حل الطالب");
  });

  it("2. Top edition switch exposes all 3 modes (Student, With Answers, Answer Key Only)", () => {
    const html = renderToStaticMarkup(
      React.createElement(PDFDocumentEditionSegmentedSwitch, {
        currentMode: "answer_key_only",
        onChangeMode: vi.fn(),
      })
    );

    expect(html).toContain("نسخة الطالب");
    expect(html).toContain("بالإجابات");
    expect(html).toContain("نموذج إجابة فقط");
  });

  it("3. Header & Footer editor exposes subtitle, duration, quick identity overrides, and visibility toggles", () => {
    const html = renderToStaticMarkup(
      React.createElement(PDFHeaderBrandingEditor, {
        settings: {
          ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
          headerCustomSubtitle: "الفصل الدراسي الأول",
          headerCustomBrandName: "أكاديمية النخبة",
        },
        onChange: vi.fn(),
      })
    );

    expect(html).toContain("الفصل الدراسي الأول");
    expect(html).toContain("أكاديمية النخبة");
    expect(html).toContain("شريط بيانات الطالب");
    expect(html).toContain("شارة الصف والمرحلة");
    expect(html).toContain("إظهار الزمن في الترويسة");
    expect(html).toContain("التذييل السفلي");
    expect(html).toContain("صندوق الاعتماد الختامي");
    expect(html).toContain("تطبيق وحفظ تعديلات الترويسة");
  });

  it("4. Applies header overrides, student info bar, subtitle, duration, and footer toggle across templates", () => {
    const palette = resolvePrintThemePalette("sky_editorial");
    const overriddenIdentity = resolveEffectiveHeaderIdentitySSOT(
      DEFAULT_OWNER_TEACHER_IDENTITY_SSOT,
      {
        headerCustomBrandName: "سنتر الأوائل",
        headerCustomTeacherName: "أ/ عمر الفارس",
        headerCustomPhone: "01000001234",
        headerShowPhone: true,
      }
    );
    expect(overriddenIdentity.platformBrandName).toBe("سنتر الأوائل");
    expect(overriddenIdentity.teacherFullName).toBe("أ/ عمر الفارس");
    expect(overriddenIdentity.teacherPhone).toBe("01000001234");

    const editorialHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPageHeader, {
        identity: overriddenIdentity,
        palette,
        documentTitle: "مراجعة الجبر",
        subtitleAr: "1ع",
        customSubtitle: "مراجعة شهر نوفمبر",
        durationText: "ساعة",
        showDuration: true,
        showGradeBadge: false,
        showStudentInfoBar: true,
        isFirstPage: true,
        isSolvedMode: false,
        numeralMode: "western",
      })
    );
    expect(editorialHtml).toContain("سنتر الأوائل");
    expect(editorialHtml).toContain("مراجعة شهر نوفمبر");
    expect(editorialHtml).toContain("الزمن: ساعة");
    expect(editorialHtml).toContain("اسم الطالب:");
    expect(editorialHtml).not.toContain("إعدادي");

    const hiddenFooterHtml = renderToStaticMarkup(
      React.createElement(ModernEditorialPageFooter, {
        identity: overriddenIdentity,
        palette,
        pageNumber: 1,
        numeralMode: "western",
        showFooter: false,
      })
    );
    expect(hiddenFooterHtml).toBe("");

    const sovereignHtml = renderToStaticMarkup(
      React.createElement(SovereignFirstPageHeader, {
        identity: overriddenIdentity,
        palette,
        documentTitle: "امتحان تجريبي",
        isSolvedMode: false,
        totalIdeasCount: 3,
        totalQuestionsCount: 10,
        totalMarks: 20,
        numeralMode: "western",
        showStudentInfoBar: false,
        durationText: "45 دقيقة",
        showDuration: true,
      })
    );
    expect(sovereignHtml).toContain("الزمن: 45 دقيقة");
    expect(sovereignHtml).not.toContain("اسم الطالب:");
  });

  it("5. Persists header branding options while dropping document-specific title & subtitle across sessions", () => {
    const store = new Map<string, string>([
      [
        "math_platform_pdf_print_settings_ssot_v4",
        JSON.stringify({
          customDocumentTitle: "عنوان قديم",
          headerCustomSubtitle: "التقييم الأسبوعي",
          headerCustomBrandName: "أكاديمية الفارس",
          headerShowStudentInfoBar: true,
          headerShowFooter: false,
          compactHeader: true,
        }),
      ],
    ]);
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: { getItem: (k: string) => store.get(k) ?? null } },
    });
    try {
      const loaded = loadPersistedPDFPrintSettingsSSOT();
      expect(loaded.headerCustomSubtitle).toBe("");
      expect(loaded.customDocumentTitle).toBe(DEFAULT_PDF_PRINT_SETTINGS_SSOT.customDocumentTitle);
      expect(loaded.headerCustomBrandName).toBe("أكاديمية الفارس");
      expect(loaded.headerShowStudentInfoBar).toBe(true);
      expect(loaded.headerShowFooter).toBe(false);
      expect(loaded.compactHeader).toBe(true);
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }
  });

  it("6. Preserves edited multi-form header titles, per-doc header overrides, 300% watermark scale, and font migration", () => {
    expect(
      buildMultiFormHeaderTitle("اختبار الجبر الشامل — النموذج (أ)", "عنوان افتراضي — النموذج (ب)", "ب", "عنوان افتراضي — النموذج (أ)")
    ).toBe("اختبار الجبر الشامل — النموذج (ب)");
    expect(
      buildMultiFormHeaderTitle("عنوان افتراضي — النموذج (أ)", "عنوان افتراضي — النموذج (جـ)", "جـ", "عنوان افتراضي — النموذج (أ)")
    ).toBe("عنوان افتراضي — النموذج (جـ)");

    const store = new Map<string, string>();
    store.set(
      "math_platform_pdf_print_settings_ssot_v4",
      JSON.stringify({ watermarkScalePct: 275, watermarkCalligraphyFont: "aref_ruqaa" })
    );
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
        },
      },
    });
    try {
      const migrated = loadPersistedPDFPrintSettingsSSOT();
      expect(migrated.watermarkScalePct).toBe(275);
      expect(migrated.watermarkCalligraphyFont).toBe("scheherazade_new");

      saveDocHeaderOverrideSSOT("اختبار وحدة 1", {
        customDocumentTitle: "اختبار وحدة 1 المعدّل",
        headerCustomSubtitle: "ترم أول",
        customDurationText: "ساعتان",
      });
      expect(loadDocHeaderOverrideSSOT("اختبار وحدة 1")).toEqual({
        customDocumentTitle: "اختبار وحدة 1 المعدّل",
        headerCustomSubtitle: "ترم أول",
        customDurationText: "ساعتان",
      });
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }
  });
});
